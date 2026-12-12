import { Prisma, type Track } from "@/generated/prisma/client";
import { getDatabaseClient } from "@/lib/db";
import { serializeEmbedding } from "@/lib/vector";
import type { SimilarTrack } from "@/types/track";

export function createTrack(data: Prisma.TrackCreateInput): Promise<Track> {
  return getDatabaseClient().track.create({ data });
}

const publicTrackSelect = {
  id: true,
  title: true,
  artist: true,
  album: true,
  genre: true,
  releaseYear: true,
  duration: true,
  moodTags: true,
  energyLevel: true,
  valence: true,
  danceability: true,
  acousticness: true,
  instrumentalness: true,
  tempo: true,
  popularity: true,
  externalUrl: true,
  artworkUrl: true,
  previewUrl: true,
  source: true,
  sourceId: true,
  license: true,
  licenseUrl: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.TrackSelect;

export function findTrackById(
  id: string,
): Promise<Prisma.TrackGetPayload<{ select: typeof publicTrackSelect }> | null> {
  return getDatabaseClient().track.findUnique({
    where: { id },
    select: publicTrackSelect,
  });
}

export async function setTrackEmbedding(
  id: string,
  embedding: readonly number[],
): Promise<boolean> {
  const vector = serializeEmbedding(embedding);
  const updatedRows = await getDatabaseClient().$executeRaw`
    UPDATE "Track"
    SET "embedding" = ${vector}::vector,
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${id}::uuid
  `;

  return updatedRows > 0;
}

export function findNearestTracks(
  embedding: readonly number[],
  model: string,
  limit: number,
): Promise<SimilarTrack[]> {
  if (!model.trim()) {
    throw new Error("Embedding model identifier is required for vector search.");
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new RangeError("Track search limit must be an integer from 1 to 100.");
  }

  const vector = serializeEmbedding(embedding);

  return getDatabaseClient().$queryRaw<SimilarTrack[]>(Prisma.sql`
    SELECT
      "id",
      "title",
      "artist",
      "album",
      "genre",
      "duration",
      "externalUrl",
      "artworkUrl",
      1 - ("embedding" <=> ${vector}::vector) AS "similarity"
    FROM "Track"
    WHERE "embedding" IS NOT NULL
      AND "embeddingModel" = ${model}
    ORDER BY "embedding" <=> ${vector}::vector
    LIMIT ${limit}
  `);
}
