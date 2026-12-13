import { Suspense } from "react";
import { PlaylistDetail } from "@/components/playlist/playlist-detail";

type PlaylistPageProps = {
  params: Promise<{ id: string }>;
};

async function PlaylistContent({ params }: PlaylistPageProps) {
  const { id } = await params;
  return <PlaylistDetail playlistId={id} />;
}

export default function PlaylistPage({ params }: PlaylistPageProps) {
  return (
    <Suspense
      fallback={
        <main aria-label="Loading playlist" className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <div className="h-64 animate-pulse rounded-3xl bg-white/[0.05]" />
        </main>
      }
    >
      <PlaylistContent params={params} />
    </Suspense>
  );
}
