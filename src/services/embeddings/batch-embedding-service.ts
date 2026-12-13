import { embeddingConfig } from "@/config/embedding";
import {
  findTrackEmbeddingBatch,
  storeTrackEmbeddings,
} from "@/repositories/embedding-repository";
import { summarizeError } from "@/lib/error-summary";
import { EmbeddingService } from "@/services/embeddings/embedding-service";
import { TrackEmbeddingService } from "@/services/embeddings/track-embedding-service";

export type BatchEmbeddingResult = {
  scanned: number;
  generated: number;
  cached: number;
  ineligible: number;
};

export class BatchEmbeddingService {
  private readonly trackEmbeddings: TrackEmbeddingService;

  constructor(private readonly embeddings: EmbeddingService) {
    this.trackEmbeddings = new TrackEmbeddingService(embeddings);
  }

  async generateAll(pageSize = embeddingConfig.batchSize): Promise<BatchEmbeddingResult> {
    if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 256) {
      throw new RangeError("Embedding batch size must be an integer from 1 to 256.");
    }

    let cursor: string | undefined;
    const result: BatchEmbeddingResult = {
      scanned: 0,
      generated: 0,
      cached: 0,
      ineligible: 0,
    };

    for (;;) {
      const tracks = await findTrackEmbeddingBatch(cursor, pageSize);
      if (tracks.length === 0) {
        break;
      }

      const eligible = tracks.filter(
        (track) => track.title.trim() && track.artist.trim(),
      );
      const pending = eligible.filter((track) =>
        this.trackEmbeddings.needsEmbedding(track),
      );
      result.ineligible += tracks.length - eligible.length;
      result.cached += eligible.length - pending.length;

      if (pending.length > 0) {
        try {
          const updates = await this.trackEmbeddings.embedTracks(pending);
          const stored = await storeTrackEmbeddings(updates);
          if (stored !== updates.length) {
            throw new Error(
              `Stored ${stored} embeddings, but generated ${updates.length}.`,
            );
          }
          result.generated += stored;
        } catch (error) {
          console.error(
            `[embeddings] Batch after track ${cursor ?? "(start)"} failed (${summarizeError(error)}). Rerun the command to resume; committed vectors will be reused.`,
          );
          throw error;
        }
      }

      result.scanned += tracks.length;
      cursor = tracks[tracks.length - 1].id;
      console.info(
        `[embeddings] Scanned ${result.scanned}; generated ${result.generated}; cached ${result.cached}; ineligible ${result.ineligible}.`,
      );
    }

    console.info(
      `[embeddings] Complete. Scanned ${result.scanned}; generated ${result.generated}; cached ${result.cached}; ineligible ${result.ineligible}; model ${this.embeddings.model}; semantic ${this.embeddings.isSemantic}.`,
    );
    return result;
  }
}
