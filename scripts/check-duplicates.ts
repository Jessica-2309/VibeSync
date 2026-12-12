import { CatalogTrackSchema } from "@/lib/catalog/schema";
import {
  readCatalogSource,
  type DatasetMode,
} from "@/lib/catalog/dataset";

const MAX_DUPLICATE_DETAILS = 20;

function catalogKey(title: string, artist: string, album: string): string {
  return JSON.stringify([title, artist, album]);
}

async function main() {
  const mode: DatasetMode = process.argv.includes("--sample") ? "sample" : "fma";
  const sourceIds = new Set<string>();
  const catalogKeys = new Set<string>();
  let valid = 0;
  let invalid = 0;
  let duplicateSourceIds = 0;
  let duplicateCatalogRecords = 0;
  let duplicateDetailsPrinted = 0;

  for await (const row of readCatalogSource(mode)) {
    const parsed = CatalogTrackSchema.safeParse(row.value);
    if (!parsed.success) {
      invalid += 1;
      continue;
    }

    valid += 1;
    const track = parsed.data;
    const sourceKey = `${track.source}:${track.sourceId}`;
    if (sourceIds.has(sourceKey)) {
      duplicateSourceIds += 1;
    } else {
      sourceIds.add(sourceKey);
    }

    const key = catalogKey(track.title, track.artist, track.album);
    if (catalogKeys.has(key)) {
      duplicateCatalogRecords += 1;
      if (duplicateDetailsPrinted < MAX_DUPLICATE_DETAILS) {
        duplicateDetailsPrinted += 1;
        console.warn(
          `Duplicate catalog record at row ${row.rowNumber}: ${track.title} — ${track.artist} — ${track.album}`,
        );
      }
    } else {
      catalogKeys.add(key);
    }
  }

  console.log(`Dataset: ${mode}`);
  console.log(`Valid records checked: ${valid}`);
  console.log(`Invalid records: ${invalid}`);
  console.log(`Duplicate source IDs: ${duplicateSourceIds}`);
  console.log(`Duplicate catalog identities: ${duplicateCatalogRecords}`);
  if (duplicateCatalogRecords > MAX_DUPLICATE_DETAILS) {
    console.log(
      `Showing at most ${MAX_DUPLICATE_DETAILS} duplicate catalog examples.`,
    );
  }

  if (invalid > 0 || duplicateSourceIds > 0 || duplicateCatalogRecords > 0) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error("Duplicate check failed:", error);
  process.exitCode = 1;
});
