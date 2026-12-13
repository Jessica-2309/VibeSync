import assert from "node:assert/strict";
import test from "node:test";
import type { MoodProfile } from "@/lib/mood/schema";
import {
  DEFAULT_RANKING_WEIGHTS,
  resolveRankingWeights,
} from "@/config/recommendation";
import { scoreMetadataCompatibility } from "@/services/recommendation/metadata-compatibility";
import { constructPlaylist } from "@/services/recommendation/playlist-constructor";
import { rankTracks, type RankingInput } from "@/services/recommendation/ranking-engine";
import { scoreCandidates } from "@/services/recommendation/scoring";
import type { SimilarTrack } from "@/types/track";

function createTrack(id: string, overrides: Partial<SimilarTrack> = {}): SimilarTrack {
  return {
    id,
    title: `Track ${id}`,
    artist: `Artist ${id}`,
    album: "Album",
    genre: null,
    duration: 180,
    tags: [],
    moodTags: [],
    energyLevel: null,
    valence: null,
    danceability: null,
    acousticness: null,
    instrumentalness: null,
    tempo: null,
    popularity: null,
    externalUrl: null,
    artworkUrl: null,
    previewUrl: null,
    similarity: 0.7,
    ...overrides,
  };
}

function createProfile(overrides: Partial<MoodProfile> = {}): MoodProfile {
  return {
    primaryMood: "peaceful",
    secondaryMood: null,
    energyLevel: 0.2,
    valence: 0.5,
    atmosphere: ["rainy"],
    context: "relaxation",
    suggestedGenres: ["ambient"],
    userIntent: "relaxation",
    confidence: 0.8,
    isAmbiguous: false,
    clarifyingQuestion: null,
    ...overrides,
  };
}

function rankInput(
  candidates: SimilarTrack[],
  profile = createProfile(),
  overrides: Partial<RankingInput> = {},
): RankingInput {
  return {
    candidates,
    profile,
    limit: 20,
    embeddingModel: "test-embedding-model",
    semanticEmbeddings: true,
    ...overrides,
  };
}

test("scores actual mood, context, energy, valence, and genre metadata", () => {
  const result = scoreMetadataCompatibility(
    createTrack("compatible", {
      genre: "Ambient",
      moodTags: ["calm", "rainy", "reading"],
      energyLevel: 0.2,
      valence: 0.4,
    }),
    createProfile({ context: "reading", atmosphere: ["rainy"] }),
  );
  assert.equal(result.scores.moodCompatibility, 1);
  assert.equal(result.scores.energyCompatibility, 1);
  assert.equal(result.scores.valenceCompatibility, 0.9);
  assert.equal(result.scores.genreCompatibility, 1);
  assert.equal(result.scores.contextCompatibility, 1);
  assert.equal(result.metadataMatches.length, 5);
  assert.ok(result.metadataMatches.every(({ evidence }) => evidence.length > 0));
});

test("missing optional metadata is excluded rather than penalized", () => {
  const track = createTrack("sparse", { similarity: 0.4 });
  const scored = scoreCandidates([track], createProfile());
  const result = rankTracks(rankInput([track]));
  assert.equal(scored[0]?.scores.moodCompatibility, null);
  assert.equal(scored[0]?.scores.energyCompatibility, null);
  assert.equal(scored[0]?.scores.valenceCompatibility, null);
  assert.equal(scored[0]?.scores.genreCompatibility, null);
  assert.equal(scored[0]?.scores.contextCompatibility, null);
  assert.equal(result.tracks[0]?.semanticSimilarityScore, 0.7);
  assert.ok(result.tracks[0]!.rankingScore >= 0.7);
  assert.ok(result.tracks[0]!.rankingScore <= 1);
});

test("metadata reranking can improve fit over raw cosine ordering", () => {
  const vectorNearest = createTrack("vector-nearest", {
    similarity: 0.95,
    genre: "Electronic",
    moodTags: ["energetic", "workout"],
    energyLevel: 0.95,
    valence: 0.9,
  });
  const moodFit = createTrack("mood-fit", {
    similarity: 0.7,
    genre: "Ambient",
    moodTags: ["calm", "rainy", "relaxation"],
    energyLevel: 0.2,
    valence: 0.5,
  });
  const result = rankTracks(
    rankInput([vectorNearest, moodFit], createProfile(), { limit: 1 }),
  );
  assert.equal(vectorNearest.id, "vector-nearest");
  assert.equal(result.tracks[0]?.id, "mood-fit");
});

test("different mood profiles choose different matching catalog candidates", () => {
  const candidates = [
    createTrack("calm-track", {
      genre: "Ambient",
      moodTags: ["peaceful", "rainy", "relaxation"],
      energyLevel: 0.15,
      valence: 0.45,
    }),
    createTrack("workout-track", {
      genre: "Electronic",
      moodTags: ["energetic", "workout"],
      energyLevel: 0.9,
      valence: 0.9,
    }),
  ];
  const peaceful = rankTracks(rankInput(candidates, createProfile(), { limit: 1 }));
  const workout = rankTracks(
    rankInput(
      candidates,
      createProfile({
        primaryMood: "upbeat",
        energyLevel: 0.9,
        valence: 0.9,
        context: "workout",
        atmosphere: [],
        suggestedGenres: ["electronic"],
      }),
      { limit: 1 },
    ),
  );
  assert.equal(peaceful.tracks[0]?.id, "calm-track");
  assert.equal(workout.tracks[0]?.id, "workout-track");
});

test("ranking weights can prioritize cosine similarity", () => {
  const weights = resolveRankingWeights({
    semanticSimilarity: 1,
    moodCompatibility: 0,
    energyCompatibility: 0,
    valenceCompatibility: 0,
    genreCompatibility: 0,
    contextCompatibility: 0,
    diversityScore: 0,
  });
  const result = rankTracks(
    rankInput(
      [
        createTrack("nearest", { similarity: 0.9 }),
        createTrack("other", { similarity: 0.2 }),
      ],
      createProfile(),
      { weights, limit: 1 },
    ),
  );
  assert.equal(result.tracks[0]?.id, "nearest");
  assert.equal(result.metadata.weights.semanticSimilarity, 1);
});

test("playlist removes duplicate tracks and enforces the artist limit when viable", () => {
  const candidates = [
    createTrack("a1", { artist: "Same Artist", title: "First" }),
    createTrack("a1-duplicate", { artist: "same artist", title: " first " }),
    createTrack("a2", { artist: "Same Artist", title: "Second" }),
    createTrack("b1", { artist: "Another Artist", title: "Third" }),
  ];
  const result = rankTracks(
    rankInput(candidates, createProfile(), { limit: 2, artistRepetitionLimit: 1 }),
  );
  assert.equal(new Set(result.tracks.map((track) => `${track.artist}:${track.title.toLowerCase().trim()}`)).size, 2);
  assert.equal(result.tracks.filter((track) => track.artist.toLowerCase() === "same artist").length, 1);
});

test("genre diversity is a soft tie-breaker within the configured relevance slack", () => {
  const profile = createProfile();
  const sameGenre = createTrack("same", {
    artist: "First", genre: "Ambient", similarity: 0.8,
  });
  const newGenre = createTrack("different", {
    artist: "Second", genre: "Jazz", similarity: 0.77,
  });
  const scored = scoreCandidates([sameGenre, newGenre], profile);
  const tracks = constructPlaylist(scored, 2, {
    semanticEmbeddings: true,
    weights: DEFAULT_RANKING_WEIGHTS,
  });
  assert.equal(tracks.length, 2);
  assert.ok(tracks.some((track) => track.genre === "Jazz"));
});

test("playlist ordering smooths energy transitions without dropping tracks", () => {
  const candidates = [
    createTrack("low", { energyLevel: 0.1, similarity: 0.8 }),
    createTrack("medium", { energyLevel: 0.4, similarity: 0.79 }),
    createTrack("high", { energyLevel: 0.95, similarity: 0.78 }),
  ];
  const result = rankTracks(rankInput(candidates, createProfile(), { limit: 3 }));
  assert.deepEqual(new Set(result.tracks.map((track) => track.id)), new Set(["low", "medium", "high"]));
  assert.deepEqual(result.tracks.map((track) => track.position), [0, 1, 2]);
});

test("ranked tracks include grounded explanations and normalized score metadata", () => {
  const result = rankTracks(
    rankInput([
      createTrack("grounded", {
        genre: "Ambient",
        moodTags: ["peaceful", "rainy"],
        energyLevel: 0.2,
        valence: 0.5,
      }),
    ]),
  );
  const track = result.tracks[0]!;
  assert.ok(track.explanation.includes("Cosine semantic similarity"));
  assert.ok(track.metadataMatches.every(({ evidence }) => track.explanation.includes(evidence)));
  assert.equal(track.rankingScore, track.matchScore);
  assert.equal(result.metadata.algorithm, "weighted-hybrid-v2");
  assert.equal(result.metadata.scoreScale, "0-1");
});

test("invalid limits and all-zero weights are rejected", () => {
  assert.throws(() => rankTracks(rankInput([], createProfile(), { limit: 0 })), RangeError);
  assert.throws(
    () =>
      resolveRankingWeights({
        semanticSimilarity: 0,
        moodCompatibility: 0,
        energyCompatibility: 0,
        valenceCompatibility: 0,
        genreCompatibility: 0,
        contextCompatibility: 0,
        diversityScore: 0,
      }),
    /Invalid recommendation ranking weights/,
  );
});
