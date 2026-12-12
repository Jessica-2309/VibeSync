ALTER TABLE "Track"
ADD COLUMN "embeddingModel" VARCHAR(100),
ADD COLUMN "embeddingInputHash" CHAR(64);

CREATE INDEX "Track_embeddingModel_idx"
ON "Track"("embeddingModel");
