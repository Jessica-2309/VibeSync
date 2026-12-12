import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { readFmaCatalog } from "@/lib/catalog/fma";
import { FmaSampleManifestSchema } from "@/lib/catalog/schema";

export type DatasetMode = "fma" | "sample";

export type CatalogSourceRow = {
  rowNumber: number;
  value: unknown;
};

export const FMA_SOURCE_DIRECTORY = join(
  process.cwd(),
  "data",
  "source",
  "fma_metadata",
);
export const FMA_SAMPLE_PATH = join(
  process.cwd(),
  "data",
  "sample",
  "fma-sample.json",
);

export async function* readCatalogSource(
  mode: DatasetMode,
): AsyncGenerator<CatalogSourceRow> {
  if (mode === "sample") {
    const raw = JSON.parse(await readFile(FMA_SAMPLE_PATH, "utf8")) as unknown;
    const manifest = FmaSampleManifestSchema.safeParse(raw);
    if (!manifest.success) {
      throw new Error(
        `Invalid sample manifest: ${manifest.error.issues.map((issue) => issue.message).join("; ")}`,
      );
    }

    for (const [index, value] of manifest.data.records.entries()) {
      yield { rowNumber: index + 1, value };
    }
    return;
  }

  let rowNumber = 0;
  for await (const value of readFmaCatalog(FMA_SOURCE_DIRECTORY)) {
    rowNumber += 1;
    yield { rowNumber, value };
  }
}

async function hashFile(filePath: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk);
  }
  return hash.digest("hex");
}

export async function fingerprintDataset(mode: DatasetMode): Promise<string> {
  const paths =
    mode === "sample"
      ? [FMA_SAMPLE_PATH]
      : [
          join(FMA_SOURCE_DIRECTORY, "tracks.csv"),
          join(FMA_SOURCE_DIRECTORY, "echonest.csv"),
        ];
  const hash = createHash("sha256");

  for (const path of paths) {
    hash.update(path.split(/[\\/]/).pop() ?? path);
    hash.update(await hashFile(path));
  }

  return hash.digest("hex");
}
