import "./load-local-env";
import { getDatabaseClient } from "@/lib/db/client";

async function main() {
  const db = getDatabaseClient();
  try {
    const [
      totalTracks,
      tracksWithTags,
      tracksWithEmbeddings,
      tracksWithFeatures,
      tracksWithArtwork,
      tracksWithPreview,
      sourceCounts,
      genreCounts,
      featureAverages,
    ] = await Promise.all([
      db.track.count(),
      db.track.count({ where: { tags: { isEmpty: false } } }),
      db.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(*) AS count
        FROM "Track"
        WHERE "embedding" IS NOT NULL
      `.then((rows) => (rows[0] ? Number(rows[0].count) : 0)),
      db.track.count({
        where: {
          OR: [
            { energyLevel: { not: null } },
            { valence: { not: null } },
            { danceability: { not: null } },
            { acousticness: { not: null } },
            { instrumentalness: { not: null } },
            { tempo: { not: null } },
          ],
        },
      }),
      db.track.count({ where: { artworkUrl: { not: null } } }),
      db.track.count({ where: { previewUrl: { not: null } } }),
      db.track.groupBy({
        by: ["source"],
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
      }),
      db.track.groupBy({
        by: ["genre"],
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
      }),
      db.track.aggregate({
        _avg: {
          duration: true,
          energyLevel: true,
          valence: true,
          tempo: true,
        },
      }),
    ]);

    console.log(`Total tracks: ${totalTracks}`);
    console.log(`Tracks with source tags: ${tracksWithTags}`);
    console.log(`Tracks with stored embeddings: ${tracksWithEmbeddings}`);
    console.log(`Tracks with measured audio features: ${tracksWithFeatures}`);
    console.log(`Tracks with artwork URLs: ${tracksWithArtwork}`);
    console.log(`Tracks with preview URLs: ${tracksWithPreview}`);
    console.log("Tracks by source:");
    for (const row of sourceCounts) {
      console.log(`  ${row.source ?? "unknown"}: ${row._count.id}`);
    }
    console.log("Tracks by genre:");
    for (const row of genreCounts) {
      console.log(`  ${row.genre ?? "unclassified"}: ${row._count.id}`);
    }
    console.log("Feature averages:", featureAverages._avg);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Catalog statistics failed:", error);
  process.exitCode = 1;
});
