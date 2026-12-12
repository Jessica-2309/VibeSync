import {
  recommendationConfig,
  resolveRankingWeights,
  type RankingWeights,
} from "@/config/recommendation";
import { rankScoredCandidate } from "@/services/recommendation/scoring";
import type { RankedTrack, ScoredCandidate } from "@/types/recommendation";
import type { SimilarTrack } from "@/types/track";

export type PlaylistConstructionOptions = {
  artistRepetitionLimit?: number;
  maximumRelevanceDropForDiversity?: number;
  energyTransitionPenalty?: number;
  weights?: Partial<RankingWeights>;
  semanticEmbeddings: boolean;
};

type EvaluatedCandidate = {
  candidate: ScoredCandidate;
  ranked: RankedTrack;
};

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");
}

function artistKey(track: SimilarTrack): string {
  return normalize(track.artist) || track.id;
}

function trackIdentity(track: SimilarTrack): string {
  return `${artistKey(track)}\u0000${normalize(track.title)}`;
}

function novelty(count: number): number {
  if (count === 0) return 1;
  if (count === 1) return 0.45;
  return 0.15;
}

function diversityFor(
  candidate: ScoredCandidate,
  selected: readonly RankedTrack[],
): number {
  const artistCount = selected.filter(
    (track) => artistKey(track) === artistKey(candidate.track),
  ).length;
  const artistNovelty = novelty(artistCount);
  if (!candidate.track.genre) return artistNovelty;
  const genre = normalize(candidate.track.genre);
  const genreCount = selected.filter(
    (track) => track.genre && normalize(track.genre) === genre,
  ).length;
  return 0.65 * artistNovelty + 0.35 * novelty(genreCount);
}

function artistTrackCount(
  track: SimilarTrack,
  selected: readonly RankedTrack[],
): number {
  return selected.filter(
    (selectedTrack) => artistKey(selectedTrack) === artistKey(track),
  ).length;
}

function orderByEnergyContinuity(
  tracks: RankedTrack[],
  energyTransitionPenalty: number,
): RankedTrack[] {
  const [first, ...remaining] = tracks;
  if (!first) return [];
  const ordered = [first];
  while (remaining.length > 0) {
    const previous = ordered[ordered.length - 1]!;
    let bestIndex = 0;
    let bestOrderingScore = Number.NEGATIVE_INFINITY;
    for (const [index, candidate] of remaining.entries()) {
      const gap =
        previous.energyLevel !== null && candidate.energyLevel !== null
          ? Math.abs(previous.energyLevel - candidate.energyLevel)
          : 0;
      const score = candidate.rankingScore - energyTransitionPenalty * gap;
      if (score > bestOrderingScore) {
        bestOrderingScore = score;
        bestIndex = index;
      }
    }
    const [next] = remaining.splice(bestIndex, 1);
    if (next) ordered.push(next);
  }
  return ordered.map((track, position) => ({ ...track, position }));
}

export function constructPlaylist(
  candidates: readonly ScoredCandidate[],
  limit: number,
  options: PlaylistConstructionOptions,
): RankedTrack[] {
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new RangeError("Playlist size must be a positive safe integer.");
  }
  const artistRepetitionLimit =
    options.artistRepetitionLimit ?? recommendationConfig.artistRepetitionLimit;
  const maximumRelevanceDropForDiversity =
    options.maximumRelevanceDropForDiversity ??
    recommendationConfig.maximumRelevanceDropForDiversity;
  const energyTransitionPenalty =
    options.energyTransitionPenalty ?? recommendationConfig.energyTransitionPenalty;
  if (!Number.isSafeInteger(artistRepetitionLimit) || artistRepetitionLimit < 1) {
    throw new RangeError("Artist repetition limit must be a positive integer.");
  }
  if (
    !Number.isFinite(maximumRelevanceDropForDiversity) ||
    maximumRelevanceDropForDiversity < 0 ||
    maximumRelevanceDropForDiversity > 1
  ) {
    throw new RangeError("Maximum relevance drop must be between zero and one.");
  }
  if (
    !Number.isFinite(energyTransitionPenalty) ||
    energyTransitionPenalty < 0 ||
    energyTransitionPenalty > 1
  ) {
    throw new RangeError("Energy transition penalty must be between zero and one.");
  }

  const weights = resolveRankingWeights(options.weights);
  const remaining = [...candidates]
    .sort(
      (left, right) =>
        right.relevanceScore - left.relevanceScore ||
        right.track.similarity - left.track.similarity,
    )
    .filter((candidate, index, list) => {
      const identity = trackIdentity(candidate.track);
      return list.findIndex(
        (other) => trackIdentity(other.track) === identity,
      ) === index;
    });

  const selected: RankedTrack[] = [];
  while (remaining.length > 0 && selected.length < limit) {
    const evaluated = remaining
      .map((candidate) => {
        const diversity = diversityFor(candidate, selected);
        return {
          candidate,
          ranked: rankScoredCandidate(
            candidate,
            diversity,
            weights,
            options.semanticEmbeddings,
            selected.length,
          ),
        };
      })
      .sort(
        (left, right) =>
          right.ranked.rankingScore - left.ranked.rankingScore ||
          right.candidate.relevanceScore - left.candidate.relevanceScore ||
          right.candidate.track.similarity - left.candidate.track.similarity ||
          left.candidate.track.title.localeCompare(right.candidate.track.title) ||
          left.candidate.track.id.localeCompare(right.candidate.track.id),
      );

    const best = evaluated[0]!;
    let next: EvaluatedCandidate = best;
    if (artistTrackCount(best.candidate.track, selected) >= artistRepetitionLimit) {
      const alternative = evaluated.find(
        ({ candidate }) =>
          artistTrackCount(candidate.track, selected) < artistRepetitionLimit,
      );
      if (
        alternative &&
        best.candidate.relevanceScore - alternative.candidate.relevanceScore <=
          maximumRelevanceDropForDiversity
      ) {
        next = alternative;
      }
    }
    selected.push(next.ranked);
    remaining.splice(remaining.indexOf(next.candidate), 1);
  }
  return orderByEnergyContinuity(selected, energyTransitionPenalty);
}
