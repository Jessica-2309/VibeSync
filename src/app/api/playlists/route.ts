import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createPlaylist,
  PlaylistValidationError,
} from "@/services/playlist-service";

const createPlaylistSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  originalMoodQuery: z.string().trim().min(1).max(2000),
  interpretedMood: z.string().trim().max(2000).nullable().optional(),
  tracks: z
    .array(
      z.object({
        trackId: z.string().uuid(),
        position: z.number().int().nonnegative(),
        matchScore: z.number().finite().nullable().optional(),
        explanation: z.string().nullable().optional(),
      }),
    )
    .max(500)
    .default([]),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsedBody = createPlaylistSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Invalid playlist.", issues: parsedBody.error.issues },
      { status: 400 },
    );
  }

  let playlist;
  try {
    playlist = await createPlaylist(parsedBody.data);
  } catch (error) {
    if (error instanceof PlaylistValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    throw error;
  }

  return NextResponse.json(playlist, { status: 201 });
}
