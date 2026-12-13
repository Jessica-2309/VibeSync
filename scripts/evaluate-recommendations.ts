import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { recommendationConfig, resolveRankingWeights } from "@/config/recommendation";
import { CatalogTrackSchema, FmaSampleManifestSchema } from "@/lib/catalog/schema";
import { EmbeddingService } from "@/services/embeddings/embedding-service";
import { LocalLexicalEmbeddingProvider } from "@/services/embeddings/local-lexical-embedding-provider";
import { createTrackEmbeddingDocument } from "@/services/embeddings/track-embedding-service";
import { DeterministicMoodInterpretationProvider } from "@/services/mood/deterministic-mood-interpretation-provider";
import { rankTracks } from "@/services/recommendation/ranking-engine";
import { scoreCandidates } from "@/services/recommendation/scoring";
import type { SimilarTrack } from "@/types/track";
import { recommendationEvaluationQueries } from "./recommendation-evaluation-queries";

const SampleTracksSchema = z.array(CatalogTrackSchema).min(1);
const topCount = 10;

function cosineSimilarity(left: readonly number[], right: readonly number[]): number {
  if (left.length !== right.length) {
    throw new RangeError("Cannot compare embeddings with different dimensions.");
  }
  return left.reduce((sum, value, index) => sum + value * right[index]!, 0);
}

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function mean(values: readonly number[]): number | null {
  return values.length === 0
    ? null
    : values.reduce((total, value) => total + value, 0) / values.length;
}

function metadataFit(
  candidate: ReturnType<typeof scoreCandidates>[number],
  weights: ReturnType<typeof resolveRankingWeights>,
): number | null {
  const signals = [
    ["moodCompatibility", candidate.scores.moodCompatibility],
    ["energyCompatibility", candidate.scores.energyCompatibility],
    ["valenceCompatibility", candidate.scores.valenceCompatibility],
    ["genreCompatibility", candidate.scores.genreCompatibility],
    ["contextCompatibility", candidate.scores.contextCompatibility],
  ] as const;
  const available = signals.filter(
    (signal): signal is (typeof signals)[number] & { 1: number } =>
      signal[1] !== null && weights[signal[0]] > 0,
  );
  const totalWeight = available.reduce(
    (sum, [key]) => sum + weights[key],
    0,
  );
  return totalWeight === 0
    ? null
    : available.reduce(
        (sum, [key, score]) => sum + weights[key] * score,
        0,
      ) / totalWeight;
}

function formatScore(value: number | null): string {
  return value === null ? "n/a" : value.toFixed(3);
}

function escapeCell(value: string): string {
  return value.replace(/[|\r\n]/g, " ").trim();
}

type ScenarioResult = {
  query: string;
  mood: string;
  context: string;
  returned: number;
  topTracks: string[];
  uniqueArtists: number;
  uniqueGenres: number;
  artistLimitViolations: number;
  rawMetadataFit: number | null;
  rankedMetadataFit: number | null;
  topTenIds: string[];
  groundedExplanations: number;
  explanationCount: number;
};

async function main(): Promise<void> {
  const samplePath = join(process.cwd(), "data", "sample", "fma-sample.json");
  const rawSample: unknown = JSON.parse(await readFile(samplePath, "utf8"));
  const manifest = FmaSampleManifestSchema.parse(rawSample);
  const records = SampleTracksSchema.parse(manifest.records);
  const tracks: SimilarTrack[] = records.map((record) => ({
    id: `${record.source}:${record.sourceId}`,
    title: record.title,
    artist: record.artist,
    album: record.album,
    genre: record.genre,
    duration: record.duration,
    tags: record.tags,
    moodTags: record.moodTags,
    energyLevel: record.energyLevel,
    valence: record.valence,
    danceability: record.danceability,
    acousticness: record.acousticness,
    instrumentalness: record.instrumentalness,
    tempo: record.tempo,
    popularity: record.popularity,
    externalUrl: record.externalUrl,
    artworkUrl: record.artworkUrl,
    previewUrl: record.previewUrl,
    similarity: 0,
  }));
  const embeddings = new EmbeddingService(new LocalLexicalEmbeddingProvider());
  const trackDocuments = tracks.map((track, index) =>
    createTrackEmbeddingDocument({
      ...track,
      releaseYear: records[index]!.releaseYear,
    }),
  );
  const allVectors = await embeddings.embedTexts([
    ...trackDocuments,
    ...recommendationEvaluationQueries.map(({ query }) => query),
  ]);
  const trackVectors = allVectors.slice(0, tracks.length);
  const queryVectors = allVectors.slice(tracks.length);
  const interpreter = new DeterministicMoodInterpretationProvider();
  const weights = resolveRankingWeights();
  const results: ScenarioResult[] = [];

  for (const [index, scenario] of recommendationEvaluationQueries.entries()) {
    const queryVector = queryVectors[index];
    if (!queryVector) {
      throw new Error(`Missing query embedding for "${scenario.query}".`);
    }

    const candidates = tracks
      .map((track, trackIndex) => {
        const trackVector = trackVectors[trackIndex];
        if (!trackVector) {
          throw new Error(`Missing track embedding for "${track.title}".`);
        }
        return {
          ...track,
          similarity: cosineSimilarity(queryVector, trackVector),
        };
      })
      .sort((left, right) => right.similarity - left.similarity)
      .slice(0, Math.min(recommendationConfig.candidatePoolSize, tracks.length));

    const profile = await interpreter.interpret(scenario.query);
    const scored = scoreCandidates(candidates, profile, weights);
    const scoresById = new Map(scored.map((candidate) => [candidate.track.id, candidate]));
    const rawTop = [...candidates]
      .sort((left, right) => right.similarity - left.similarity)
      .slice(0, topCount)
      .map((track) => scoresById.get(track.id))
      .filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== undefined);
    const ranked = rankTracks({
      candidates,
      profile,
      limit: recommendationConfig.defaultPlaylistSize,
      embeddingModel: embeddings.model,
      semanticEmbeddings: embeddings.isSemantic,
      candidatePoolSize: recommendationConfig.candidatePoolSize,
    });
    const rankedTop = ranked.tracks
      .slice(0, topCount)
      .map((track) => scoresById.get(track.id))
      .filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== undefined);
    const artistCounts = new Map<string, number>();
    for (const track of ranked.tracks) {
      const key = normalize(track.artist);
      artistCounts.set(key, (artistCounts.get(key) ?? 0) + 1);
    }

    results.push({
      query: scenario.query,
      mood: profile.primaryMood,
      context: profile.context,
      returned: ranked.tracks.length,
      topTracks: ranked.tracks.slice(0, 3).map((track) =>
        `${track.title} — ${track.artist} (${track.genre ?? "genre unavailable"})`,
      ),
      uniqueArtists: new Set(ranked.tracks.map((track) => normalize(track.artist))).size,
      uniqueGenres: new Set(
        ranked.tracks
          .map((track) => track.genre)
          .filter((genre): genre is string => genre !== null)
          .map(normalize),
      ).size,
      artistLimitViolations: [...artistCounts.values()].filter(
        (count) => count > recommendationConfig.artistRepetitionLimit,
      ).length,
      rawMetadataFit: mean(
        rawTop
          .map((candidate) => metadataFit(candidate, weights))
          .filter((score): score is number => score !== null),
      ),
      rankedMetadataFit: mean(
        rankedTop
          .map((candidate) => metadataFit(candidate, weights))
          .filter((score): score is number => score !== null),
      ),
      topTenIds: ranked.tracks.slice(0, 10).map((track) => track.id),
      groundedExplanations: ranked.tracks.filter((track) =>
        track.metadataMatches.every(({ evidence }) =>
          track.explanation.includes(evidence),
        ),
      ).length,
      explanationCount: ranked.tracks.length,
    });
  }

  const pairwiseTopFiveOverlap: number[] = [];
  for (let left = 0; left < results.length; left += 1) {
    for (let right = left + 1; right < results.length; right += 1) {
      const leftSet = new Set(results[left]!.topTenIds.slice(0, 5));
      const rightSet = new Set(results[right]!.topTenIds.slice(0, 5));
      const union = new Set([...leftSet, ...rightSet]);
      const intersection = [...leftSet].filter((id) => rightSet.has(id));
      pairwiseTopFiveOverlap.push(intersection.length / union.size);
    }
  }

  const metadataCoverage = {
    moodTags: records.filter((track) => track.moodTags.length > 0).length,
    energy: records.filter((track) => track.energyLevel !== null).length,
    valence: records.filter((track) => track.valence !== null).length,
    genre: records.filter((track) => track.genre !== null).length,
  };
  const rawMean = mean(
    results
      .map((result) => result.rawMetadataFit)
      .filter((score): score is number => score !== null),
  );
  const rankedMean = mean(
    results
      .map((result) => result.rankedMetadataFit)
      .filter((score): score is number => score !== null),
  );
  const report = [
    "# Recommendation Engine Evaluation",
    "",
    `Generated from the ${escapeCell(manifest.label)} catalog (${records.length} records).`,
    "",
    "## Method and limitations",
    "",
    `- Tracks are loaded and validated from \`data/sample/fma-sample.json\`; no catalog records or metadata are fabricated.`,
    `- The same ${embeddings.dimensions}-dimensional local lexical embedding provider is used for track documents and user queries. Its cosine similarity is **not semantic** and is only an offline plumbing check.`,
    `- Candidates are retrieved by in-memory cosine similarity, not PostgreSQL/pgvector. The evaluation runs without a database or third-party API.`,
    `- This FMA metadata sample declares ${manifest.metadataLicense}; individual track license fields vary and are retained in the source dataset. The report lists sample titles/artists for identification.`,
    `- Sample metadata coverage: mood tags ${metadataCoverage.moodTags}/${records.length}; measured energy ${metadataCoverage.energy}/${records.length}; measured valence ${metadataCoverage.valence}/${records.length}; genre ${metadataCoverage.genre}/${records.length}. Empty mood tags and missing measurements remain unavailable rather than inferred.`,
    "- The metadata-fit comparison is a ranking-objective proxy computed from the same available metadata signals used by the ranker. It is not independent ground truth or a human relevance judgment.",
    "",
    "## Ten-query results",
    "",
    "| Query | Interpreted mood / context | Tracks | Top 3 catalog results | Artists / genres | Raw → ranked metadata fit |",
    "|---|---|---:|---|---:|---:|",
    ...results.map((result) =>
      `| ${escapeCell(result.query)} | ${escapeCell(`${result.mood} / ${result.context}`)} | ${result.returned} | ${result.topTracks.map(escapeCell).join("<br>")} | ${result.uniqueArtists} / ${result.uniqueGenres} | ${formatScore(result.rawMetadataFit)} → ${formatScore(result.rankedMetadataFit)} |`,
    ),
    "",
    "## Aggregate checks",
    "",
    `- Mean top-10 metadata-fit proxy: raw cosine ${formatScore(rawMean)}; hybrid ranking ${formatScore(rankedMean)}; change ${rawMean === null || rankedMean === null ? "n/a" : (rankedMean - rawMean).toFixed(3)}.`,
    `- Mean pairwise Jaccard overlap across query top-5 results: ${formatScore(mean(pairwiseTopFiveOverlap))} (lower indicates more query-dependent results, not necessarily better relevance).`,
    `- Explanations include all emitted metadata-match evidence for ${results.reduce((sum, result) => sum + result.groundedExplanations, 0)}/${results.reduce((sum, result) => sum + result.explanationCount, 0)} recommendations.`,
    `- Artist repetition-limit violations: ${results.reduce((sum, result) => sum + result.artistLimitViolations, 0)} across the ten playlists.`,
    `- Playlist sizes: ${results.map((result) => result.returned).join(", ")}; each run can return the full 20 tracks, but this 20-track sample provides no surplus candidates to test diversity choices at scale.`,
    "",
    "## Interpretation",
    "",
    "The sample is adequate for exercising retrieval, metadata-aware reranking, query variation, playlist selection, and grounded explanations. Its 0% mood-tag coverage prevents direct validation of explicit mood-tag matches, and its small size limits diversity testing. Local lexical vectors are deliberately not presented as semantic retrieval quality. A production-quality relevance assessment requires a populated PostgreSQL/pgvector catalog with the configured semantic embedding provider, plus human-labeled query-to-track judgments.",
    "",
  ].join("\n");
  const reportDirectory = join(process.cwd(), "reports");
  await mkdir(reportDirectory, { recursive: true });
  const reportPath = join(reportDirectory, "recommendation-evaluation.md");
  await writeFile(reportPath, report, "utf8");

  console.log(`Sample tracks: ${records.length}`);
  console.log(`Queries evaluated: ${results.length}`);
  console.log(`Embedding model: ${embeddings.model} (${embeddings.dimensions} dimensions; semantic=${embeddings.isSemantic})`);
  console.log(`Mean top-10 metadata fit: raw=${formatScore(rawMean)}, ranked=${formatScore(rankedMean)}`);
  console.log(`Mean top-5 query overlap: ${formatScore(mean(pairwiseTopFiveOverlap))}`);
  console.log(`Report: ${reportPath}`);
}

main().catch((error: unknown) => {
  console.error("Recommendation evaluation failed:", error);
  process.exitCode = 1;
});
