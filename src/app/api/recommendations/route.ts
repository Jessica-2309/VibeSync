import { z } from "zod";
import { recommendationConfig } from "@/config/recommendation";
import { handleApiRequest, readJsonBody, ApiError } from "@/lib/api/handler";
import { enforceRecommendationRateLimit } from "@/lib/api/rate-limit";
import { requireUserId } from "@/lib/auth/require-user";
import { generateRecommendations } from "@/services/recommendation/recommendation-service";

const requestSchema = z.object({
  query: z
    .string()
    .min(3)
    .max(1000)
    .refine((value) => value.trim().length >= 3, "Description is too short."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(recommendationConfig.maximumPlaylistSize)
    .default(recommendationConfig.defaultPlaylistSize),
});

export async function POST(request: Request) {
  return handleApiRequest(
    request,
    async ({ signal }) => {
      const userId = await requireUserId();
      await enforceRecommendationRateLimit(userId);
      const body = await readJsonBody(request);
      const parsed = requestSchema.safeParse(body);
      if (!parsed.success) {
        throw new ApiError(
          400,
          "VALIDATION_ERROR",
          "Recommendation request validation failed.",
          parsed.error.issues,
        );
      }

      const result = await generateRecommendations(
        parsed.data.query,
        parsed.data.limit,
        { signal },
      );
      return { data: result };
    },
    { timeoutMs: 20_000 },
  );
}
