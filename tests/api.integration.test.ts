import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
import test from "node:test";
import { z } from "zod";

type ModuleLoader = {
  _load: (...args: unknown[]) => unknown;
  _resolveFilename: (...args: unknown[]) => string;
};

const requireFromTest = createRequire(
  join(process.cwd(), "tests", "api.integration.test.cjs"),
);
const moduleLoader = requireFromTest("node:module") as ModuleLoader;
const originalLoad = moduleLoader._load;
const originalResolveFilename = moduleLoader._resolveFilename;
moduleLoader._resolveFilename = function (...args: unknown[]) {
  if (args[0] === "server-only") {
    return "server-only";
  }
  return originalResolveFilename.apply(moduleLoader, args);
};
moduleLoader._load = function (...args: unknown[]) {
  if (args[0] === "server-only") {
    return {};
  }
  return originalLoad.apply(moduleLoader, args);
};

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (testDatabaseUrl) {
  process.env.DATABASE_URL = testDatabaseUrl;
}
function setNodeEnv(value: string | undefined): void {
  if (value === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
  else Reflect.set(process.env, "NODE_ENV", value);
}

const realVerificationConfigured = Boolean(
  testDatabaseUrl &&
    process.env.OPENAI_API_KEY &&
    process.env.AUTH_SECRET &&
    process.env.AUTH_SECRET.length >= 32 &&
    process.env.AUTH_OIDC_ISSUER &&
    process.env.AUTH_OIDC_CLIENT_ID &&
    process.env.AUTH_OIDC_CLIENT_SECRET &&
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN,
);

test("development recommendation requests bypass OIDC but still require a database", async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const [
    recommendationsRoute,
    configModule,
    localIdentity,
    userResolver,
  ] = await Promise.all([
    import("@/app/api/recommendations/route"),
    import("@/config/env"),
    import("@/lib/auth/local-development-identity"),
    import("@/lib/auth/require-user"),
  ]);
  const previousDatabaseUrl = configModule.env.DATABASE_URL;

  try {
    setNodeEnv("development");
    configModule.env.DATABASE_URL = undefined;

    const response = await recommendationsRoute.POST(
      new Request("http://localhost/api/recommendations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "peaceful evening" }),
      }),
    );
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.equal(body.error.code, "DATABASE_UNAVAILABLE");

    setNodeEnv("production");
    await assert.rejects(
      userResolver.requireUserId(),
      (error: unknown) =>
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "AUTHENTICATION_UNAVAILABLE",
    );
    await assert.rejects(
      localIdentity.getLocalDevelopmentUserId(),
      (error: unknown) =>
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "LOCAL_AUTH_DISABLED",
    );
  } finally {
    configModule.env.DATABASE_URL = previousDatabaseUrl;
    setNodeEnv(previousNodeEnv);
  }
});

test(
  "development identity persists as one local database user",
  { skip: !testDatabaseUrl },
  async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    setNodeEnv("development");
    try {
      const [{ requireUserId }, databaseModule] = await Promise.all([
        import("@/lib/auth/require-user"),
        import("@/lib/db/client"),
      ]);
      const firstId = await requireUserId();
      const secondId = await requireUserId();
      const user = await databaseModule.getDatabaseClient().user.findUnique({
        where: { id: firstId },
        select: { id: true, email: true },
      });

      assert.equal(firstId, secondId);
      assert.equal(user?.id, firstId);
      assert.equal(user?.email, "vibesync-local-dev@localhost.invalid");
    } finally {
      setNodeEnv(previousNodeEnv);
    }
  },
);

test("API route modules load in the server test runtime", async () => {
  const [recommendationsRoute, playlistsRoute] = await Promise.all([
    import("@/app/api/recommendations/route"),
    import("@/app/api/playlists/route"),
  ]);
  assert.equal(typeof recommendationsRoute.POST, "function");
  assert.equal(typeof playlistsRoute.GET, "function");
});

test(
  "real API workflow uses OpenAI vectors, pgvector records, authenticated ownership, and Upstash",
  { skip: !realVerificationConfigured },
  async () => {
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.EMBEDDING_PROVIDER = "openai";
    process.env.MOOD_INTERPRETATION_PROVIDER = "openai";

    const [
      healthRoute,
      recommendationsRoute,
      tracksRoute,
      trackRoute,
      playlistsRoute,
      playlistRoute,
      databaseModule,
      embeddingConfigModule,
    ] = await Promise.all([
      import("@/app/api/health/route"),
      import("@/app/api/recommendations/route"),
      import("@/app/api/tracks/route"),
      import("@/app/api/tracks/[id]/route"),
      import("@/app/api/playlists/route"),
      import("@/app/api/playlists/[id]/route"),
      import("@/lib/db/client"),
      import("@/config/embedding"),
    ]);

    const database = databaseModule.getDatabaseClient();
    const sessionToken = randomUUID();
    const user = await database.user.create({
      data: { email: `api-verification-${randomUUID()}@localhost.invalid` },
    });
    const session = await database.session.create({
      data: {
        sessionToken,
        userId: user.id,
        expires: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    let playlistId: string | undefined;
    let secondUserId: string | undefined;
    const cookie = `authjs.session-token=${session.sessionToken}`;
    const cookieHeaders = { cookie };

    try {
      const healthResponse = await healthRoute.GET(
        new Request("http://localhost/api/health"),
      );
      const healthBody = await healthResponse.json();
      assert.equal(healthResponse.status, 200);
      assert.equal(healthBody.data.checks.database.status, "ok");
      assert.equal(healthBody.data.checks.pgvector.status, "ok");
      assert.equal(healthBody.data.checks.embeddingProvider.semantic, true);
      assert.equal(healthBody.data.checks.authentication.status, "configured");
      assert.equal(healthBody.data.checks.rateLimiter.status, "configured");

      const model = embeddingConfigModule.embeddingConfig.model;
      const storedEmbeddings = await database.$queryRaw<
        Array<{ count: bigint; dimensions: number | null }>
      >`
        SELECT COUNT(*) AS count, MAX(vector_dims("embedding")) AS dimensions
        FROM "Track"
        WHERE "embeddingModel" = ${model}
          AND "embedding" IS NOT NULL
      `;
      assert.ok(Number(storedEmbeddings[0]?.count ?? 0) > 0);
      assert.equal(storedEmbeddings[0]?.dimensions, 1536);

      const recommendationResponse = await recommendationsRoute.POST(
        new Request("http://localhost/api/recommendations", {
          method: "POST",
          headers: {
            ...cookieHeaders,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            query: "Music for a peaceful rainy evening",
            limit: 10,
          }),
        }),
      );
      const recommendationBody = await recommendationResponse.json();
      assert.equal(recommendationResponse.status, 200);
      assert.equal(
        recommendationBody.data.rankingMetadata.semanticEmbeddings,
        true,
      );
      assert.ok(recommendationBody.data.tracks.length > 0);

      const recommendedIds = recommendationBody.data.tracks.map(
        (track: { id: string }) => track.id,
      );
      const databaseTracks = await database.track.findMany({
        where: {
          id: { in: recommendedIds },
          embeddingModel: model,
        },
        select: { id: true },
      });
      assert.deepEqual(
        new Set(databaseTracks.map(({ id }) => id)),
        new Set(recommendedIds),
      );

      const listResponse = await tracksRoute.GET(
        new Request("http://localhost/api/tracks?page=1&pageSize=10"),
      );
      assert.equal(listResponse.status, 200);
      assert.ok((await listResponse.json()).data.length > 0);
      const firstRecommendedId: string | undefined = recommendedIds[0];
      assert.ok(firstRecommendedId);
      const trackDetailResponse = await trackRoute.GET(
        new Request(`http://localhost/api/tracks/${firstRecommendedId}`),
        { params: Promise.resolve({ id: firstRecommendedId }) },
      );
      assert.equal(trackDetailResponse.status, 200);
      assert.equal(
        (await trackDetailResponse.json()).data.id,
        firstRecommendedId,
      );

      const spoofedOwnerResponse = await playlistsRoute.POST(
        new Request("http://localhost/api/playlists", {
          method: "POST",
          headers: {
            ...cookieHeaders,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            title: "Spoofed owner attempt",
            originalMoodQuery: "must be rejected",
            userId: randomUUID(),
          }),
        }),
      );
      assert.equal(spoofedOwnerResponse.status, 400);

      const createResponse = await playlistsRoute.POST(
        new Request("http://localhost/api/playlists", {
          method: "POST",
          headers: {
            ...cookieHeaders,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            title: recommendationBody.data.playlistTitle,
            originalMoodQuery: recommendationBody.data.originalQuery,
            interpretedMood: JSON.stringify(
              recommendationBody.data.interpretedMood,
            ),
            tracks: recommendationBody.data.tracks.map(
              (
                track: {
                  id: string;
                  matchScore: number;
                  explanation: string;
                },
                position: number,
              ) => ({
                trackId: track.id,
                position,
                matchScore: track.matchScore,
                explanation: track.explanation,
              }),
            ),
          }),
        }),
      );
      const createdPlaylist = z
        .object({
          data: z.object({
            id: z.string().uuid(),
            tracks: z.array(
              z.object({ trackId: z.string().uuid() }),
            ),
          }),
        })
        .parse(await createResponse.json());
      assert.equal(createResponse.status, 201);
      const savedPlaylistId = createdPlaylist.data.id;
      playlistId = savedPlaylistId;
      const persistedOwner = await database.playlist.findFirst({
        where: { id: savedPlaylistId, userId: user.id },
        select: { id: true },
      });
      assert.equal(persistedOwner?.id, savedPlaylistId);
      assert.equal(createdPlaylist.data.tracks.length, recommendedIds.length);

      const secondUser = await database.user.create({
        data: { email: `api-other-user-${randomUUID()}@localhost.invalid` },
      });
      secondUserId = secondUser.id;
      const secondSessionToken = randomUUID();
      await database.session.create({
        data: {
          sessionToken: secondSessionToken,
          userId: secondUser.id,
          expires: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      const otherCookie = { cookie: `authjs.session-token=${secondSessionToken}` };
      const crossUserResponse = await playlistRoute.GET(
        new Request(`http://localhost/api/playlists/${savedPlaylistId}`, {
          headers: otherCookie,
        }),
        { params: Promise.resolve({ id: savedPlaylistId }) },
      );
      assert.equal(crossUserResponse.status, 404);
      const crossUserPatchResponse = await playlistRoute.PATCH(
        new Request(`http://localhost/api/playlists/${savedPlaylistId}`, {
          method: "PATCH",
          headers: {
            ...otherCookie,
            "content-type": "application/json",
          },
          body: JSON.stringify({ title: "Not authorized" }),
        }),
        { params: Promise.resolve({ id: savedPlaylistId }) },
      );
      assert.equal(crossUserPatchResponse.status, 404);
      const crossUserDeleteResponse = await playlistRoute.DELETE(
        new Request(`http://localhost/api/playlists/${savedPlaylistId}`, {
          method: "DELETE",
          headers: otherCookie,
        }),
        { params: Promise.resolve({ id: savedPlaylistId }) },
      );
      assert.equal(crossUserDeleteResponse.status, 404);

      const listPlaylistsResponse = await playlistsRoute.GET(
        new Request("http://localhost/api/playlists", {
          headers: cookieHeaders,
        }),
      );
      const playlistList = await listPlaylistsResponse.json();
      assert.equal(listPlaylistsResponse.status, 200);
      assert.ok(
        playlistList.data.some(
          (playlist: { id: string }) => playlist.id === savedPlaylistId,
        ),
      );
      const otherUserPlaylistList = await playlistsRoute.GET(
        new Request("http://localhost/api/playlists", {
          headers: otherCookie,
        }),
      );
      assert.equal(
        (await otherUserPlaylistList.json()).data.length,
        0,
      );
      const currentPlaylist = createdPlaylist.data.tracks;
      if (currentPlaylist.length > 1) {
        const reordered = [...currentPlaylist].reverse();
        const patchResponse = await playlistRoute.PATCH(
          new Request(`http://localhost/api/playlists/${savedPlaylistId}`, {
            method: "PATCH",
            headers: {
              ...cookieHeaders,
              "content-type": "application/json",
            },
            body: JSON.stringify({
              title: "Verified and reordered playlist",
              tracks: reordered.map(({ trackId }, position) => ({
                trackId,
                position,
              })),
            }),
          }),
          { params: Promise.resolve({ id: savedPlaylistId }) },
        );
        const updatedPlaylist = await patchResponse.json();
        assert.equal(patchResponse.status, 200);
        assert.equal(updatedPlaylist.data.title, "Verified and reordered playlist");
        assert.equal(
          updatedPlaylist.data.tracks[0].trackId,
          reordered[0]?.trackId,
        );

        const removeTrackResponse = await playlistRoute.PATCH(
          new Request(`http://localhost/api/playlists/${savedPlaylistId}`, {
            method: "PATCH",
            headers: {
              ...cookieHeaders,
              "content-type": "application/json",
            },
            body: JSON.stringify({
              tracks: [{ trackId: reordered[0]?.trackId, position: 0 }],
            }),
          }),
          { params: Promise.resolve({ id: savedPlaylistId }) },
        );
        assert.equal(removeTrackResponse.status, 200);
        assert.equal(
          (await removeTrackResponse.json()).data.tracks.length,
          1,
        );
      }

      const detailResponse = await playlistRoute.GET(
        new Request(`http://localhost/api/playlists/${savedPlaylistId}`, {
          headers: cookieHeaders,
        }),
        { params: Promise.resolve({ id: savedPlaylistId }) },
      );
      assert.equal(detailResponse.status, 200);
      assert.ok((await detailResponse.json()).data.tracks.length > 0);

      const deleteResponse = await playlistRoute.DELETE(
        new Request(`http://localhost/api/playlists/${savedPlaylistId}`, {
          method: "DELETE",
          headers: cookieHeaders,
        }),
        { params: Promise.resolve({ id: savedPlaylistId }) },
      );
      assert.equal(deleteResponse.status, 200);
      assert.equal((await deleteResponse.json()).data.deleted, true);
      playlistId = undefined;
    } finally {
      if (playlistId) {
        await database.playlist.deleteMany({ where: { id: playlistId } });
      }
      await database.user.deleteMany({
        where: {
          id: { in: [user.id, ...(secondUserId ? [secondUserId] : [])] },
        },
      });
      await database.$disconnect();
    }
  },
);
