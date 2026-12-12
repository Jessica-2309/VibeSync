import type { Prisma, Track } from "@/generated/prisma/client";
import {
  createTrack as createTrackRecord,
  findNearestTracks,
  findTrackById,
  setTrackEmbedding,
} from "@/repositories/track-repository";
import type { SimilarTrack } from "@/types/track";

export function createTrack(data: Prisma.TrackCreateInput): Promise<Track> {
  return createTrackRecord(data);
}

export function getTrackById(id: string): Promise<Track | null> {
  return findTrackById(id);
}

export function updateTrackEmbedding(
  id: string,
  embedding: readonly number[],
): Promise<boolean> {
  return setTrackEmbedding(id, embedding);
}

export function searchTracksByVector(
  embedding: readonly number[],
  limit = 20,
): Promise<SimilarTrack[]> {
  return findNearestTracks(embedding, limit);
}
