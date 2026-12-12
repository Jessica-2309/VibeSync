import { CatalogTrackSchema } from "@/lib/catalog/schema";
import {
  readCatalogSource,
  type DatasetMode,
} from "@/lib/catalog/dataset";

async function main() {
  const mode: DatasetMode = process.argv.includes("--sample") ? "sample" : "fma";
  let valid = 0;
  let invalid = 0;
  const maxIssuesToPrint = 20;

  for await (const row of readCatalogSource(mode)) {
    const parsed = CatalogTrackSchema.safeParse(row.value);
    if (parsed.success) {
      valid += 1;
      continue;
    }

    invalid += 1;
    if (invalid <= maxIssuesToPrint) {
      console.error(
        `Row ${row.rowNumber}: ${parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ")}`,
      );
    }
  }

  console.log(`Dataset: ${mode}`);
  console.log(`Valid records: ${valid}`);
  console.log(`Invalid records: ${invalid}`);
  if (invalid > 0) {
    console.error(
      `Showing at most ${maxIssuesToPrint} invalid-record details.`,
    );
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error("Catalog validation failed:", error);
  process.exitCode = 1;
});
