import {
  createPlaylist as createPlaylistRecord,
  deletePlaylist as deletePlaylistRecord,
  findPlaylistById,
  listPlaylists as listPlaylistRecords,
  updatePlaylist as updatePlaylistRecord,
  type PlaylistWithTracks,
  type PlaylistUpdateData,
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

export function getPlaylists(
  page: number,
  pageSize: number,
) {
  return listPlaylistRecords((page - 1) * pageSize, pageSize);
}

export async function updatePlaylist(
  id: string,
  input: PlaylistUpdateData,
): Promise<PlaylistWithTracks | null> {
  if (input.tracks) {
    const playlist = await findPlaylistById(id);
    if (!playlist) {
      return null;
    }

    const existingIds = new Set(
      playlist.tracks.map(({ trackId }) => trackId),
    );
    const requestedIds = input.tracks.map(({ trackId }) => trackId);
    const positions = input.tracks.map(({ position }) => position);
    if (
      input.tracks.length !== existingIds.size ||
      new Set(requestedIds).size !== requestedIds.length ||
      requestedIds.some((trackId) => !existingIds.has(trackId))
    ) {
      throw new PlaylistValidationError(
        "Track reordering must include every playlist track exactly once.",
      );
    }
    if (
      positions.some(
        (position) => !Number.isSafeInteger(position) || position < 0,
      ) ||
      new Set(positions).size !== positions.length ||
      positions.some((position) => position >= positions.length)
    ) {
      throw new PlaylistValidationError(
        "Track positions must be unique integers from zero to the playlist length minus one.",
      );
    }
  }

  return updatePlaylistRecord(id, input);
}

export function removePlaylist(id: string): Promise<boolean> {
  return deletePlaylistRecord(id);
}

export { type PlaylistUpdateData };
