import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  CatalogTrackSchema,
  type CatalogTrack,
} from "@/lib/catalog/schema";
import { FMA_SOURCE_DIRECTORY } from "@/lib/catalog/dataset";
import { readFmaCatalog } from "@/lib/catalog/fma";

const SAMPLE_SIZE = 200;
const OUTPUT_PATH = join(
  process.cwd(),
  "data",
  "sample",
  "fma-sample.json",
);
const ATTRIBUTION =
  "Michaël Defferrard, Kirell Benzi, Pierre Vandergheynst, and Xavier Bresson";
const SOURCE_URL = "https://github.com/mdeff/fma";
const CITATION =
  "M. Defferrard et al., FMA: A Dataset for Music Analysis, ISMIR 2017. https://arxiv.org/abs/1612.01840";

function isPermissivelyLicensed(label: string | null): boolean {
  if (!label) {
    return false;
  }
  const normalized = label.toLowerCase();
  if (
    normalized.includes("noncommercial") ||
    normalized.includes("non-commercial") ||
    normalized.includes("noderivatives") ||
    normalized.includes("no derivatives") ||
    normalized.includes("common law")
  ) {
    return false;
  }
  return (
    normalized.includes("attribution") ||
    normalized.startsWith("cc0") ||
    normalized.startsWith("public domain")
  );
}

function catalogIdentity(track: {
  title: string;
  artist: string;
  album: string;
}): string {
  return JSON.stringify([track.title, track.artist, track.album]);
}

async function main(): Promise<void> {
  const genres = new Map<string, CatalogTrack[]>();
  const sourceIds = new Set<string>();
  const identities = new Set<string>();
  let invalid = 0;
  let excludedLicense = 0;

  for await (const row of readFmaCatalog(FMA_SOURCE_DIRECTORY)) {
    const parsed = CatalogTrackSchema.safeParse(row);
    if (!parsed.success) {
      invalid += 1;
      continue;
    }

    const track = parsed.data;
    if (!isPermissivelyLicensed(track.license)) {
      excludedLicense += 1;
      continue;
    }
    if (
      sourceIds.has(track.sourceId) ||
      identities.has(catalogIdentity(track))
    ) {
      continue;
    }

    sourceIds.add(track.sourceId);
    identities.add(catalogIdentity(track));
    const genre = track.genre ?? "Unclassified";
    const bucket = genres.get(genre) ?? [];
    bucket.push(track);
    genres.set(genre, bucket);
  }

  const records: CatalogTrack[] = [];
  const orderedGenres = [...genres.entries()].sort(([left], [right]) =>
    left.localeCompare(right),
  );
  for (
    let round = 0;
    records.length < SAMPLE_SIZE &&
    orderedGenres.some(([, bucket]) => bucket[round] !== undefined);
    round += 1
  ) {
    for (const [, bucket] of orderedGenres) {
      const track = bucket[round];
      if (track) {
        records.push(track);
        if (records.length === SAMPLE_SIZE) {
          break;
        }
      }
    }
  }

  if (records.length < SAMPLE_SIZE) {
    throw new Error(
      `Only found ${records.length} eligible unique tracks; ${SAMPLE_SIZE} are required.`,
    );
  }

  await mkdir(join(process.cwd(), "data", "sample"), { recursive: true });
  await writeFile(
    OUTPUT_PATH,
    `${JSON.stringify(
      {
        label: "VibeSync local development sample",
        source: "Free Music Archive",
        metadataLicense: "CC BY 4.0",
        attribution: ATTRIBUTION,
        sourceUrl: SOURCE_URL,
        citation: CITATION,
        records,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  console.log(
    `Built ${records.length} metadata-only tracks from ${genres.size} genres; excluded ${excludedLicense} records by recording license and skipped ${invalid} invalid source rows.`,
  );
  console.log(`Sample written to ${OUTPUT_PATH}`);
}

main().catch((error: unknown) => {
  console.error("FMA sample generation failed:", error);
  process.exitCode = 1;
});
