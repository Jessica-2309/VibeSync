import { Prisma } from "@/generated/prisma/client";
import { getDatabaseClient } from "@/lib/db";
import { publicTrackSelect } from "@/repositories/track-repository";
import type { CreatePlaylistInput } from "@/types/playlist";

const playlistWithTracks = {
  tracks: {
    orderBy: { position: "asc" },
    include: { track: { select: publicTrackSelect } },
  },
} satisfies Prisma.PlaylistInclude;

const playlistSummarySelect = {
  id: true,
  title: true,
  description: true,
  originalMoodQuery: true,
  interpretedMood: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { tracks: true } },
} satisfies Prisma.PlaylistSelect;

export type PlaylistWithTracks = Prisma.PlaylistGetPayload<{
  include: typeof playlistWithTracks;
}>;

export type PlaylistSummary = Prisma.PlaylistGetPayload<{
  select: typeof playlistSummarySelect;
}>;

export type PlaylistUpdateData = {
  title?: string;
  description?: string | null;
  tracks?: Array<{ trackId: string; position: number }>;
};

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

export async function listPlaylists(
  skip: number,
  take: number,
): Promise<{ items: PlaylistSummary[]; total: number }> {
  const database = getDatabaseClient();
  const [items, total] = await database.$transaction([
    database.playlist.findMany({
      select: playlistSummarySelect,
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    database.playlist.count(),
  ]);
  return { items, total };
}

export function findPlaylistById(
  id: string,
): Promise<PlaylistWithTracks | null> {
  return getDatabaseClient().playlist.findUnique({
    where: { id },
    include: playlistWithTracks,
  });
}

export async function updatePlaylist(
  id: string,
  input: PlaylistUpdateData,
): Promise<PlaylistWithTracks | null> {
  const database = getDatabaseClient();
  return database.$transaction(async (transaction) => {
    const existing = await transaction.playlist.findUnique({
      where: { id },
      select: {
        id: true,
        tracks: { select: { trackId: true, position: true } },
      },
    });
    if (!existing) {
      return null;
    }

    if (input.tracks) {
      const retainedTrackIds = input.tracks.map(({ trackId }) => trackId);
      await transaction.playlistTrack.deleteMany({
        where: {
          playlistId: id,
          ...(retainedTrackIds.length > 0
            ? { trackId: { notIn: retainedTrackIds } }
            : {}),
        },
      });

      const offset =
        Math.max(0, ...existing.tracks.map(({ position }) => position)) +
        existing.tracks.length +
        1;
      await transaction.playlistTrack.updateMany({
        where: { playlistId: id },
        data: { position: { increment: offset } },
      });
      await Promise.all(
        input.tracks.map(({ trackId, position }) =>
          transaction.playlistTrack.update({
            where: { playlistId_trackId: { playlistId: id, trackId } },
            data: { position },
          }),
        ),
      );
    }

    if (input.title !== undefined || input.description !== undefined) {
      await transaction.playlist.update({
        where: { id },
        data: {
          ...(input.title === undefined ? {} : { title: input.title }),
          ...(input.description === undefined
            ? {}
            : { description: input.description }),
        },
      });
    }

    return transaction.playlist.findUnique({
      where: { id },
      include: playlistWithTracks,
    });
  });
}

export async function deletePlaylist(id: string): Promise<boolean> {
  const result = await getDatabaseClient().playlist.deleteMany({
    where: { id },
  });
  return result.count > 0;
}
