"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Disc3,
  ListMusic,
  RefreshCw,
  Save,
  Sparkles,
  Waves,
} from "lucide-react";
import { Artwork } from "@/components/music/artwork";
import { TrackRow } from "@/components/music/track-row";
import { Button } from "@/components/ui/button";
import { ToastViewport, useToast } from "@/components/ui/toast";
import {
  ApiClientError,
  getMoodJourney,
  getRecommendations,
  savePlaylist,
  type RecommendationResult,
} from "@/lib/api-client";
import type { MoodJourneyResult } from "@/services/recommendation/mood-journey-service";
import type { RankedTrack } from "@/types/recommendation";

type DisplayResult = RecommendationResult | MoodJourneyResult;

function LoadingView() {
  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-12 sm:px-8">
      <div className="h-4 w-28 animate-pulse rounded bg-white/10" />
      <div className="mt-10 grid gap-8 md:grid-cols-[230px_1fr]">
        <div className="aspect-square animate-pulse rounded-3xl bg-white/[0.06]" />
        <div className="space-y-5 py-2">
          <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
          <div className="h-12 w-3/4 animate-pulse rounded bg-white/10" />
          <div className="h-4 w-full animate-pulse rounded bg-white/[0.06]" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-white/[0.06]" />
        </div>
      </div>
      <div className="mt-12 space-y-3">
        {[0, 1, 2, 3].map((item) => (
          <div className="h-24 animate-pulse rounded-2xl bg-white/[0.04]" key={item} />
        ))}
      </div>
    </main>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl border border-rose-200/10 bg-rose-300/[0.08] text-rose-200">
        <Disc3 className="size-6" />
      </span>
      <h1 className="mt-6 text-2xl font-semibold">We couldn’t find your mix</h1>
      <p className="mt-3 text-sm leading-6 text-white/50">{message}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button onClick={onRetry} variant="outline">
          <RefreshCw className="size-4" /> Try again
        </Button>
        <Link className="inline-flex h-9 items-center rounded-lg px-3 text-sm text-white/70 transition hover:bg-white/[0.05] hover:text-white" href="/">Back home</Link>
      </div>
    </div>
  );
}

function MoodArtwork({ tracks, title }: { tracks: RankedTrack[]; title: string }) {
  const firstFour = tracks.slice(0, 4);
  return (
    <div className="relative aspect-square w-full max-w-[250px] overflow-hidden rounded-[1.65rem] border border-white/10 bg-[#15121f] shadow-2xl shadow-violet-950/30">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(184,143,255,.5),transparent_45%),radial-gradient(circle_at_80%_85%,rgba(62,115,255,.38),transparent_40%)]" />
      {firstFour.map((track, index) => (
        <Artwork
          className={`absolute size-[46%] shadow-xl ${index === 0 ? "left-[10%] top-[10%] rotate-[-8deg]" : index === 1 ? "right-[8%] top-[15%] rotate-[7deg]" : index === 2 ? "bottom-[10%] left-[12%] rotate-[5deg]" : "bottom-[8%] right-[10%] rotate-[-6deg]"}`}
          key={track.id}
          title={track.title}
          url={track.artworkUrl}
          compact
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-[#09080f]/80 via-transparent to-transparent" />
      <div className="absolute bottom-4 left-4 right-4">
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-100/70">VibeSync mix</span>
        <p className="mt-1 truncate text-sm font-semibold text-white">{title}</p>
      </div>
    </div>
  );
}

function ResultsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const query = searchParams.get("query")?.trim() ?? "";
  const [result, setResult] = useState<DisplayResult | null>(null);
  const [tracks, setTracks] = useState<RankedTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<"relevance" | "title">("relevance");
  const [genre, setGenre] = useState("all");
  const [saved, setSaved] = useState(false);
  const { toast, notify, dismiss } = useToast();
  const journey = result && "phases" in result ? result : null;

  const fetchRecommendations = useCallback(async (isRegenerate = false) => {
    if (query.length < 3) {
      setLoading(false);
      setError("Enter a little more about the moment you want music for.");
      return;
    }
    if (isRegenerate) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const response = await getRecommendations(query);
      setResult(response.data);
      setTracks(response.data.tracks);
      setGenre("all");
      setSaved(false);
      notify("Fresh recommendations are ready.");
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Something went wrong while finding your tracks.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [notify, query]);

  const generateJourney = useCallback(async () => {
    if (query.length < 3) {
      setError("Enter a little more about the moment you want music for.");
      return;
    }
    setRefreshing(true);
    setError(null);
    try {
      const response = await getMoodJourney(query);
      setResult(response.data);
      setTracks(response.data.tracks);
      setGenre("all");
      setSaved(false);
      notify("Your mood journey is ready.");
    } catch (caught) {
      const message =
        caught instanceof ApiClientError
          ? caught.message
          : "Something went wrong while shaping your mood journey.";
      setError(message);
      notify(message, "error");
    } finally {
      setRefreshing(false);
    }
  }, [notify, query]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      await Promise.resolve();
      if (!active) return;
      setLoading(true);
      setError(null);
      if (query.length < 3) {
        setError("Enter a little more about the moment you want music for.");
        setLoading(false);
        return;
      }
      try {
        const response = await getRecommendations(query);
        if (!active) return;
        setResult(response.data);
        setTracks(response.data.tracks);
        setGenre("all");
        setSaved(false);
      } catch (caught) {
        if (active) {
          setError(
            caught instanceof ApiClientError
              ? caught.message
              : "Something went wrong while finding your tracks.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [query]);

  const genres = useMemo(
    () => [...new Set(tracks.map((track) => track.genre).filter((value): value is string => Boolean(value)))].sort(),
    [tracks],
  );
  const visibleTracks = useMemo(() => {
    const filtered = genre === "all" ? [...tracks] : tracks.filter((track) => track.genre === genre);
    if (sort === "title") filtered.sort((left, right) => left.title.localeCompare(right.title));
    else filtered.sort((left, right) => right.rankingScore - left.rankingScore);
    return filtered;
  }, [genre, sort, tracks]);
  const journeyVisiblePhases = useMemo(
    () =>
      journey?.phases.map((phase) => ({
        ...phase,
        tracks: phase.tracks
          .filter((track) => visibleTracks.some(({ id }) => id === track.id))
          .sort((left, right) =>
            sort === "title"
              ? left.title.localeCompare(right.title)
              : left.position - right.position,
          ),
      })) ?? [],
    [journey, sort, visibleTracks],
  );

  async function saveCurrentPlaylist() {
    if (!result || tracks.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const interpretedMood = journey
        ? JSON.stringify({
            kind: "mood-journey",
            version: 1,
            profile: result.interpretedMood,
            phases: journey.phases.map((phase) => ({
              id: phase.id,
              title: phase.title,
              description: phase.description,
              targetEnergy: phase.targetEnergy,
              trackIds: phase.tracks
                .filter((track) => tracks.some(({ id }) => id === track.id))
                .map(({ id }) => id),
            })),
          })
        : JSON.stringify({
            kind: "mood-profile",
            version: 1,
            profile: result.interpretedMood,
          });
      const response = await savePlaylist({
        title: result.playlistTitle,
        description: result.interpretedMood.primaryMood,
        originalMoodQuery: result.originalQuery,
        interpretedMood,
        tracks: tracks.map((track, position) => ({
          trackId: track.id,
          position,
          matchScore: track.matchScore,
          explanation: track.explanation,
        })),
      });
      setSaved(true);
      notify("Playlist saved to your collection.");
      router.push(`/playlists/${response.data.id}`);
    } catch (caught) {
      const message = caught instanceof ApiClientError ? caught.message : "Could not save this playlist.";
      setError(message);
      notify(message, "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingView />;
  if (error && !result) {
    return <ErrorState message={error} onRetry={() => void fetchRecommendations()} />;
  }
  if (!result) {
    return <ErrorState message="No search description was provided." onRetry={() => router.push("/")} />;
  }

  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-8 sm:px-8 sm:pt-12">
      <Link className="inline-flex items-center gap-2 text-sm text-white/45 transition hover:text-white" href="/">
        <ArrowLeft aria-hidden="true" className="size-4" /> New mood
      </Link>

      <section className="relative mt-8 overflow-hidden rounded-[2rem] border border-white/[0.08] bg-[#111018] p-5 sm:mt-10 sm:p-8 lg:p-10">
        <div aria-hidden="true" className="absolute -right-20 -top-32 size-96 rounded-full bg-violet-600/10 blur-[100px]" />
        <div className="relative grid items-center gap-8 sm:grid-cols-[200px_1fr] lg:grid-cols-[250px_1fr] lg:gap-12">
          <MoodArtwork title={result.playlistTitle} tracks={tracks} />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Your moment, in music</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-5xl">{result.playlistTitle}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/55">
              “{result.originalQuery}”
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/70">
                {result.interpretedMood.primaryMood}
              </span>
              {result.interpretedMood.context !== "unspecified" && (
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/70">
                  {result.interpretedMood.context}
                </span>
              )}
              {result.interpretedMood.atmosphere.slice(0, 2).map((tag) => (
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/60" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-white/40">
              <span className="inline-flex items-center gap-2"><ListMusic className="size-4" /> {tracks.length} tracks</span>
              <span className="inline-flex items-center gap-2"><Sparkles className="size-4" /> {result.rankingMetadata.semanticEmbeddings ? "Semantic discovery" : "Local discovery mode"}</span>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div aria-live="polite" className="mt-5 rounded-xl border border-rose-300/15 bg-rose-300/[0.07] px-4 py-3 text-sm text-rose-100">
          {error}
        </div>
      )}

      <section className="mt-10 sm:mt-14">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/35">Curated for your moment</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">Your tracklist <span className="ml-1 text-sm font-normal text-white/35">({tracks.length})</span></h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <span className="sr-only">Filter by genre</span>
              <select
                className="h-10 appearance-none rounded-xl border border-white/10 bg-[#14121b] pl-3 pr-9 text-xs text-white/75 outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                onChange={(event) => setGenre(event.target.value)}
                value={genre}
              >
                <option value="all">All genres</option>
                {genres.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-white/45" />
            </label>
            <label className="relative">
              <span className="sr-only">Sort tracks</span>
              <select
                className="h-10 appearance-none rounded-xl border border-white/10 bg-[#14121b] pl-3 pr-9 text-xs text-white/75 outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                onChange={(event) => setSort(event.target.value as "relevance" | "title")}
                value={sort}
              >
                <option value="relevance">Relevance</option>
                <option value="title">Title A–Z</option>
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-white/45" />
            </label>
            <Button
              disabled={refreshing}
              onClick={() =>
                journey
                  ? void generateJourney()
                  : void fetchRecommendations(true)
              }
              variant="outline"
            >
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} /> Regenerate
            </Button>
            {journey ? (
              <Button
                disabled={refreshing}
                onClick={() => void fetchRecommendations(true)}
                variant="outline"
              >
                <ListMusic className="size-4" /> Standard mix
              </Button>
            ) : (
              <Button disabled={refreshing} onClick={() => void generateJourney()} variant="outline">
                <Waves className={`size-4 ${refreshing ? "animate-pulse" : ""}`} /> Mood journey
              </Button>
            )}
            <Button
              className="bg-violet-300 text-[#180f22] hover:bg-violet-200"
              disabled={saving || tracks.length === 0}
              onClick={() => void saveCurrentPlaylist()}
            >
              {saved ? <Check className="size-4" /> : <Save className="size-4" />}
              {saving ? "Saving…" : "Save playlist"}
            </Button>
          </div>
        </div>

        {visibleTracks.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
            <ListMusic aria-hidden="true" className="mx-auto size-7 text-white/30" />
            <p className="mt-4 text-sm text-white/60">
              {tracks.length === 0 && result.tracks.length > 0
                ? "All tracks were removed from this draft."
                : tracks.length === 0
                  ? "No tracks were found for this description."
                  : "No tracks in this view."}
            </p>
            <p className="mt-1 text-xs text-white/35">
              {tracks.length === 0 && result.tracks.length > 0
                ? "Restore the catalog recommendations or try another moment."
                : "Try another genre or describe a new moment."}
            </p>
            {tracks.length === 0 && result.tracks.length > 0 ? (
              <Button className="mt-4" onClick={() => void fetchRecommendations(true)} variant="outline">
                Restore recommendations
              </Button>
            ) : null}
          </div>
        ) : journey ? (
          <div className="mt-5 space-y-5">
            {journeyVisiblePhases.map((phase, phaseIndex) => (
              <section
                aria-labelledby={`journey-phase-${phase.id}`}
                className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-4 sm:px-5"
                key={phase.id}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-200/55">
                      Phase {phaseIndex + 1} · {phase.profile.primaryMood}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold" id={`journey-phase-${phase.id}`}>
                      {phase.title}
                    </h3>
                    <p className="mt-1 text-xs text-white/45">{phase.description}</p>
                  </div>
                  <div className="w-full sm:w-36">
                    <div className="mb-1 flex justify-between text-[10px] text-white/35">
                      <span>Energy arc</span>
                      <span>{Math.round(phase.targetEnergy * 100)}%</span>
                    </div>
                    <div
                      aria-label={`${phase.title} target energy ${Math.round(phase.targetEnergy * 100)} percent`}
                      className="h-1.5 overflow-hidden rounded-full bg-white/10"
                      role="img"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-400 to-blue-300"
                        style={{ width: `${phase.targetEnergy * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
                {phase.tracks.length > 0 ? (
                  <ol className="mt-3">
                    {phase.tracks.map((track, index) => (
                      <TrackRow
                        index={index}
                        journeyPhase={phase.title}
                        key={track.id}
                        onRemove={(id) => {
                          setTracks((current) => current.filter((item) => item.id !== id));
                          notify("Track removed from this draft.");
                        }}
                        track={track}
                      />
                    ))}
                  </ol>
                ) : (
                  <p className="mt-4 rounded-lg border border-dashed border-white/10 px-4 py-5 text-center text-xs text-white/40">
                    No tracks in this phase for the selected filters.
                  </p>
                )}
              </section>
            ))}
          </div>
        ) : (
          <div className="mt-5">
            {visibleTracks.map((track, index) => (
              <TrackRow
                index={index}
                key={track.id}
                onRemove={(id) => {
                  setTracks((current) => current.filter((item) => item.id !== id));
                  notify("Track removed from this draft.");
                }}
                track={track}
              />
            ))}
          </div>
        )}
        <p className="mt-5 flex items-center gap-2 text-xs text-white/35">
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
          Recommendations are retrieved from the VibeSync catalog. Audio previews are shown only when provided by the source.
        </p>
      </section>
      <ToastViewport onDismiss={dismiss} toast={toast} />
    </main>
  );
}

export function RecommendationResults() {
  return <ResultsContent />;
}
