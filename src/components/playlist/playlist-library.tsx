"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Library, ListMusic, RotateCw } from "lucide-react";
import { Artwork } from "@/components/music/artwork";
import { Button } from "@/components/ui/button";
import { ApiClientError, getPlaylists, type PlaylistSummary } from "@/lib/api-client";

export function PlaylistLibrary() {
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await getPlaylists();
      setPlaylists(data);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Could not load your playlists.");
    } finally {
      setLoading(false);
    }
  }, []);

  function retry() {
    setLoading(true);
    setError(null);
    void load().finally(() => setLoading(false));
  }

  useEffect(() => {
    let active = true;
    getPlaylists()
      .then(({ data }) => {
        if (active) setPlaylists(data);
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof ApiClientError ? caught.message : "Could not load your playlists.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto min-h-[75vh] max-w-6xl px-5 pb-24 pt-12 sm:px-8 sm:pt-16">
      <div className="flex items-end justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Your collection</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">Saved playlists</h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-white/50">Your moments, kept in music.</p>
        </div>
        <Button aria-label="Refresh playlists" disabled={loading} onClick={() => void load()} size="icon" variant="outline">
          <RotateCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {error && (
        <div aria-live="polite" className="mt-8 rounded-2xl border border-rose-300/15 bg-rose-300/[0.07] p-5">
          <p className="text-sm text-rose-100">{error}</p>
          <Button className="mt-4" onClick={retry} variant="outline">Try again</Button>
        </div>
      )}

      {loading ? (
        <div aria-label="Loading saved playlists" className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((item) => <div className="h-52 animate-pulse rounded-2xl bg-white/[0.05]" key={item} />)}
        </div>
      ) : !error && playlists.length === 0 ? (
        <div className="mt-12 flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 px-6 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-violet-300/[0.08] text-violet-200"><Library className="size-6" /></span>
          <h2 className="mt-5 text-lg font-semibold">Your collection starts with a feeling</h2>
          <p className="mt-2 max-w-sm text-sm leading-6 text-white/45">Discover a real catalog mix and save the ones you want to return to.</p>
          <Link className="mt-6 inline-flex h-9 items-center gap-2 rounded-lg bg-violet-300 px-3 text-sm font-medium text-[#180f22] transition hover:bg-violet-200" href="/">Discover a playlist <ArrowUpRight className="size-4" /></Link>
        </div>
      ) : !error ? (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {playlists.map((playlist) => (
            <Link
              className="group rounded-2xl border border-white/[0.08] bg-[#121119] p-4 transition hover:-translate-y-1 hover:border-violet-300/25"
              href={`/playlists/${playlist.id}`}
              key={playlist.id}
            >
              <div className="flex gap-4">
                <Artwork className="size-24 rounded-2xl" title={playlist.title} />
                <div className="min-w-0 flex-1 py-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-violet-300">Saved mix</p>
                  <h2 className="mt-2 line-clamp-2 text-base font-semibold leading-6">{playlist.title}</h2>
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-white/45">{playlist.description || playlist.originalMoodQuery}</p>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs text-white/40">
                <span className="inline-flex items-center gap-1.5"><ListMusic className="size-3.5" /> {playlist._count.tracks} tracks</span>
                <span className="inline-flex items-center gap-1 text-violet-200 opacity-70 transition group-hover:opacity-100">Open <ArrowUpRight className="size-3.5" /></span>
              </div>
            </Link>
          ))}
        </div>
      ) : null}
    </main>
  );
}
