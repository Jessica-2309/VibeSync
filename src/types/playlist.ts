export type CreatePlaylistTrackInput = {
  trackId: string;
  position: number;
  matchScore?: number | null;
  explanation?: string | null;
};

export type CreatePlaylistInput = {
  title: string;
  description?: string | null;
  originalMoodQuery: string;
  interpretedMood?: string | null;
  tracks: CreatePlaylistTrackInput[];
};
