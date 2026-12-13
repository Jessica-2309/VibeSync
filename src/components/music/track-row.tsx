"use client";

import { Clock3, ExternalLink, Headphones, Heart, X } from "lucide-react";
import type { RankedTrack } from "@/types/recommendation";
import { Artwork } from "@/components/music/artwork";
import { Button } from "@/components/ui/button";
import { safeHttpUrl } from "@/utils/url";

type TrackRowProps = {
  track: RankedTrack;
  index: number;
  onRemove?: (id: string) => void;
  journeyPhase?: string;
};

function durationLabel(seconds: number | null): string {
  if (!seconds || !Number.isFinite(seconds)) return "—";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function signalLabel(value: number | null): string {
  return value === null ? "Unavailable" : `${Math.round(value * 100)}%`;
}

export function TrackRow({ track, index, onRemove, journeyPhase }: TrackRowProps) {
  const previewUrl = safeHttpUrl(track.previewUrl);
  const externalUrl = safeHttpUrl(track.externalUrl);
  const signals: Array<[string, number | null]> = [
    ["Semantic match", track.scoreBreakdown.semanticSimilarity],
    ["Mood compatibility", track.scoreBreakdown.moodCompatibility],
    ["Energy compatibility", track.scoreBreakdown.energyCompatibility],
    ["Genre compatibility", track.scoreBreakdown.genreCompatibility],
  ];

  return (
    <article className="group grid grid-cols-[2rem_3.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/[0.06] py-4 sm:grid-cols-[2.5rem_4rem_minmax(0,1fr)_auto] sm:gap-4">
      <span className="text-center font-mono text-xs text-white/35">
        {String(index + 1).padStart(2, "0")}
      </span>
      <Artwork
        title={track.title}
        url={track.artworkUrl}
        className="size-14 sm:size-16"
        compact
      />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="truncate text-sm font-semibold text-white sm:text-base">
            {track.title}
          </h3>
          {previewUrl && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-400/10 px-2 py-0.5 text-[10px] font-medium text-violet-200">
              <Headphones className="size-3" /> Preview
            </span>
          )}
          {journeyPhase && (
            <span className="rounded-full border border-blue-200/10 bg-blue-200/[0.06] px-2 py-0.5 text-[10px] text-blue-100/75">
              {journeyPhase}
            </span>
          )}
        </div>
        <p className="mt-1 truncate text-sm text-white/55">{track.artist}</p>
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-white/40 sm:max-w-2xl">
          {track.explanation}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-white/40">
          {track.genre && <span>{track.genre}</span>}
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3" /> {durationLabel(track.duration)}
          </span>
          {previewUrl ? (
            <audio
              aria-label={`Preview ${track.title} by ${track.artist}`}
              className="h-7 max-w-[190px] accent-violet-400"
              controls
              preload="none"
              src={previewUrl}
            />
          ) : (
            <span className="text-[11px] text-white/30">Preview unavailable</span>
          )}
          {externalUrl && (
            <a
              aria-label={`Open ${track.title} on its music source`}
              className="inline-flex items-center gap-1 text-[11px] text-violet-200/75 transition hover:text-violet-100 focus-visible:outline-2 focus-visible:outline-violet-300"
              href={externalUrl}
              rel="noreferrer"
              target="_blank"
            >
              Open source <ExternalLink aria-hidden="true" className="size-3" />
            </a>
          )}
        </div>
        <details className="mt-2 max-w-2xl rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
          <summary className="cursor-pointer list-none text-xs font-medium text-violet-100/75 marker:hidden focus-visible:outline-2 focus-visible:outline-violet-300">
            Why this track?
          </summary>
          <div className="mt-3 border-t border-white/[0.06] pt-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {signals.map(([label, value]) => (
                <div className="rounded-md bg-white/[0.035] px-2 py-1.5" key={label}>
                  <p className="text-[10px] text-white/40">{label}</p>
                  <p className="mt-0.5 text-xs font-semibold text-white/80">
                    {signalLabel(value)}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-4 text-white/35">
              Scores are internal recommendation signals, not objective measures of music quality.
            </p>
          </div>
        </details>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="rounded-full border border-violet-300/15 bg-violet-300/[0.08] px-2.5 py-1 text-xs font-semibold text-violet-100">
          {Math.round(track.matchScore * 100)}%
        </span>
        {onRemove && (
          <Button
            aria-label={`Remove ${track.title}`}
            className="text-white/45 opacity-100 hover:text-rose-200 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            onClick={() => onRemove(track.id)}
            size="icon"
            variant="ghost"
          >
            <X className="size-4" />
          </Button>
        )}
        {!onRemove && (
          <Heart aria-hidden="true" className="hidden size-4 text-white/20 sm:block" />
        )}
      </div>
    </article>
  );
}
