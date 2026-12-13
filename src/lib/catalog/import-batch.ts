import { CatalogTrackSchema, type CatalogTrack } from "@/lib/catalog/schema";

export type CatalogImportRow = {
  rowNumber: number;
  value: unknown;
};

export type CatalogBatchResult = {
  inserted: number;
  duplicates: number;
  invalid: number;
  invalidRows: Array<{ rowNumber: number; message: string }>;
};

export async function importCatalogBatch(
  rows: readonly CatalogImportRow[],
  insertMany: (records: CatalogTrack[]) => Promise<number>,
): Promise<CatalogBatchResult> {
  const records: CatalogTrack[] = [];
  const invalidRows: CatalogBatchResult["invalidRows"] = [];

  for (const row of rows) {
    const parsed = CatalogTrackSchema.safeParse(row.value);
    if (parsed.success) {
      records.push(parsed.data);
    } else {
      invalidRows.push({
        rowNumber: row.rowNumber,
        message: parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; "),
      });
    }
  }

  const inserted = records.length > 0 ? await insertMany(records) : 0;
  if (!Number.isSafeInteger(inserted) || inserted < 0 || inserted > records.length) {
    throw new RangeError("Catalog insert returned an invalid inserted-row count.");
  }

  return {
    inserted,
    duplicates: records.length - inserted,
    invalid: invalidRows.length,
    invalidRows,
  };
}
