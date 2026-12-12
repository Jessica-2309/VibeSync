import { Prisma } from "@/generated/prisma/client";
import { getDatabaseClient } from "@/lib/db";
import type { CreatePlaylistInput } from "@/types/playlist";

const playlistWithTracks = {
  tracks: {
    orderBy: { position: "asc" },
    include: { track: true },
  },
} satisfies Prisma.PlaylistInclude;

export type PlaylistWithTracks = Prisma.PlaylistGetPayload<{
  include: typeof playlistWithTracks;
}>;

export function createPlaylist(
  input: CreatePlaylistInput,
): Promise<PlaylistWithTracks> {
  const { tracks, ...playlist } = input;

  return getDatabaseClient().playlist.create({
    data: {
      ...playlist,
      tracks: {
        create: tracks.map(({ trackId, ...playlistTrack }) => ({
          ...playlistTrack,
          track: { connect: { id: trackId } },
        })),
      },
    },
    include: playlistWithTracks,
  });
}

export function findPlaylistById(
  id: string,
): Promise<PlaylistWithTracks | null> {
  return getDatabaseClient().playlist.findUnique({
    where: { id },
    include: playlistWithTracks,
  });
}
