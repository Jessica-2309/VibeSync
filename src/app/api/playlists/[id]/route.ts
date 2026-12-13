import { z } from "zod";
import {
  ApiError,
  handleApiRequest,
  readJsonBody,
} from "@/lib/api/handler";
import {
  getPlaylistById,
  removePlaylist,
  updatePlaylist,
  PlaylistValidationError,
} from "@/services/playlist-service";
import { requireUserId } from "@/lib/auth/require-user";

const idSchema = z.string().uuid();
const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    tracks: z
      .array(
        z.object({
          trackId: z.string().uuid(),
          position: z.number().int().nonnegative(),
        }),
      )
      .max(500)
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one playlist field must be provided.",
  });

type RouteContext = { params: Promise<{ id: string }> };

function parseId(id: string): string {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    throw new ApiError(400, "INVALID_ID", "Playlist id must be a UUID.");
  }
  return parsed.data;
}

export async function GET(request: Request, { params }: RouteContext) {
  return handleApiRequest(request, async () => {
    const userId = await requireUserId();
    const { id } = await params;
    const playlist = await getPlaylistById(parseId(id), userId);
    if (!playlist) {
      throw new ApiError(404, "NOT_FOUND", "Playlist not found.");
    }
    return { data: playlist };
  });
}

export async function PATCH(request: Request, { params }: RouteContext) {
  return handleApiRequest(request, async () => {
    const userId = await requireUserId();
    const { id } = await params;
    const body = await readJsonBody(request);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Playlist update validation failed.",
        parsed.error.issues,
      );
    }

    try {
      const playlist = await updatePlaylist(parseId(id), userId, parsed.data);
      if (!playlist) {
        throw new ApiError(404, "NOT_FOUND", "Playlist not found.");
      }
      return { data: playlist };
    } catch (error) {
      if (error instanceof PlaylistValidationError) {
        throw new ApiError(400, "INVALID_PLAYLIST_UPDATE", error.message);
      }
      throw error;
    }
  });
}

export async function DELETE(request: Request, { params }: RouteContext) {
  return handleApiRequest(request, async () => {
    const userId = await requireUserId();
    const { id } = await params;
    const playlistId = parseId(id);
    const deleted = await removePlaylist(playlistId, userId);
    if (!deleted) {
      throw new ApiError(404, "NOT_FOUND", "Playlist not found.");
    }
    return { data: { id: playlistId, deleted } };
  });
}
