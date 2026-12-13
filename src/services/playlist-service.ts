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
  userId: string,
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

  return createPlaylistRecord(input, userId);
}

export function getPlaylistById(
  id: string,
  userId: string,
): Promise<PlaylistWithTracks | null> {
  return findPlaylistById(id, userId);
}

export function getPlaylists(
  userId: string,
  page: number,
  pageSize: number,
) {
  return listPlaylistRecords(userId, (page - 1) * pageSize, pageSize);
}

export async function updatePlaylist(
  id: string,
  userId: string,
  input: PlaylistUpdateData,
): Promise<PlaylistWithTracks | null> {
  if (input.tracks) {
    const playlist = await findPlaylistById(id, userId);
    if (!playlist) {
      return null;
    }

    const existingIds = new Set(
      playlist.tracks.map(({ trackId }) => trackId),
    );
    const requestedIds = input.tracks.map(({ trackId }) => trackId);
    const positions = input.tracks.map(({ position }) => position);
    if (
      new Set(requestedIds).size !== requestedIds.length ||
      requestedIds.some((trackId) => !existingIds.has(trackId))
    ) {
      throw new PlaylistValidationError(
        "Track updates may only retain each existing playlist track once.",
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

  return updatePlaylistRecord(id, userId, input);
}

export function removePlaylist(id: string, userId: string): Promise<boolean> {
  return deletePlaylistRecord(id, userId);
}

export { type PlaylistUpdateData };
