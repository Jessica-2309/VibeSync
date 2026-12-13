import assert from "node:assert/strict";
import test from "node:test";
import { importCatalogBatch } from "@/lib/catalog/import-batch";
import { parseFmaTags } from "@/lib/catalog/fma";
import type { CatalogTrack } from "@/lib/catalog/schema";
import { randomUUID } from "node:crypto";

function track(
  sourceId: string,
  title: string,
  album = "",
): CatalogTrack {
  return {
    source: "fma",
    sourceId,
    title,
    artist: "Example Artist",
    album,
    genre: "Jazz",
    releaseYear: null,
    duration: 180,
    tags: [],
    moodTags: [],
    energyLevel: null,
    valence: null,
    danceability: null,
    acousticness: null,
    instrumentalness: null,
    tempo: null,
    popularity: null,
    externalUrl: null,
    artworkUrl: null,
    previewUrl: null,
    license: "Attribution",
    licenseUrl: null,
  };
}

function memoryInsertMany() {
  const sourceIds = new Set<string>();
  const identities = new Set<string>();

  return async (records: CatalogTrack[]): Promise<number> => {
    let inserted = 0;
    for (const record of records) {
      const sourceKey = `${record.source}:${record.sourceId}`;
      const identityKey = JSON.stringify([
        record.title,
        record.artist,
        record.album,
      ]);
      if (sourceIds.has(sourceKey) || identities.has(identityKey)) {
        continue;
      }
      sourceIds.add(sourceKey);
      identities.add(identityKey);
      inserted += 1;
    }
    return inserted;
  };
}

test("FMA tag arrays are parsed without assigning them to mood tags", async () => {
  assert.deepEqual(parseFmaTags("['ambient', 'piano', 'ambient']"), [
    "ambient",
    "piano",
  ]);
  assert.deepEqual(parseFmaTags('["folk", "acoustic"]'), ["folk", "acoustic"]);
  assert.deepEqual(parseFmaTags("[]"), []);
});

test("invalid catalog records are reported and not sent to persistence", async () => {
  let writeCalls = 0;
  const result = await importCatalogBatch(
    [{ rowNumber: 7, value: { source: "fma", sourceId: "7", artist: "No title" } }],
    async () => {
      writeCalls += 1;
      return 0;
    },
  );

  assert.equal(result.invalid, 1);
  assert.equal(result.invalidRows[0]?.rowNumber, 7);
  assert.match(result.invalidRows[0]?.message ?? "", /title/);
  assert.equal(writeCalls, 0);
});

test("duplicate source IDs and catalog identities are skipped on repeat imports", async () => {
  const insertMany = memoryInsertMany();
  const rows = [
    { rowNumber: 1, value: track("source-1", "First") },
    { rowNumber: 2, value: track("source-1", "Different title") },
    { rowNumber: 3, value: track("source-3", "First") },
    { rowNumber: 4, value: track("source-4", "Second") },
    { rowNumber: 5, value: { source: "fma", sourceId: "broken" } },
  ];

  const firstRun = await importCatalogBatch(rows, insertMany);
  assert.deepEqual(
    {
      inserted: firstRun.inserted,
      duplicates: firstRun.duplicates,
      invalid: firstRun.invalid,
    },
    { inserted: 2, duplicates: 2, invalid: 1 },
  );

  const repeatedRun = await importCatalogBatch(rows, insertMany);
  assert.deepEqual(
    {
      inserted: repeatedRun.inserted,
      duplicates: repeatedRun.duplicates,
      invalid: repeatedRun.invalid,
    },
    { inserted: 0, duplicates: 4, invalid: 1 },
  );
});

test(
  "database import persists one track and skips the same source identity on rerun",
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    const { getDatabaseClient } = await import("@/lib/db/client");
    const database = getDatabaseClient();
    const sourceId = `test-${randomUUID()}`;
    const identityDuplicateSourceId = `${sourceId}-identity`;
    const title = `Catalog import test ${sourceId}`;
    const rows = [
      { rowNumber: 1, value: track(sourceId, title) },
      { rowNumber: 2, value: track(sourceId, `Different title ${sourceId}`) },
      {
        rowNumber: 3,
        value: track(identityDuplicateSourceId, title),
      },
    ];

    try {
      const insert = async (records: CatalogTrack[]) =>
        (
          await database.track.createMany({
            data: records,
            skipDuplicates: true,
          })
        ).count;
      const firstRun = await importCatalogBatch(rows, insert);
      const rerun = await importCatalogBatch(rows, insert);
      const persisted = await database.track.count({
        where: {
          source: "fma",
          sourceId: { in: [sourceId, identityDuplicateSourceId] },
        },
      });

      assert.equal(firstRun.inserted, 1);
      assert.equal(firstRun.duplicates, 2);
      assert.equal(rerun.inserted, 0);
      assert.equal(rerun.duplicates, 3);
      assert.equal(persisted, 1);
    } finally {
      await database.track.deleteMany({
        where: {
          source: "fma",
          sourceId: { in: [sourceId, identityDuplicateSourceId] },
        },
      });
      await database.$disconnect();
    }
  },
);
