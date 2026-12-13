-- Existing catalog rows and metadata remain untouched. Existing vectors must
-- be absent or already 384-dimensional for this safe in-place conversion.
DROP INDEX IF EXISTS "Track_embedding_hnsw_idx";

ALTER TABLE "Track"
ALTER COLUMN "embedding" TYPE vector(384)
USING "embedding"::vector(384);

CREATE INDEX "Track_embedding_hnsw_idx"
ON "Track" USING hnsw ("embedding" vector_cosine_ops);
