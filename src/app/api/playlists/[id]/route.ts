import { NextResponse } from "next/server";
import { z } from "zod";
import { getPlaylistById } from "@/services/playlist-service";

const idSchema = z.string().uuid();

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsedId = idSchema.safeParse(id);

  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid playlist id." }, { status: 400 });
  }

  const playlist = await getPlaylistById(parsedId.data);
  if (!playlist) {
    return NextResponse.json({ error: "Playlist not found." }, { status: 404 });
  }

  return NextResponse.json(playlist);
}
