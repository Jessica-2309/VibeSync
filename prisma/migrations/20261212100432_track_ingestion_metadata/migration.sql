ALTER TABLE "Track"
ADD COLUMN "previewUrl" TEXT,
ADD COLUMN "source" VARCHAR(50),
ADD COLUMN "sourceId" VARCHAR(100),
ADD COLUMN "license" VARCHAR(255),
ADD COLUMN "licenseUrl" TEXT;

CREATE UNIQUE INDEX "Track_source_sourceId_key"
ON "Track"("source", "sourceId");
