import {
  createPlaylist as createPlaylistRecord,
  findPlaylistById,
  type PlaylistWithTracks,
} from "@/repositories/playlist-repository";
import type { CreatePlaylistInput } from "@/types/playlist";

export class PlaylistValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlaylistValidationError";
  }
}

export function createPlaylist(
  input: CreatePlaylistInput,
): Promise<PlaylistWithTracks> {
  const trackIds = input.tracks.map(({ trackId }) => trackId);
  const positions = input.tracks.map(({ position }) => position);

  if (new Set(trackIds).size !== trackIds.length) {
    throw new PlaylistValidationError(
      "A playlist cannot contain the same track more than once.",
    );
  }

  if (
    positions.some((position) => !Number.isSafeInteger(position) || position < 0) ||
    new Set(positions).size !== positions.length
  ) {
    throw new PlaylistValidationError(
      "Playlist track positions must be unique non-negative integers.",
    );
  }

  return createPlaylistRecord(input);
}

export function getPlaylistById(
  id: string,
): Promise<PlaylistWithTracks | null> {
  return findPlaylistById(id);
}
