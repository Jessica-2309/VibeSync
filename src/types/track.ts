import type { Track } from "@/generated/prisma/client";

export type SimilarTrack = Pick<
  Track,
  | "id"
  | "title"
  | "artist"
  | "album"
  | "genre"
  | "duration"
  | "tags"
  | "moodTags"
  | "energyLevel"
  | "valence"
  | "danceability"
  | "acousticness"
  | "instrumentalness"
  | "tempo"
  | "popularity"
  | "externalUrl"
  | "artworkUrl"
  | "previewUrl"
> & {
  similarity: number;
};
