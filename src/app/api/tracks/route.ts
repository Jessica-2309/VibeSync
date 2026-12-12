import { z } from "zod";
import { ApiError, handleApiRequest } from "@/lib/api/handler";
import { getTracks } from "@/services/track-service";

const trackQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().min(1).max(200).optional(),
  genre: z.string().trim().min(1).max(80).optional(),
  sort: z
    .enum(["title", "artist", "releaseYear", "popularity", "createdAt"])
    .default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export async function GET(request: Request) {
  return handleApiRequest(request, async () => {
    const url = new URL(request.url);
    const raw = {
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
      q: url.searchParams.get("q") ?? url.searchParams.get("search") ?? undefined,
      genre: url.searchParams.get("genre") ?? undefined,
      sort: url.searchParams.get("sort") ?? undefined,
      order: url.searchParams.get("order") ?? undefined,
    };
    const parsed = trackQuerySchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Track query validation failed.",
        parsed.error.issues,
      );
    }

    const { page, pageSize, q, genre, sort, order } = parsed.data;
    const result = await getTracks({
      skip: (page - 1) * pageSize,
      take: pageSize,
      ...(q ? { query: q } : {}),
      ...(genre ? { genre } : {}),
      sortBy: sort,
      order,
    });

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
