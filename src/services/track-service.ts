import type { Prisma, Track } from "@/generated/prisma/client";
import {
  createTrack as createTrackRecord,
  findNearestTracks,
  findTrackById,
  setTrackEmbedding,
} from "@/repositories/track-repository";
import { getEmbeddingService } from "@/services/embeddings/embedding-service-factory";
import type { SimilarTrack } from "@/types/track";
import type { QueryEmbedding } from "@/types/embedding";

export function createTrack(data: Prisma.TrackCreateInput): Promise<Track> {
  return createTrackRecord(data);
}

export function getTrackById(id: string) {
  return findTrackById(id);
}

export function updateTrackEmbedding(
  id: string,
  embedding: readonly number[],
): Promise<boolean> {
  return setTrackEmbedding(id, embedding);
}

export async function searchTracksByVector(
  query: QueryEmbedding,
  limit = 20,
): Promise<{ tracks: SimilarTrack[]; model: string; semantic: boolean }> {
  const tracks = await findNearestTracks(query.vector, query.model, limit);
  return { tracks, model: query.model, semantic: query.semantic };
}

export async function searchTracksByText(
  text: string,
  limit = 20,
): Promise<{
  tracks: SimilarTrack[];
  model: string;
  semantic: boolean;
}> {
  const query = await getEmbeddingService().embedQuery(text);
  return searchTracksByVector(query, limit);
}
