import type { MoodInterpretation } from "@/lib/mood/schema";
import type { RankedTrack, RankingMetadata } from "@/types/recommendation";
import type { SimilarTrack } from "@/types/track";
import type { MoodJourneyResult } from "@/services/recommendation/mood-journey-service";

type ApiSuccess<T, M = unknown> = {
  data: T;
  requestId: string;
  meta?: M;
};

type ApiFailure = {
  error?: { code?: string; message?: string };
};

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

async function request<T, M = unknown>(
  path: string,
  init?: RequestInit,
): Promise<ApiSuccess<T, M>> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        ...(init?.body ? { "content-type": "application/json" } : {}),
        ...init?.headers,
      },
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError(
      "VibeSync could not reach the server. Check your connection and try again.",
      0,
      "NETWORK_ERROR",
    );
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const failure = body as ApiFailure | null;
    throw new ApiClientError(
      failure?.error?.message ?? `Request failed (${response.status}).`,
      response.status,
      failure?.error?.code ?? "REQUEST_FAILED",
    );
  }
  if (
    typeof body !== "object" ||
    body === null ||
    !("data" in body) ||
    !("requestId" in body)
  ) {
    throw new ApiClientError(
      "The server returned an unexpected response. Please try again.",
      response.status,
      "INVALID_RESPONSE",
    );
  }
  return body as ApiSuccess<T, M>;
}

export type RecommendationResult = {
  originalQuery: string;
  interpretedMood: MoodInterpretation;
  playlistTitle: string;
  tracks: RankedTrack[];
  rankingMetadata: RankingMetadata;
};

export type ApiTrack = SimilarTrack & {
  releaseYear: number | null;
  source: string;
  sourceId: string;
  license: string | null;
  licenseUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApiPlaylistTrack = {
  id: string;
  playlistId: string;
  trackId: string;
  position: number;
  matchScore: number | null;
  explanation: string | null;
  track: ApiTrack;
};

export type ApiPlaylist = {
  id: string;
  title: string;
  description: string | null;
  originalMoodQuery: string;
  interpretedMood: string | null;
  createdAt: string;
  updatedAt: string;
  tracks: ApiPlaylistTrack[];
};

export type PlaylistSummary = Omit<ApiPlaylist, "tracks"> & {
  _count: { tracks: number };
};

export type Pagination = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export function getRecommendations(
  query: string,
  limit = 20,
): Promise<ApiSuccess<RecommendationResult>> {
  return request("/api/recommendations", {
    method: "POST",
    body: JSON.stringify({ query, limit }),
  });
}

export function getMoodJourney(
  query: string,
  limit = 20,
): Promise<ApiSuccess<MoodJourneyResult>> {
  return request("/api/recommendations/journey", {
    method: "POST",
    body: JSON.stringify({ query, limit }),
  });
}

export function getPlaylist(id: string): Promise<ApiSuccess<ApiPlaylist>> {
  return request(`/api/playlists/${encodeURIComponent(id)}`);
}

export function getPlaylists(
  page = 1,
  pageSize = 20,
): Promise<ApiSuccess<PlaylistSummary[], { pagination: Pagination }>> {
  return request<PlaylistSummary[], { pagination: Pagination }>(
    `/api/playlists?page=${page}&pageSize=${pageSize}`,
  );
}

export function savePlaylist(input: {
  title: string;
  description?: string | null;
  originalMoodQuery: string;
  interpretedMood: string;
  tracks: Array<{
    trackId: string;
    position: number;
    matchScore: number;
    explanation: string;
  }>;
}): Promise<ApiSuccess<ApiPlaylist>> {
  return request("/api/playlists", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updatePlaylist(
  id: string,
  input: {
    title?: string;
    description?: string | null;
    tracks?: Array<{ trackId: string; position: number }>;
  },
): Promise<ApiSuccess<ApiPlaylist>> {
  return request(`/api/playlists/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deletePlaylist(
  id: string,
): Promise<ApiSuccess<{ id: string; deleted: boolean }>> {
  return request(`/api/playlists/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
