export type TrackEmbeddingSource = {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string | null;
  releaseYear: number | null;
  duration: number | null;
  tags: string[];
  moodTags: string[];
  energyLevel: number | null;
  valence: number | null;
  danceability: number | null;
  acousticness: number | null;
  instrumentalness: number | null;
  tempo: number | null;
  popularity: number | null;
  embeddingModel: string | null;
  embeddingInputHash: string | null;
};

export type TrackEmbeddingUpdate = {
  id: string;
  vector: readonly number[];
  model: string;
  inputHash: string;
};

export type QueryEmbedding = {
  vector: number[];
  model: string;
  dimensions: number;
  semantic: boolean;
};
