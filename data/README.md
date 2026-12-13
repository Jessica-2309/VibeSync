# Music catalog data

## Selected source: Free Music Archive

The local catalog uses the Free Music Archive (FMA) metadata archive. It is a
downloadable snapshot, so the development importer needs no third-party API
key and can run offline after acquisition. We use metadata only; the acquisition
script extracts `tracks.csv`, `echonest.csv`, and `genres.csv` and does not
download or extract audio.

The FMA archive documents 106,574 tracks and includes track IDs, titles,
artists, albums, top-level and detailed genres, free-form tags, release
information, duration, and per-track license labels. `echonest.csv` provides historical
acousticness, danceability, energy, instrumentalness, tempo, and valence for a
subset of 13,129 tracks. Those measured fields remain null when absent. We do
not infer mood tags or popularity from unrelated fields.

FMA metadata is distributed under CC BY 4.0. Attribute the dataset to Michaël
Defferrard, Kirell Benzi, Pierre Vandergheynst, and Xavier Bresson, “FMA: A
Dataset for Music Analysis,” ISMIR 2017, and link to the
[FMA dataset repository](https://github.com/mdeff/fma). Each recording has its
own license label in the metadata; that license controls use of the recording
and is not replaced by the metadata license. The database retains that label.
This project does not download, host, or grant rights to any audio.

The source is a historical snapshot, not a live catalog. Some rows have
incomplete metadata; the bulk CSV has no track-page, artwork, or preview URLs
and no controlled mood taxonomy. The importer therefore leaves those URL and
mood fields empty. The Echo Nest measurements cover only a subset and reflect
the provider's historical analysis, not new measurements by VibeSync.

On the checksum-verified snapshot used during implementation, validation found
one row without a title and the duplicate audit found 1,461 repeated
`(title, artist, album)` identities (no repeated FMA IDs). The invalid row is
reported and skipped rather than assigned invented metadata; the database
identity constraint skips repeated catalog identities. Thus the full-source
validation and duplicate-audit commands correctly return a failure status for
this snapshot even though the importer can safely process its valid records.

## Source comparison

| Source | Useful metadata | Constraints for this phase |
| --- | --- | --- |
| **FMA (selected)** | Offline bulk metadata, track/artist/album, genres, release information, duration, per-track license labels, and historical audio features for a subset. | Snapshot is historical and incomplete; no artwork/preview URLs in the selected CSVs; per-recording licenses vary. |
| [MusicBrainz](https://musicbrainz.org/doc/About/Data_License) | Rich artist, release, recording, and genre/tag relationships. Core data is CC0; supplementary data is CC BY-NC-SA 3.0. | No audio previews or acoustic measurements in the metadata dump; data components have different licenses and the live API is rate-limited. |
| [Jamendo API](https://developer.jamendo.com/v3.0) | Online catalog API exposes tracks, artists, albums, and artwork, and can provide playable content subject to its terms. | Requires an API client and network access; usage limits and asset/content rights must be reviewed. It cannot provide this project's API-free local catalog. |

## Acquire the source data

Python 3 is required. From the repository root:

```sh
npm run catalog:acquire:fma
```

The script downloads only the official `fma_metadata.zip` archive, supports
resuming a partial download, verifies its published SHA-1 checksum, and extracts
only the three metadata CSV files. The archive and extracted data are ignored by
Git under `data/downloads/` and `data/source/`.

## Local sample

[`sample/fma-sample.json`](./sample/fma-sample.json) is a 200-record metadata
subset from the CC BY 4.0 FMA archive. It spans 16 top-level genres and includes
both records with historical audio features and records where those features
are absent. Per-track recording license labels are preserved; no audio is
included. It is source-derived—not generated song data. FMA's free-form tags
are stored separately in `tags`; `moodTags` are empty because the source does
not provide a controlled mood taxonomy.

The sample generator includes only records labeled with attribution,
attribution-share-alike, CC0, or public-domain permissions. It excludes
noncommercial, no-derivatives, and unclear recording labels. This is
conservative development curation, not legal advice or a grant of rights.
The FMA repository asks users to cite Defferrard et al. and identifies the
metadata as CC BY 4.0. The sample manifest includes attribution and source
links; individual recording labels remain separate and continue to govern
any use of the recordings.

## Validate, check, and import

After installing dependencies, no FMA download is needed for sample commands:

```sh
npm run catalog:validate:sample
npm run catalog:duplicates:sample
```

To validate and check the full FMA source after acquisition:

```sh
npm run catalog:validate
npm run catalog:duplicates
```

After acquiring the source, regenerate the curated 200-record sample with:

```sh
npm run catalog:sample:build
```

The generator deterministically balances selected records across available
top-level genres.

Start PostgreSQL and apply the existing Prisma migrations before importing:

```sh
npm run db:up
npm run db:migrate
npm run catalog:import:sample
npm run catalog:stats
```

Use `npm run catalog:import` for the full FMA archive. Imports are batched in
groups of 500, use database uniqueness constraints with `skipDuplicates`, and
write an atomic checkpoint after each batch to the ignored `data/state/`
directory. A checkpoint is tied to the SHA-256 fingerprint of its input; a
changed dataset stops rather than silently resuming at the wrong row. Rerunning
the same command resumes from the last committed batch. To intentionally start
from the beginning, pass `--reset`, for example:

```sh
npm run catalog:import:sample -- --reset
```

Database uniqueness covers the exact normalized `(title, artist, album)`
identity and `(source, sourceId)`. `catalog:duplicates` checks both identities
within the source dataset before import. Import validation reports malformed
rows and continues through the input so the valid rows are not lost; it exits
with a failure status when any invalid records were found.

The statistics command reports actual database counts and available feature
coverage. It requires a reachable PostgreSQL instance; counts are not inferred
from the sample file.
