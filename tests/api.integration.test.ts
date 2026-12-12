import "dotenv/config";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
import test from "node:test";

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

test("API Route Handler modules load in the server test runtime", async () => {
  const [moodJourneyRoute] = await Promise.all([
    import("@/app/api/recommendations/journey/route"),
    import("@/app/api/health/route"),
    import("@/app/api/recommendations/route"),
    import("@/app/api/tracks/route"),
    import("@/app/api/tracks/[id]/route"),
    import("@/app/api/playlists/route"),
    import("@/app/api/playlists/[id]/route"),
  ]);
  const invalidRequest = await moodJourneyRoute.POST(
    new Request("http://localhost/api/recommendations/journey", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "ab" }),
    }),
  );
  assert.equal(invalidRequest.status, 400);
  assert.equal((await invalidRequest.json()).error.code, "VALIDATION_ERROR");
});

if (!testDatabaseUrl) {
  test(
    "API integration: configure TEST_DATABASE_URL and apply migrations to run",
    { skip: true },
    () => undefined,
  );
} else {
  Reflect.set(process.env, "NODE_ENV", "test");
  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.EMBEDDING_PROVIDER = "local-lexical";
  process.env.MOOD_INTERPRETATION_PROVIDER = "deterministic";
  delete process.env.OPENAI_API_KEY;

  test("Route Handlers integrate with PostgreSQL and pgvector", async () => {
    const [
      healthRoute,
      recommendationsRoute,
      moodJourneyRoute,
      tracksRoute,
      trackRoute,
      playlistsRoute,
      playlistRoute,
      databaseModule,
      embeddingModule,
      embeddingRepository,
    ] = await Promise.all([
      import("@/app/api/health/route"),
      import("@/app/api/recommendations/route"),
      import("@/app/api/recommendations/journey/route"),
      import("@/app/api/tracks/route"),
      import("@/app/api/tracks/[id]/route"),
      import("@/app/api/playlists/route"),
      import("@/app/api/playlists/[id]/route"),
      import("@/lib/db/client"),
      import("@/services/embeddings/embedding-service-factory"),
      import("@/repositories/embedding-repository"),
    ]);

    const database = databaseModule.getDatabaseClient();
    const suffix = randomUUID();
    const tracks: Array<{ id: string; document: string }> = [];
    let playlistId: string | undefined;

    try {
      const fixtureTracks = [
        {
          title: `API Ambient ${suffix}`,
          artist: "VibeSync API Test",
          album: `Fixture ${suffix}`,
          genre: "Ambient",
          moodTags: ["peaceful", "rainy"],
          energyLevel: 0.2,
          valence: 0.45,
          document: `peaceful rainy evening ambient music calm reflective ${suffix}`,
        },
        {
          title: `API Workout ${suffix}`,
          artist: "VibeSync API Test",
          album: `Fixture ${suffix}`,
          genre: "Electronic",
          moodTags: ["energetic"],
          energyLevel: 0.9,
          valence: 0.85,
          document: `upbeat energetic workout dance electronic training ${suffix}`,
        },
      ];

      for (const [index, fixture] of fixtureTracks.entries()) {
        const track = await database.track.create({
          data: {
            title: fixture.title,
            artist: fixture.artist,
            album: fixture.album,
            genre: fixture.genre,
            moodTags: fixture.moodTags,
            energyLevel: fixture.energyLevel,
            valence: fixture.valence,
            source: "api-integration-test",
            sourceId: `${suffix}-${index}`,
          },
        });
        tracks.push({ id: track.id, document: fixture.document });
      }

      const embeddingService = embeddingModule.getEmbeddingService();
      const vectors = await embeddingService.embedTexts(
        tracks.map(({ document }) => document),
      );
      await embeddingRepository.storeTrackEmbeddings(
        tracks.map((track, index) => {
          const vector = vectors[index];
          assert.ok(vector);
          return {
            id: track.id,
            vector,
            model: embeddingService.model,
            inputHash: createHash("sha256").update(track.document).digest("hex"),
          };
        }),
      );

      const healthResponse = await healthRoute.GET(
        new Request("http://localhost/api/health"),
      );
      const healthBody = await healthResponse.json();
      assert.equal(healthResponse.status, 200);
      assert.equal(healthBody.data.checks.database.status, "ok");
      assert.equal(healthBody.data.checks.pgvector.status, "ok");

      const queryUrl = new URL("http://localhost/api/tracks");
      queryUrl.searchParams.set("q", suffix);
      queryUrl.searchParams.set("genre", "ambient");
      queryUrl.searchParams.set("sort", "title");
      queryUrl.searchParams.set("order", "asc");
      queryUrl.searchParams.set("page", "1");
      queryUrl.searchParams.set("pageSize", "10");
      const listResponse = await tracksRoute.GET(new Request(queryUrl));
      const listBody = await listResponse.json();
      assert.equal(listResponse.status, 200);
      assert.equal(listBody.meta.pagination.totalItems, 1);
      assert.equal(listBody.data[0].id, tracks[0]?.id);

      const detailResponse = await trackRoute.GET(
        new Request(`http://localhost/api/tracks/${tracks[0]?.id}`),
        { params: Promise.resolve({ id: tracks[0]?.id ?? "" }) },
      );
      const detailBody = await detailResponse.json();
      assert.equal(detailResponse.status, 200);
      assert.equal(detailBody.data.id, tracks[0]?.id);
      assert.equal(detailBody.data.previewUrl, null);

      const recommendationResponse = await recommendationsRoute.POST(
        new Request("http://localhost/api/recommendations", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": `192.0.2.${Math.floor(Math.random() * 200) + 1}`,
          },
          body: JSON.stringify({
            query: "  Music for a peaceful rainy evening  ",
            limit: 5,
          }),
        }),
      );
      const recommendationBody = await recommendationResponse.json();
      assert.equal(recommendationResponse.status, 200);
      assert.equal(
        recommendationBody.data.originalQuery,
        "  Music for a peaceful rainy evening  ",
      );
      assert.equal(
        recommendationBody.data.interpretedMood.primaryMood,
        "peaceful",
      );
      assert.ok(recommendationBody.data.tracks.length > 0);
      assert.ok(
        recommendationBody.data.tracks.some(
          (track: { id: string }) => track.id === tracks[0]?.id,
        ),
      );
      assert.equal(
        recommendationBody.data.rankingMetadata.semanticEmbeddings,
        false,
      );

      const journeyResponse = await moodJourneyRoute.POST(
        new Request("http://localhost/api/recommendations/journey", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 200) + 1}`,
          },
          body: JSON.stringify({
            query: "Music for a peaceful rainy evening",
            limit: 5,
          }),
        }),
      );
      const journeyBody = await journeyResponse.json();
      assert.equal(journeyResponse.status, 200);
      assert.equal(journeyBody.data.phases.length, 4);
      assert.equal(
        journeyBody.data.interpretedMood.primaryMood,
        "peaceful",
      );
      assert.ok(journeyBody.data.tracks.length > 0);
      assert.ok(
        journeyBody.data.tracks.every((track: { id: string }) =>
          tracks.some((fixture) => fixture.id === track.id),
        ),
      );
      assert.equal(
        new Set(
          journeyBody.data.tracks.map((track: { id: string }) => track.id),
        ).size,
        journeyBody.data.tracks.length,
      );

      const createPlaylistResponse = await playlistsRoute.POST(
        new Request("http://localhost/api/playlists", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: `Saved API playlist ${suffix}`,
            description: "Integration fixture",
            originalMoodQuery: "peaceful rainy evening",
            interpretedMood: JSON.stringify({
              primaryMood: "peaceful",
              source: "deterministic",
            }),
            tracks: [
              {
                trackId: tracks[0]?.id,
                position: 0,
                matchScore: 0.9,
                explanation: "Matches the fixture mood.",
              },
              {
                trackId: tracks[1]?.id,
                position: 1,
                matchScore: 0.4,
                explanation: "Included for reorder coverage.",
              },
            ],
          }),
        }),
      );
      const createPlaylistBody = await createPlaylistResponse.json();
      assert.equal(createPlaylistResponse.status, 201);
      const savedPlaylistId: string = createPlaylistBody.data.id;
      playlistId = savedPlaylistId;
      assert.equal(createPlaylistBody.data.tracks.length, 2);

      const playlistListUrl = new URL("http://localhost/api/playlists");
      playlistListUrl.searchParams.set("page", "1");
      playlistListUrl.searchParams.set("pageSize", "100");
      const playlistListResponse = await playlistsRoute.GET(
        new Request(playlistListUrl),
      );
      const playlistListBody = await playlistListResponse.json();
      assert.equal(playlistListResponse.status, 200);
      assert.ok(
        playlistListBody.data.some(
          (playlist: { id: string }) => playlist.id === playlistId,
        ),
      );

      const playlistContext = {
        params: Promise.resolve({ id: savedPlaylistId }),
      };
      const playlistDetailResponse = await playlistRoute.GET(
        new Request(`http://localhost/api/playlists/${savedPlaylistId}`),
        playlistContext,
      );
      const playlistDetailBody = await playlistDetailResponse.json();
      assert.equal(playlistDetailResponse.status, 200);
      assert.equal(playlistDetailBody.data.tracks.length, 2);

      const patchResponse = await playlistRoute.PATCH(
        new Request(`http://localhost/api/playlists/${savedPlaylistId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: "Reordered integration playlist",
            tracks: [
              { trackId: tracks[1]?.id, position: 0 },
              { trackId: tracks[0]?.id, position: 1 },
            ],
          }),
        }),
        playlistContext,
      );
      const patchBody = await patchResponse.json();
      assert.equal(patchResponse.status, 200);
      assert.equal(patchBody.data.title, "Reordered integration playlist");
      assert.equal(patchBody.data.tracks[0].trackId, tracks[1]?.id);

      const removeTrackResponse = await playlistRoute.PATCH(
        new Request(`http://localhost/api/playlists/${savedPlaylistId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            tracks: [{ trackId: tracks[0]?.id, position: 0 }],
          }),
        }),
        playlistContext,
      );
      const removeTrackBody = await removeTrackResponse.json();
      assert.equal(removeTrackResponse.status, 200);
      assert.equal(removeTrackBody.data.tracks.length, 1);
      assert.equal(removeTrackBody.data.tracks[0].trackId, tracks[0]?.id);

      const deleteResponse = await playlistRoute.DELETE(
        new Request(`http://localhost/api/playlists/${savedPlaylistId}`, {
          method: "DELETE",
        }),
        playlistContext,
      );
      const deleteBody = await deleteResponse.json();
      assert.equal(deleteResponse.status, 200);
      assert.equal(deleteBody.data.deleted, true);
      playlistId = undefined;

      const invalidIdResponse = await trackRoute.GET(
        new Request("http://localhost/api/tracks/not-a-uuid"),
        { params: Promise.resolve({ id: "not-a-uuid" }) },
      );
      assert.equal(invalidIdResponse.status, 400);
    } finally {
      if (playlistId) {
        await database.playlist.deleteMany({ where: { id: playlistId } });
      }
      await database.track.deleteMany({
        where: { id: { in: tracks.map(({ id }) => id) } },
      });
      await database.$disconnect();
    }
  });
}
