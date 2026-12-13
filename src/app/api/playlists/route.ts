import { z } from "zod";
import {
  ApiError,
  handleApiRequest,
  readJsonBody,
} from "@/lib/api/handler";
import {
  createPlaylist,
  getPlaylists,
  PlaylistValidationError,
} from "@/services/playlist-service";
import { requireUserId } from "@/lib/auth/require-user";

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const createPlaylistSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).nullable().optional(),
    originalMoodQuery: z.string().trim().min(1).max(2000),
    interpretedMood: z.string().trim().max(4000).nullable().optional(),
    tracks: z
      .array(
        z.object({
          trackId: z.string().uuid(),
          position: z.number().int().nonnegative(),
          matchScore: z.number().finite().min(0).max(1).nullable().optional(),
          explanation: z.string().trim().max(1000).nullable().optional(),
        }),
      )
      .max(500)
      .default([]),
  })
  .strict();

export async function GET(request: Request) {
  return handleApiRequest(request, async () => {
    const userId = await requireUserId();
    const url = new URL(request.url);
    const parsed = pageSchema.safeParse({
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
    });
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Playlist pagination validation failed.",
        parsed.error.issues,
      );
    }

    const { page, pageSize } = parsed.data;
    const result = await getPlaylists(userId, page, pageSize);
    return {
      data: result.items,
      meta: {
        pagination: {
          page,
          pageSize,
          totalItems: result.total,
          totalPages: Math.ceil(result.total / pageSize),
        },
      },
    };
  });
}

export async function POST(request: Request) {
  return handleApiRequest(request, async () => {
    const userId = await requireUserId();
    const body = await readJsonBody(request);
    const parsed = createPlaylistSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Playlist validation failed.",
        parsed.error.issues,
      );
    }
    try {
      return {
        data: await createPlaylist(parsed.data, userId),
        status: 201,
      };
    } catch (error) {
      if (error instanceof PlaylistValidationError) {
        throw new ApiError(400, "INVALID_PLAYLIST", error.message);
      }
      throw error;
    }
  });
}
