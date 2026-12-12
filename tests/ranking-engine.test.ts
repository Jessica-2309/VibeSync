import assert from "node:assert/strict";
import test from "node:test";
import type { MoodProfile } from "@/lib/mood/schema";
import { rankTracks } from "@/services/recommendation/ranking-engine";
import type { SimilarTrack } from "@/types/track";

const profile: MoodProfile = {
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
};

const candidates: SimilarTrack[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    title: "Calm Rain",
    artist: "Test Artist",
    album: "Test Album",
    genre: "Ambient",
    duration: 180,
    moodTags: ["peaceful", "rainy"],
    energyLevel: 0.2,
    valence: 0.5,
    danceability: null,
    acousticness: 0.8,
    instrumentalness: 0.9,
    tempo: null,
    popularity: null,
    externalUrl: null,
    artworkUrl: null,
    previewUrl: null,
    similarity: 0.72,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    title: "Loud Run",
    artist: "Test Artist",
    album: "Test Album",
    genre: "Electronic",
    duration: 180,
    moodTags: ["energetic"],
    energyLevel: 0.9,
    valence: 0.9,
    danceability: null,
    acousticness: null,
    instrumentalness: null,
    tempo: null,
    popularity: null,
    externalUrl: null,
    artworkUrl: null,
    previewUrl: null,
    similarity: 0.7,
  },
];

test("ranking combines vector similarity and available mood metadata", () => {
  const result = rankTracks({
    candidates,
    profile,
    limit: 1,
    embeddingModel: "test-model",
    semanticEmbeddings: false,
  });

  assert.equal(result.tracks.length, 1);
  assert.equal(result.tracks[0]?.id, candidates[0]?.id);
  assert.ok((result.tracks[0]?.matchScore ?? -1) <= 1);
  assert.ok((result.tracks[0]?.matchScore ?? -1) >= 0);
  assert.match(result.tracks[0]?.explanation ?? "", /not semantic/);
  assert.equal(result.metadata.embeddingModel, "test-model");
  assert.equal(result.metadata.semanticEmbeddings, false);
  assert.equal(result.metadata.candidatesEvaluated, 2);
});
