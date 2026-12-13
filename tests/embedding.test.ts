import assert from "node:assert/strict";
import test from "node:test";
import { EMBEDDING_DIMENSIONS } from "@/constants/embedding";
import { EmbeddingService } from "@/services/embeddings/embedding-service";
import { LocalLexicalEmbeddingProvider } from "@/services/embeddings/local-lexical-embedding-provider";
import { createEmbeddingProvider } from "@/services/embeddings/embedding-provider-factory";
import {
  createTrackEmbeddingDocument,
  TrackEmbeddingService,
} from "@/services/embeddings/track-embedding-service";
import type { EmbeddingProvider } from "@/services/embeddings/embedding-provider";
import type { TrackEmbeddingSource } from "@/types/embedding";

const track: TrackEmbeddingSource = {
  id: "track-1",
  title: "Quiet Harbour",
  artist: "Example Artist",
  album: "Night Sketches",
  genre: "Ambient",
  releaseYear: 2020,
  duration: 182,
  tags: ["ambient", "piano"],
  moodTags: [],
  energyLevel: 0.24,
  valence: null,
  danceability: null,
  acousticness: 0.91,
  instrumentalness: null,
  tempo: null,
  popularity: null,
  embeddingModel: null,
  embeddingInputHash: null,
};

function cosineSimilarity(left: number[], right: number[]): number {
  return left.reduce((sum, value, index) => sum + value * right[index], 0);
}

test("track document includes actual metadata and omits unavailable fields", () => {
  const document = createTrackEmbeddingDocument(track);

  assert.match(document, /Track: Quiet Harbour/);
  assert.match(document, /Genre: Ambient/);
  assert.match(document, /Catalog tags: ambient, piano/);
  assert.match(document, /Measured energy \(0-1\): 0\.24/);
  assert.doesNotMatch(document, /Mood tags:/);
  assert.doesNotMatch(document, /Measured valence/);
  assert.doesNotMatch(document, /Atmosphere:/);
});

test("metadata or model changes invalidate the embedding cache", () => {
  const provider: EmbeddingProvider = {
    model: "test-model",
    dimensions: EMBEDDING_DIMENSIONS,
    isSemantic: true,
    async embed(texts) {
      return texts.map(() => new Array(EMBEDDING_DIMENSIONS).fill(0));
    },
  };
  const service = new TrackEmbeddingService(new EmbeddingService(provider));
  const inputHash = service.getInputHash(track);

  assert.equal(service.needsEmbedding(track), true);
  assert.equal(
    service.needsEmbedding({
      ...track,
      embeddingModel: provider.model,
      embeddingInputHash: inputHash,
    }),
    false,
  );
  const changedModelService = new TrackEmbeddingService(
    new EmbeddingService({ ...provider, model: "test-model-v2" }),
  );
  assert.equal(
    changedModelService.needsEmbedding({
      ...track,
      embeddingModel: provider.model,
      embeddingInputHash: inputHash,
    }),
    true,
  );
  assert.notEqual(
    service.getInputHash({ ...track, genre: "Jazz" }),
    inputHash,
  );
});

test("embedding service rejects mismatched provider dimensions", () => {
  assert.throws(
    () =>
      new EmbeddingService({
        model: "wrong-dimensions",
        dimensions: 384,
        isSemantic: true,
        async embed() {
          return [];
        },
      }),
    /database requires 1536\./,
  );
});

test("development fallback is deterministic, lexical, and explicitly non-semantic", async () => {
  const provider = new LocalLexicalEmbeddingProvider();
  const embeddings = new EmbeddingService(provider);
  const [first, related, unrelated] = await embeddings.embedTexts([
    "ambient peaceful instrumental music",
    "peaceful ambient instrumental track",
    "fast distorted electric guitar",
  ]);

  assert.equal(provider.isSemantic, false);
  assert.equal(first.length, EMBEDDING_DIMENSIONS);
  assert.ok(cosineSimilarity(first, related) > cosineSimilarity(first, unrelated));
  const query = await embeddings.embedQuery("ambient peaceful instrumental music");
  assert.equal(query.model, provider.model);
  assert.equal(query.dimensions, EMBEDDING_DIMENSIONS);
  assert.equal(query.semantic, false);
  assert.deepEqual(query.vector, first);
  assert.deepEqual(
    first,
    (await embeddings.embedTexts(["ambient peaceful instrumental music"]))[0],
  );
});

test("missing API credentials select the development fallback, never production", () => {
  const provider = createEmbeddingProvider({ isProduction: false });
  assert.ok(provider instanceof LocalLexicalEmbeddingProvider);
  assert.equal(provider.isSemantic, false);
  assert.throws(
    () =>
      createEmbeddingProvider({
        selection: "openai",
        isProduction: false,
      }),
    /OPENAI_API_KEY is required/,
  );
  assert.throws(
    () => createEmbeddingProvider({ isProduction: true }),
    /OPENAI_API_KEY is required/,
  );
});
