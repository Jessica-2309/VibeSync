import { z } from "zod";

const nullableFeature = z.number().min(0).max(1).nullable().default(null);

export const CatalogTrackSchema = z.object({
  source: z.string().trim().min(1).max(50),
  sourceId: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().min(1).max(150),
  album: z.string().trim().max(250).default(""),
  genre: z.string().trim().max(255).nullable().default(null),
  releaseYear: z.number().int().min(1000).max(9999).nullable().default(null),
  duration: z.number().int().positive().nullable().default(null),
  moodTags: z.array(z.string().trim().min(1).max(100)).default([]),
  energyLevel: nullableFeature,
  valence: nullableFeature,
  danceability: nullableFeature,
  acousticness: nullableFeature,
  instrumentalness: nullableFeature,
  tempo: z.number().positive().nullable().default(null),
  popularity: z.number().int().min(0).max(100).nullable().default(null),
  externalUrl: z.string().url().nullable().default(null),
  artworkUrl: z.string().url().nullable().default(null),
  previewUrl: z.string().url().nullable().default(null),
  license: z.string().trim().max(255).nullable().default(null),
  licenseUrl: z.string().url().nullable().default(null),
});

export const FmaSampleManifestSchema = z.object({
  label: z.literal("VibeSync local development sample"),
  source: z.literal("Free Music Archive"),
  metadataLicense: z.literal("CC BY 4.0"),
  records: z.array(z.unknown()).min(1),
});

export type CatalogTrack = z.infer<typeof CatalogTrackSchema>;
export type FmaSampleManifest = z.infer<typeof FmaSampleManifestSchema>;
