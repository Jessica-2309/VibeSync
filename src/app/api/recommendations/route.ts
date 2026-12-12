import { z } from "zod";
import { handleApiRequest, readJsonBody, ApiError } from "@/lib/api/handler";
import { enforceRecommendationRateLimit } from "@/lib/api/rate-limit";
import { generateRecommendations } from "@/services/recommendation/recommendation-service";

const requestSchema = z.object({
  query: z
    .string()
    .min(3)
    .max(1000)
    .refine((value) => value.trim().length >= 3, "Description is too short."),
  limit: z.number().int().min(1).max(50).default(20),
});

export async function POST(request: Request) {
  return handleApiRequest(
    request,
    async ({ signal }) => {
      enforceRecommendationRateLimit(request);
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
