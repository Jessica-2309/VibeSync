import { z } from "zod";
import { recommendationConfig } from "@/config/recommendation";
import { ApiError, handleApiRequest, readJsonBody } from "@/lib/api/handler";
import { enforceRecommendationRateLimit } from "@/lib/api/rate-limit";
import { requireUserId } from "@/lib/auth/require-user";
import { generateMoodJourney } from "@/services/recommendation/mood-journey-service";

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
          "Mood journey request validation failed.",
          parsed.error.issues,
        );
      }

      return {
        data: await generateMoodJourney(
          parsed.data.query,
          parsed.data.limit,
          { signal },
        ),
      };
    },
    { timeoutMs: 30_000 },
  );
}
