import type { Track } from "@/generated/prisma/client";

export type SimilarTrack = Pick<
  Track,
  | "id"
  | "title"
  | "artist"
  | "album"
  | "genre"
  | "duration"
  | "externalUrl"
  | "artworkUrl"
> & {
  similarity: number;
};
