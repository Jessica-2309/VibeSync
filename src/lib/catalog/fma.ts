import { createReadStream } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse";

type CsvRecord = Record<string, string>;

async function* readHierarchicalCsv(
  filePath: string,
  headerRowCount: number,
): AsyncGenerator<CsvRecord> {
  const parser = createReadStream(filePath).pipe(
    parse({ bom: true, skip_empty_lines: true }),
  );
  const headerRows: string[][] = [];
  let headers: string[] | undefined;

  for await (const row of parser) {
    if (!headers) {
      headerRows.push(row);
      if (headerRows.length < headerRowCount) {
        continue;
      }

      const width = Math.max(...headerRows.map((header) => header.length));
      headers = Array.from({ length: width }, (_, index) => {
        const parts = headerRows
          .map((header) => header[index]?.trim() ?? "")
          .filter(Boolean);
        return parts.join("_") || `column_${index}`;
      });
      continue;
    }

    if (row.length !== headers.length) {
      throw new Error(
        `Unexpected column count in ${filePath}: expected ${headers.length}, received ${row.length}.`,
      );
    }

    yield Object.fromEntries(headers.map((header, index) => [header, row[index]]));
  }

  if (!headers) {
    throw new Error(
      `${filePath} did not contain the expected ${headerRowCount} header rows.`,
    );
  }
}

function parseNumber(value: string | undefined): number | null {
  if (!value?.trim()) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseReleaseYear(value: string | undefined): number | null {
  const year = value?.trim().match(/^(\d{4})/)?.[1];
  if (!year) {
    return null;
  }

  const parsed = Number(year);
  return parsed >= 1000 ? parsed : null;
}

function parseDuration(value: string | undefined): number | null {
  const parsed = parseNumber(value);
  return parsed !== null && Number.isInteger(parsed) && parsed > 0
    ? parsed
    : null;
}

function cleanText(value: string | undefined): string | null {
  return value?.trim() || null;
}

export function parseFmaTags(value: string | undefined): string[] {
  const raw = value?.trim();
  if (!raw || raw === "[]") {
    return [];
  }

  let values: unknown;
  try {
    values = JSON.parse(raw) as unknown;
  } catch {
    if (!raw.startsWith("[") || !raw.endsWith("]")) {
      return [];
    }

    const quotedValues = raw.match(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g);
    if (!quotedValues) {
      return [];
    }
    values = quotedValues.map((tag) => {
      const quote = tag[0];
      return tag
        .slice(1, -1)
        .replace(/\\(['"\\])/g, "$1")
        .replace(new RegExp(`\\\\${quote}`, "g"), quote);
    });
  }

  if (!Array.isArray(values)) {
    return [];
  }

  return [
    ...new Set(
      values
        .filter((tag): tag is string => typeof tag === "string")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0 && tag.length <= 100),
    ),
  ].slice(0, 100);
}

export async function* readFmaCatalog(
  directory: string,
): AsyncGenerator<unknown> {
  const featuresByTrackId = new Map<string, CsvRecord>();
  const featuresPath = join(directory, "echonest.csv");

  for await (const feature of readHierarchicalCsv(featuresPath, 4)) {
    const trackId = feature.track_id;
    if (trackId) {
      featuresByTrackId.set(trackId, feature);
    }
  }

  const tracksPath = join(directory, "tracks.csv");
  for await (const track of readHierarchicalCsv(tracksPath, 3)) {
    const feature = featuresByTrackId.get(track.track_id ?? "");
    yield {
      source: "fma",
      sourceId: track.track_id ?? "",
      title: track.track_title ?? "",
      artist: track.artist_name ?? "",
      album: track.album_title ?? "",
      genre: cleanText(track.track_genre_top),
      releaseYear: parseReleaseYear(track.album_date_released),
      duration: parseDuration(track.track_duration),
      tags: parseFmaTags(track.track_tags),
      moodTags: [],
      energyLevel: parseNumber(feature?.echonest_audio_features_energy),
      valence: parseNumber(feature?.echonest_audio_features_valence),
      danceability: parseNumber(feature?.echonest_audio_features_danceability),
      acousticness: parseNumber(feature?.echonest_audio_features_acousticness),
      instrumentalness: parseNumber(
        feature?.echonest_audio_features_instrumentalness,
      ),
      tempo: parseNumber(feature?.echonest_audio_features_tempo),
      popularity: null,
      externalUrl: null,
      artworkUrl: null,
      previewUrl: null,
      license: cleanText(track.track_license),
      licenseUrl: null,
    };
  }
}
