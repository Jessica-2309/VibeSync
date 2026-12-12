import { z } from "zod";
import { ApiError, handleApiRequest } from "@/lib/api/handler";
import { getTrackById } from "@/services/track-service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  return handleApiRequest(request, async () => {
    const { id } = await params;
    const parsedId = z.string().uuid().safeParse(id);
    if (!parsedId.success) {
      throw new ApiError(400, "INVALID_ID", "Track id must be a UUID.");
    }

    const track = await getTrackById(parsedId.data);
    if (!track) {
      throw new ApiError(404, "NOT_FOUND", "Track not found.");
    }
    return { data: track };
  });
}
