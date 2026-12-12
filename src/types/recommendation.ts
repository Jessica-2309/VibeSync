import type { RankingWeights } from "@/config/recommendation";
import type { SimilarTrack } from "@/types/track";

export type CompatibilityScores = {
  semanticSimilarity: number;
  moodCompatibility: number | null;
  energyCompatibility: number | null;
  valenceCompatibility: number | null;
  genreCompatibility: number | null;
  contextCompatibility: number | null;
};

export type MetadataMatch = {
  signal: "mood" | "energy" | "valence" | "genre" | "context";
  matched: boolean;
  compatibility: number;
  evidence: string;
};

export type ScoredCandidate = {
  track: SimilarTrack;
  scores: CompatibilityScores;
  metadataMatches: MetadataMatch[];
  relevanceScore: number;
};

export type ScoreBreakdown = CompatibilityScores & {
  diversityScore: number;
  normalizedWeights: Partial<Record<keyof RankingWeights, number>>;
};

export type RankedTrack = SimilarTrack & {
  semanticSimilarityScore: number;
  rankingScore: number;
  matchScore: number;
  position: number;
  metadataMatches: MetadataMatch[];
  scoreBreakdown: ScoreBreakdown;
  explanation: string;
};

export type RankingMetadata = {
  algorithm: "weighted-hybrid-v2";
  embeddingModel: string;
  semanticEmbeddings: boolean;
  candidatePoolSize: number;
  candidatesEvaluated: number;
  tracksReturned: number;
  scoreScale: "0-1";
  normalization: "weighted mean over available signals";
  weights: RankingWeights;
  artistRepetitionLimit: number;
};
