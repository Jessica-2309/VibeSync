import { NextResponse } from "next/server";
import { z } from "zod";
import { getTrackById } from "@/services/track-service";

const idSchema = z.string().uuid();

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsedId = idSchema.safeParse(id);

  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid track id." }, { status: 400 });
  }

  const track = await getTrackById(parsedId.data);
  if (!track) {
    return NextResponse.json({ error: "Track not found." }, { status: 404 });
  }

  return NextResponse.json(track);
}
