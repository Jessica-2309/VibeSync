import "./load-local-env";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import {
  fingerprintDataset,
  readCatalogSource,
  type CatalogSourceRow,
  type DatasetMode,
} from "@/lib/catalog/dataset";
import { importCatalogBatch } from "@/lib/catalog/import-batch";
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
  let batch: CatalogSourceRow[] = [];

  async function commitBatch() {
    if (batch.length === 0) {
      return;
    }

    const result = await importCatalogBatch(batch, async (records) => {
      const insertedRows = await db.track.createMany({
        data: records,
        skipDuplicates: true,
      });
      return insertedRows.count;
    });
    inserted += result.inserted;
    duplicates += result.duplicates;
    invalid += result.invalid;
    for (const row of result.invalidRows) {
      if (invalidDetailsPrinted >= MAX_INVALID_DETAILS) {
        break;
      }
      invalidDetailsPrinted += 1;
      console.error(`Row ${row.rowNumber}: ${row.message}`);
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
      batch.push(row);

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
