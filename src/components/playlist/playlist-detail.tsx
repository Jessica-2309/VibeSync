"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Download,
  ExternalLink,
  ListMusic,
  LoaderCircle,
  Save,
  Trash2,
} from "lucide-react";
import { Artwork } from "@/components/music/artwork";
import { Button } from "@/components/ui/button";
import {
  ApiClientError,
  deletePlaylist,
  getPlaylist,
  updatePlaylist,
  type ApiPlaylist,
  type ApiPlaylistTrack,
} from "@/lib/api-client";
import { ToastViewport, useToast } from "@/components/ui/toast";
import { z } from "zod";
import { safeHttpUrl } from "@/utils/url";
import { escapeCsvCell } from "@/utils/csv";

const storedJourneySchema = z.object({
  kind: z.literal("mood-journey"),
  version: z.literal(1),
  profile: z.unknown(),
  phases: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      targetEnergy: z.number().min(0).max(1),
      trackIds: z.array(z.string()),
    }),
  ),
});

type StoredJourney = z.infer<typeof storedJourneySchema>;

function readStoredJourney(value: string | null): StoredJourney | null {
  if (!value) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  const result = storedJourneySchema.safeParse(parsed);
  return result.success ? result.data : null;
}

function exportCsv(tracks: ApiPlaylistTrack[]) {
  const rows = [
    ["Title", "Artist", "Album", "Genre", "Duration (seconds)", "External URL"],
    ...tracks.map(({ track }) => [
      track.title,
      track.artist,
      track.album,
      track.genre ?? "",
      track.duration?.toString() ?? "",
      track.externalUrl ?? "",
    ]),
  ];
  const csv = rows
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "vibesync-tracklist.csv";
  link.click();
  URL.revokeObjectURL(url);
}

type PlaylistDetailProps = { playlistId: string };

export function PlaylistDetail({ playlistId }: PlaylistDetailProps) {
  const router = useRouter();
  const [playlist, setPlaylist] = useState<ApiPlaylist | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tracks, setTracks] = useState<ApiPlaylistTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { toast, notify, dismiss } = useToast();
  const journey = readStoredJourney(playlist?.interpretedMood ?? null);
  const journeyPhaseByTrackId = new Map(
    journey?.phases.flatMap((phase) =>
      phase.trackIds.map((trackId) => [trackId, phase.title] as const),
    ) ?? [],
  );

  const load = useCallback(async () => {
    try {
      const { data } = await getPlaylist(playlistId);
      setPlaylist(data);
      setTitle(data.title);
      setDescription(data.description ?? "");
      setTracks(data.tracks);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Could not load this playlist.");
    } finally {
      setLoading(false);
    }
  }, [playlistId]);

  useEffect(() => {
    let active = true;
    getPlaylist(playlistId)
      .then(({ data }) => {
        if (!active) return;
        setPlaylist(data);
        setTitle(data.title);
        setDescription(data.description ?? "");
        setTracks(data.tracks);
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof ApiClientError ? caught.message : "Could not load this playlist.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [playlistId]);

  function moveTrack(index: number, offset: -1 | 1) {
    const destination = index + offset;
    if (destination < 0 || destination >= tracks.length) return;
    setTracks((current) => {
      const updated = [...current];
      [updated[index], updated[destination]] = [updated[destination]!, updated[index]!];
      return updated;
    });
    setSavedMessage(false);
  }

  async function saveChanges() {
    setSaving(true);
    setError(null);
    setSavedMessage(false);
    try {
      const { data } = await updatePlaylist(playlistId, {
        title: title.trim(),
        description: description.trim() || null,
        tracks: tracks.map(({ trackId }, position) => ({ trackId, position })),
      });
      setPlaylist(data);
      setTracks(data.tracks);
      setSavedMessage(true);
      notify("Playlist changes saved.");
    } catch (caught) {
      const message = caught instanceof ApiClientError ? caught.message : "Could not save your changes.";
      setError(message);
      notify(message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function deleteCurrentPlaylist() {
    setDeleting(true);
    setError(null);
    try {
      await deletePlaylist(playlistId);
      router.push("/playlists");
    } catch (caught) {
      const message = caught instanceof ApiClientError ? caught.message : "Could not delete this playlist.";
      setError(message);
      notify(message, "error");
      setDeleting(false);
      setConfirmingDelete(false);
    }
  }

  if (loading) {
    return (
      <main aria-label="Loading playlist" className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="grid gap-8 sm:grid-cols-[220px_1fr]">
          <div className="aspect-square animate-pulse rounded-3xl bg-white/[0.06]" />
          <div className="space-y-4 py-4">
            <div className="h-4 w-32 animate-pulse rounded bg-white/10" />
            <div className="h-10 w-2/3 animate-pulse rounded bg-white/10" />
            <div className="h-20 animate-pulse rounded bg-white/[0.05]" />
          </div>
        </div>
        <div className="mt-10 space-y-3">
          {[0, 1, 2].map((row) => <div className="h-20 animate-pulse rounded-xl bg-white/[0.04]" key={row} />)}
        </div>
      </main>
    );
  }

  if (error && !playlist) {
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-lg flex-col items-center justify-center px-6 text-center">
        <p className="text-sm text-rose-100">{error}</p>
        <div className="mt-5 flex gap-3">
          <Button onClick={() => { setLoading(true); setError(null); void load().finally(() => setLoading(false)); }} variant="outline">Try again</Button>
          <Link className="inline-flex h-9 items-center rounded-lg px-3 text-sm text-white/70 transition hover:bg-white/[0.05] hover:text-white" href="/playlists">Your playlists</Link>
        </div>
      </main>
    );
  }
  if (!playlist) return null;

  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-8 sm:px-8 sm:pt-12">
      <Link className="inline-flex items-center gap-2 text-sm text-white/45 transition hover:text-white" href="/playlists">
        <ArrowLeft aria-hidden="true" className="size-4" /> Your playlists
      </Link>

      <section className="mt-8 grid gap-6 rounded-[2rem] border border-white/[0.08] bg-[#111018] p-5 sm:mt-10 sm:grid-cols-[190px_1fr] sm:gap-8 sm:p-8 lg:grid-cols-[230px_1fr]">
        <Artwork
          className="aspect-square w-full max-w-[230px] rounded-3xl"
          title={playlist.title}
          url={tracks[0]?.track.artworkUrl}
        />
        <div className="flex min-w-0 flex-col justify-end">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Saved soundtrack</p>
          <label className="sr-only" htmlFor="playlist-title">Playlist title</label>
          <input
            className="mt-3 w-full rounded-lg border border-transparent bg-transparent px-0 py-1 text-3xl font-semibold tracking-[-0.05em] text-white outline-none transition focus:border-white/10 focus:bg-white/[0.03] focus:px-3 sm:text-4xl"
            id="playlist-title"
            maxLength={200}
            onChange={(event) => { setTitle(event.target.value); setSavedMessage(false); }}
            value={title}
          />
          <label className="sr-only" htmlFor="playlist-description">Playlist description</label>
          <textarea
            className="mt-2 min-h-16 w-full resize-y rounded-lg border border-transparent bg-transparent px-0 py-2 text-sm leading-6 text-white/55 outline-none transition placeholder:text-white/30 focus:border-white/10 focus:bg-white/[0.03] focus:px-3"
            id="playlist-description"
            maxLength={2000}
            onChange={(event) => { setDescription(event.target.value); setSavedMessage(false); }}
            placeholder="Add a note about this playlist"
            value={description}
          />
          <p className="mt-2 text-xs text-white/35">
            Based on: “{playlist.originalMoodQuery}”
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button
              className="bg-violet-300 text-[#180f22] hover:bg-violet-200"
              disabled={saving || !title.trim()}
              onClick={() => void saveChanges()}
            >
              {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
              {saving ? "Saving…" : "Save changes"}
            </Button>
            <Button disabled={tracks.length === 0} onClick={() => exportCsv(tracks)} variant="outline">
              <Download className="size-4" /> Export track info
            </Button>
            {confirmingDelete ? (
              <>
                <span className="text-xs text-rose-100/70">Delete this playlist?</span>
                <Button
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(false)}
                  variant="ghost"
                >
                  Cancel
                </Button>
                <Button
                  className="text-rose-100 hover:bg-rose-300/10"
                  disabled={deleting}
                  onClick={() => void deleteCurrentPlaylist()}
                  variant="outline"
                >
                  <Trash2 className="size-4" /> {deleting ? "Deleting…" : "Confirm delete"}
                </Button>
              </>
            ) : (
              <Button
                className="text-rose-100/75 hover:bg-rose-300/10 hover:text-rose-100"
                onClick={() => setConfirmingDelete(true)}
                variant="ghost"
              >
                <Trash2 className="size-4" /> Delete playlist
              </Button>
            )}
            {savedMessage && <span aria-live="polite" className="text-xs text-emerald-200">Changes saved</span>}
          </div>
        </div>
      </section>

      {error && (
        <div aria-live="polite" className="mt-5 rounded-xl border border-rose-300/15 bg-rose-300/[0.07] px-4 py-3 text-sm text-rose-100">
          {error}
        </div>
      )}

      <section className="mt-10 sm:mt-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/35">The sequence</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">Tracks <span className="ml-1 text-sm font-normal text-white/35">({tracks.length})</span></h2>
          </div>
          {journey && (
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Mood journey phases">
              {journey.phases.map((phase) => (
                <span
                  className="rounded-full border border-violet-200/10 bg-violet-200/[0.05] px-3 py-1 text-[11px] text-violet-100/70"
                  key={phase.id}
                >
                  {phase.title} · {Math.round(phase.targetEnergy * 100)}% energy
                </span>
              ))}
            </div>
          )}
          <ListMusic aria-hidden="true" className="mb-1 size-5 text-white/30" />
        </div>
        {tracks.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
            <p className="text-sm text-white/60">This playlist is empty.</p>
            <p className="mt-2 text-xs text-white/35">Save changes to persist the removal, or discover a new mix.</p>
          </div>
        ) : (
          <ol className="mt-4">
            {tracks.map(({ id, track, matchScore, explanation }, index) => {
              const previewUrl = safeHttpUrl(track.previewUrl);
              const externalUrl = safeHttpUrl(track.externalUrl);
              return (
                <li className="grid grid-cols-[2rem_3.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/[0.06] py-4 sm:grid-cols-[2.5rem_4rem_minmax(0,1fr)_auto] sm:gap-4" key={id}>
                  <span className="text-center font-mono text-xs text-white/35">{String(index + 1).padStart(2, "0")}</span>
                  <Artwork className="size-14 sm:size-16" title={track.title} url={track.artworkUrl} compact />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-white sm:text-base">{track.title}</h3>
                    <p className="mt-1 truncate text-sm text-white/55">{track.artist}</p>
                    {track.genre && <p className="mt-1 text-xs text-white/35">{track.genre}</p>}
                    {previewUrl ? (
                      <audio aria-label={`Preview ${track.title} by ${track.artist}`} className="mt-2 h-7 max-w-[190px]" controls preload="none" src={previewUrl} />
                    ) : (
                      <p className="mt-2 text-[11px] text-white/30">Preview unavailable</p>
                    )}
                    {externalUrl && (
                      <a
                        className="mt-2 inline-flex items-center gap-1 text-xs text-violet-200/70 hover:text-violet-100 focus-visible:outline-2 focus-visible:outline-violet-300"
                        href={externalUrl}
                        rel="noreferrer"
                        target="_blank"
                      >
                        Open music source <ExternalLink aria-hidden="true" className="size-3" />
                      </a>
                    )}
                    {journeyPhaseByTrackId.has(track.id) && (
                      <p className="mt-2 text-[10px] font-medium uppercase tracking-wide text-violet-200/50">
                        {journeyPhaseByTrackId.get(track.id)} phase
                      </p>
                    )}
                    {explanation && <p className="mt-2 line-clamp-2 text-xs leading-5 text-white/40">{explanation}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    {matchScore !== null && <span className="mr-1 rounded-full border border-violet-300/15 bg-violet-300/[0.08] px-2.5 py-1 text-xs text-violet-100">{Math.round(matchScore * 100)}%</span>}
                    <Button aria-label={`Move ${track.title} up`} disabled={index === 0} onClick={() => moveTrack(index, -1)} size="icon" variant="ghost"><ArrowUp className="size-4" /></Button>
                    <Button aria-label={`Move ${track.title} down`} disabled={index === tracks.length - 1} onClick={() => moveTrack(index, 1)} size="icon" variant="ghost"><ArrowDown className="size-4" /></Button>
                    <Button aria-label={`Remove ${track.title}`} className="text-white/45 hover:text-rose-200" onClick={() => { setTracks((current) => current.filter((item) => item.id !== id)); setSavedMessage(false); notify(`${track.title} removed. Save changes to persist.`); }} size="icon" variant="ghost"><Trash2 className="size-4" /></Button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
      <ToastViewport onDismiss={dismiss} toast={toast} />
    </main>
  );
}
