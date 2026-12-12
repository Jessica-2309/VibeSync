import "dotenv/config";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import {
  fingerprintDataset,
  readCatalogSource,
  type DatasetMode,
} from "@/lib/catalog/dataset";
import { CatalogTrackSchema } from "@/lib/catalog/schema";
import { getDatabaseClient } from "@/lib/db/client";

const BATCH_SIZE = 500;
const MAX_INVALID_DETAILS = 20;

type ImportCheckpoint = {
  version: 1;
  datasetHash: string;
  rowsRead: number;
  inserted: number;
  duplicates: number;
  invalid: number;
};

const ImportCheckpointSchema = z.object({
  version: z.literal(1),
  datasetHash: z.string().regex(/^[a-f0-9]{64}$/),
  rowsRead: z.number().int().nonnegative(),
  inserted: z.number().int().nonnegative(),
  duplicates: z.number().int().nonnegative(),
  invalid: z.number().int().nonnegative(),
});

function emptyCheckpoint(datasetHash: string): ImportCheckpoint {
  return {
    version: 1,
    datasetHash,
    rowsRead: 0,
    inserted: 0,
    duplicates: 0,
    invalid: 0,
  };
}

function checkpointPath(mode: DatasetMode): string {
  return join(process.cwd(), "data", "state", `import-${mode}.json`);
}

async function readCheckpoint(
  path: string,
  datasetHash: string,
  reset: boolean,
): Promise<ImportCheckpoint> {
  if (reset) {
    return emptyCheckpoint(datasetHash);
  }

  let contents: string;
  try {
    contents = await readFile(path, "utf8");
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return emptyCheckpoint(datasetHash);
    }
    throw error;
  }

  const parsed = ImportCheckpointSchema.safeParse(JSON.parse(contents) as unknown);
  if (!parsed.success) {
    throw new Error(`Invalid import checkpoint at ${path}: ${parsed.error.message}`);
  }
  if (parsed.data.datasetHash !== datasetHash) {
    throw new Error(
      "Import checkpoint belongs to a different dataset. Use --reset to restart safely.",
    );
  }
  return parsed.data;
}

async function writeCheckpoint(
  path: string,
  checkpoint: ImportCheckpoint,
): Promise<void> {
  await mkdir(join(process.cwd(), "data", "state"), { recursive: true });
  const temporaryPath = `${path}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(checkpoint, null, 2)}\n`, "utf8");
  await rename(temporaryPath, path);
}

async function runImport() {
  const mode: DatasetMode = process.argv.includes("--sample") ? "sample" : "fma";
  const reset = process.argv.includes("--reset");
  const hash = await fingerprintDataset(mode);
  const path = checkpointPath(mode);
  const checkpoint = await readCheckpoint(path, hash, reset);
  const db = getDatabaseClient();
  let sourceRowsInBatch = 0;
  let rowsRead = checkpoint.rowsRead;
  let inserted = checkpoint.inserted;
  let duplicates = checkpoint.duplicates;
  let invalid = checkpoint.invalid;
  let invalidDetailsPrinted = 0;
  let batch: Prisma.TrackCreateManyInput[] = [];

  async function commitBatch() {
    if (sourceRowsInBatch === 0) {
      return;
    }

    if (batch.length > 0) {
      const result = await db.track.createMany({
        data: batch,
        skipDuplicates: true,
      });
      inserted += result.count;
      duplicates += batch.length - result.count;
    }

    rowsRead += sourceRowsInBatch;
    sourceRowsInBatch = 0;
    batch = [];
    const nextCheckpoint = {
      version: 1 as const,
      datasetHash: hash,
      rowsRead,
      inserted,
      duplicates,
      invalid,
    };
    await writeCheckpoint(path, nextCheckpoint);
    console.log(
      `Read ${rowsRead} rows; inserted ${inserted}; duplicate rows skipped ${duplicates}; invalid ${invalid}.`,
    );
  }

  try {
    for await (const row of readCatalogSource(mode)) {
      if (row.rowNumber <= checkpoint.rowsRead) {
        continue;
      }

      sourceRowsInBatch += 1;
      const parsed = CatalogTrackSchema.safeParse(row.value);
      if (parsed.success) {
        batch.push(parsed.data);
      } else {
        invalid += 1;
        if (invalidDetailsPrinted < MAX_INVALID_DETAILS) {
          invalidDetailsPrinted += 1;
          console.error(
            `Row ${row.rowNumber}: ${parsed.error.issues
              .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
              .join("; ")}`,
          );
        }
      }

      if (sourceRowsInBatch >= BATCH_SIZE) {
        await commitBatch();
      }
    }

    await commitBatch();
    console.log(
      `Import complete (${mode}): ${rowsRead} rows read, ${inserted} inserted, ${duplicates} duplicates skipped, ${invalid} invalid.`,
    );
    if (invalid > 0) {
      process.exitCode = 1;
    }
  } finally {
    await db.$disconnect();
  }
}

runImport().catch((error: unknown) => {
  console.error("Catalog import failed; the last committed checkpoint is safe to resume:", error);
  process.exitCode = 1;
});
