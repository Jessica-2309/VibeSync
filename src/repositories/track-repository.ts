import { Prisma, type Track } from "@/generated/prisma/client";
import { getDatabaseClient } from "@/lib/db";
import { serializeEmbedding } from "@/lib/vector";
import type { SimilarTrack } from "@/types/track";

export function createTrack(data: Prisma.TrackCreateInput): Promise<Track> {
  return getDatabaseClient().track.create({ data });
}

export const publicTrackSelect = {
  id: true,
  title: true,
  artist: true,
  album: true,
  genre: true,
  releaseYear: true,
  duration: true,
  tags: true,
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

export type PublicTrack = Prisma.TrackGetPayload<{
  select: typeof publicTrackSelect;
}>;

export type TrackSortField =
  | "title"
  | "artist"
  | "releaseYear"
  | "popularity"
  | "createdAt";

export type TrackListOptions = {
  skip: number;
  take: number;
  query?: string;
  genre?: string;
  sortBy: TrackSortField;
  order: "asc" | "desc";
};

function trackOrderBy(
  sortBy: TrackSortField,
  order: "asc" | "desc",
): Prisma.TrackOrderByWithRelationInput {
  switch (sortBy) {
    case "title":
      return { title: order };
    case "artist":
      return { artist: order };
    case "releaseYear":
      return { releaseYear: order };
    case "popularity":
      return { popularity: order };
    case "createdAt":
      return { createdAt: order };
  }
}

export async function listTracks(options: TrackListOptions): Promise<{
  items: PublicTrack[];
  total: number;
}> {
  const where: Prisma.TrackWhereInput = {
    ...(options.genre
      ? { genre: { equals: options.genre, mode: "insensitive" } }
      : {}),
    ...(options.query
      ? {
          OR: ["title", "artist", "album"].map((field) => ({
            [field]: { contains: options.query, mode: "insensitive" },
          })),
        }
      : {}),
  };
  const database = getDatabaseClient();
  const [items, total] = await database.$transaction([
    database.track.findMany({
      where,
      select: publicTrackSelect,
      orderBy: trackOrderBy(options.sortBy, options.order),
      skip: options.skip,
      take: options.take,
    }),
    database.track.count({ where }),
  ]);
  return { items, total };
}

export function findTrackById(
  id: string,
): Promise<PublicTrack | null> {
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
      "tags",
      "moodTags",
      "energyLevel",
      "valence",
      "danceability",
      "acousticness",
      "instrumentalness",
      "tempo",
      "popularity",
      "externalUrl",
      "artworkUrl",
      "previewUrl",
      1 - ("embedding" <=> ${vector}::vector) AS "similarity"
    FROM "Track"
    WHERE "embedding" IS NOT NULL
      AND "embeddingModel" = ${model}
    ORDER BY "embedding" <=> ${vector}::vector
    LIMIT ${limit}
  `);
}
