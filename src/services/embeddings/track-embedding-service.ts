import { createHash } from "node:crypto";
import { EmbeddingService } from "@/services/embeddings/embedding-service";
import type {
  TrackEmbeddingSource,
  TrackEmbeddingUpdate,
} from "@/types/embedding";

export function createTrackEmbeddingDocument(
  track: Pick<
    TrackEmbeddingSource,
    | "title"
    | "artist"
    | "album"
    | "genre"
    | "releaseYear"
    | "duration"
    | "tags"
    | "moodTags"
    | "energyLevel"
    | "valence"
    | "danceability"
    | "acousticness"
    | "instrumentalness"
    | "tempo"
    | "popularity"
  >,
): string {
  const lines = [`Track: ${track.title.trim()}`, `Artist: ${track.artist.trim()}`];
  if (track.album.trim()) lines.push(`Album: ${track.album.trim()}`);
  if (track.genre?.trim()) lines.push(`Genre: ${track.genre.trim()}`);
  if (track.releaseYear !== null) {
    lines.push(`Release year: ${track.releaseYear}`);
  }
  if (track.duration !== null) {
    lines.push(`Duration: ${track.duration} seconds`);
  }
  if (track.moodTags.length > 0) {
    lines.push(`Mood tags: ${track.moodTags.join(", ")}`);
  }
  if (track.tags.length > 0) {
    lines.push(`Catalog tags: ${track.tags.join(", ")}`);
  }
  if (track.energyLevel !== null) {
    lines.push(`Measured energy (0-1): ${track.energyLevel}`);
  }
  if (track.valence !== null) {
    lines.push(`Measured valence (0-1): ${track.valence}`);
  }
  if (track.danceability !== null) {
    lines.push(`Measured danceability (0-1): ${track.danceability}`);
  }
  if (track.acousticness !== null) {
    lines.push(`Measured acousticness (0-1): ${track.acousticness}`);
  }
  if (track.instrumentalness !== null) {
    lines.push(`Measured instrumentalness (0-1): ${track.instrumentalness}`);
  }
  if (track.tempo !== null) {
    lines.push(`Measured tempo: ${track.tempo} BPM`);
  }
  if (track.popularity !== null) {
    lines.push(`Catalog popularity score: ${track.popularity}`);
  }

  return lines.join("\n");
}

export class TrackEmbeddingService {
  constructor(private readonly embeddings: EmbeddingService) {}

  getInputHash(track: TrackEmbeddingSource): string {
    const document = createTrackEmbeddingDocument(track);
    return createHash("sha256")
      .update(this.embeddings.model)
      .update("\0")
      .update(document)
      .digest("hex");
  }

  needsEmbedding(track: TrackEmbeddingSource): boolean {
    return (
      track.embeddingModel !== this.embeddings.model ||
      track.embeddingInputHash !== this.getInputHash(track)
    );
  }

  async embedTracks(
    tracks: readonly TrackEmbeddingSource[],
  ): Promise<TrackEmbeddingUpdate[]> {
    if (tracks.length === 0) {
      return [];
    }

    const documents = tracks.map((track) => ({
      id: track.id,
      inputHash: this.getInputHash(track),
      document: createTrackEmbeddingDocument(track),
    }));
    const vectors = await this.embeddings.embedTexts(
      documents.map(({ document }) => document),
    );

    return documents.map(({ id, inputHash }, index) => ({
      id,
      vector: vectors[index],
      model: this.embeddings.model,
      inputHash,
    }));
  }
}
