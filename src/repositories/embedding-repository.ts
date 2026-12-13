import { Prisma } from "@/generated/prisma/client";
import { getDatabaseClient } from "@/lib/db/client";
import { serializeEmbedding } from "@/lib/vector";
import type {
  TrackEmbeddingSource,
  TrackEmbeddingUpdate,
} from "@/types/embedding";

const trackEmbeddingSelect = {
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
  embeddingModel: true,
  embeddingInputHash: true,
} satisfies Prisma.TrackSelect;

export async function findTrackEmbeddingBatch(
  afterId: string | undefined,
  batchSize: number,
): Promise<TrackEmbeddingSource[]> {
  const tracks = await getDatabaseClient().track.findMany({
    where: {
      title: { not: "" },
      artist: { not: "" },
      ...(afterId ? { id: { gt: afterId } } : {}),
    },
    select: trackEmbeddingSelect,
    orderBy: { id: "asc" },
    take: batchSize,
  });

  return tracks;
}

export async function storeTrackEmbeddings(
  updates: readonly TrackEmbeddingUpdate[],
): Promise<number> {
  if (updates.length === 0) {
    return 0;
  }

  const rows = updates.map(
    ({ id, vector, model, inputHash }) =>
      Prisma.sql`(${id}::uuid, ${serializeEmbedding(vector)}::vector, ${model}, ${inputHash})`,
  );

  return getDatabaseClient().$executeRaw(Prisma.sql`
    WITH incoming(id, embedding, model, input_hash) AS (
      VALUES ${Prisma.join(rows)}
    )
    UPDATE "Track" AS track
    SET "embedding" = incoming.embedding,
        "embeddingModel" = incoming.model,
        "embeddingInputHash" = incoming.input_hash,
        "updatedAt" = CURRENT_TIMESTAMP
    FROM incoming
    WHERE track."id" = incoming.id
  `);
}
