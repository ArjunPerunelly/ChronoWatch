import { computeFranchiseStats, extractYear, getEntryKey, parseEpisodeRange } from './format';
import type {
  EnrichedEntry,
  EnrichedFranchise,
  FranchiseEntryInput,
  FranchiseInput,
  TmdbStatus,
} from './types';

const TMDB_API_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';
const ANIMATION_GENRE_ID = 16;

interface TmdbGenre {
  id: number;
  name: string;
}

interface TmdbMovieResponse {
  id: number;
  title?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string | null;
  runtime?: number | null;
  genres?: TmdbGenre[];
}

interface TmdbEpisode {
  episode_number: number;
  runtime?: number | null;
  air_date?: string | null;
}

interface TmdbTvSeasonResponse {
  id: number;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  air_date?: string | null;
  episodes?: TmdbEpisode[];
}

interface TmdbTvResponse {
  id: number;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  first_air_date?: string | null;
  episode_run_time?: number[];
  number_of_episodes?: number | null;
  last_episode_to_air?: { runtime?: number | null } | null;
  genres?: TmdbGenre[];
}

type FetchResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; message: string };

const responseCache = new Map<string, Promise<FetchResult<unknown>>>();
const MAX_CONCURRENT_REQUESTS = 10;
let activeRequests = 0;
const requestQueue: Array<() => void> = [];

async function withConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  if (activeRequests >= MAX_CONCURRENT_REQUESTS) {
    await new Promise<void>((resolve) => {
      requestQueue.push(resolve);
    });
  }
  activeRequests++;
  try {
    return await fn();
  } finally {
    activeRequests--;
    const next = requestQueue.shift();
    if (next) next();
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Reads TMDB_API_KEY from Astro/Vite env or Node process.env, ignoring empty or placeholder values.
 */
export function getTmdbApiKey(): string | null {
  const nodeEnv = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  const raw =
    (typeof import.meta !== 'undefined' && import.meta.env?.TMDB_API_KEY) ||
    nodeEnv?.TMDB_API_KEY;

  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'your_tmdb_api_key_here') return null;
  return trimmed;
}

export function isTmdbConfigured(): boolean {
  return getTmdbApiKey() !== null;
}

export function getTmdbImageUrl(
  path: string | null | undefined,
  size: 'w342' | 'w500' | 'w780' | 'w1280' = 'w342',
): string | null {
  if (!path) return null;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

function isBearerToken(apiKey: string): boolean {
  return apiKey.includes('.') && apiKey.length > 40;
}

async function fetchTmdbJson<T>(endpoint: string, apiKey: string): Promise<FetchResult<T>> {
  const cacheKey = `${endpoint}::${apiKey.slice(0, 8)}`;
  const existing = responseCache.get(cacheKey);
  if (existing) {
    return existing as Promise<FetchResult<T>>;
  }

  const promise = (async (): Promise<FetchResult<T>> => {
    const url = new URL(`${TMDB_API_BASE}${endpoint}`);
    url.searchParams.set('language', 'en-US');

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (isBearerToken(apiKey)) {
      headers.Authorization = `Bearer ${apiKey}`;
    } else {
      url.searchParams.set('api_key', apiKey);
    }

    return withConcurrencyLimit(async () => {
      const maxAttempts = 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const res = await fetch(url.toString(), { headers });
          if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
            if (attempt < maxAttempts) {
              await sleep(250 * attempt);
              continue;
            }
          }
          if (!res.ok) {
            if (res.status === 401) {
              return {
                ok: false,
                status: 401,
                message:
                  'TMDB rejected TMDB_API_KEY (HTTP 401). Verify your v3 API key or v4 Read Access Token in .env.',
              };
            }
            return {
              ok: false,
              status: res.status,
              message: `TMDB returned HTTP ${res.status} for ${endpoint}.`,
            };
          }
          const data = (await res.json()) as T;
          return { ok: true, data };
        } catch (err) {
          if (attempt < maxAttempts) {
            await sleep(250 * attempt);
            continue;
          }
          const message = err instanceof Error ? err.message : 'Unknown network error';
          return {
            ok: false,
            status: 0,
            message: `Unable to reach TMDB API (${message}). Using local fallback metadata.`,
          };
        }
      }

      return {
        ok: false,
        status: 0,
        message: 'Unable to reach TMDB API after retries. Using local fallback metadata.',
      };
    });
  })();

  responseCache.set(cacheKey, promise as Promise<FetchResult<unknown>>);
  const outcome = await promise;
  if (!outcome.ok && outcome.status === 0) {
    responseCache.delete(cacheKey);
  }
  return outcome;
}

function buildDisplayTitle(
  baseTitle: string,
  season?: number,
  episodeRange?: string,
): string {
  const parts: string[] = [baseTitle];
  if (season !== undefined) {
    parts.push(`Season ${season}`);
  }
  if (episodeRange) {
    parts.push(`Ep. ${episodeRange}`);
  }
  return parts.length > 1 ? `${parts[0]} (${parts.slice(1).join(' · ')})` : parts[0];
}

function createFallbackEntry(entry: FranchiseEntryInput): EnrichedEntry {
  const baseTitle =
    entry.fallbackTitle ??
    `${entry.mediaType === 'movie' ? 'Movie' : 'Series'} #${entry.tmdbId}`;
  const releaseYear = entry.fallbackYear ?? null;
  const parsedEpisodes = parseEpisodeRange(entry.episodeRange);

  return {
    entryKey: getEntryKey(entry),
    tmdbId: entry.tmdbId,
    mediaType: entry.mediaType,
    releaseOrder: entry.releaseOrder,
    chronologicalOrder: entry.chronologicalOrder,
    season: entry.season,
    episodeRange: entry.episodeRange,
    episodeCount: parsedEpisodes.length > 0 ? parsedEpisodes.length : undefined,
    isCanon: entry.isCanon,
    priority: entry.priority ?? 'recommended',
    category: entry.category,
    essentialPrerequisites: entry.essentialPrerequisites,
    isShort: entry.isShort ?? false,
    isAnimated: entry.isAnimated ?? false,
    timelineLabel: entry.timelineLabel,
    notes: entry.notes,
    title: baseTitle,
    displayTitle: buildDisplayTitle(baseTitle, entry.season, entry.episodeRange),
    overview:
      'Synopsis unavailable without API credentials.',
    posterUrl: null,
    backdropUrl: null,
    releaseDate: releaseYear,
    releaseYear,
    runtimeMinutes: entry.fallbackRuntimeMinutes ?? 0,
    tmdbUrl: `https://www.themoviedb.org/${entry.mediaType}/${entry.tmdbId}`,
    metadataSource: 'fallback',
  };
}

interface EnrichEntryResult {
  enriched: EnrichedEntry;
  rawPosterPath: string | null;
  errorMessage: string | null;
}

async function enrichEntry(
  entry: FranchiseEntryInput,
  apiKey: string | null,
): Promise<EnrichEntryResult> {
  if (!apiKey) {
    return {
      enriched: createFallbackEntry(entry),
      rawPosterPath: null,
      errorMessage: null,
    };
  }

  if (entry.mediaType === 'movie') {
    const result = await fetchTmdbJson<TmdbMovieResponse>(`/movie/${entry.tmdbId}`, apiKey);
    if (!result.ok) {
      return {
        enriched: createFallbackEntry(entry),
        rawPosterPath: null,
        errorMessage: result.message,
      };
    }

    const movie = result.data;
    const baseTitle = movie.title || entry.fallbackTitle || `Movie #${entry.tmdbId}`;
    const runtimeMinutes =
      typeof movie.runtime === 'number' && movie.runtime > 0
        ? movie.runtime
        : (entry.fallbackRuntimeMinutes ?? 0);
    const hasAnimationGenre =
      movie.genres?.some((g) => g.id === ANIMATION_GENRE_ID) ?? false;

    return {
      enriched: {
        entryKey: getEntryKey(entry),
        tmdbId: entry.tmdbId,
        mediaType: 'movie',
        releaseOrder: entry.releaseOrder,
        chronologicalOrder: entry.chronologicalOrder,
        isCanon: entry.isCanon,
        priority: entry.priority ?? 'recommended',
        category: entry.category,
        essentialPrerequisites: entry.essentialPrerequisites,
        isShort: entry.isShort ?? (runtimeMinutes > 0 && runtimeMinutes <= 40),
        isAnimated: entry.isAnimated ?? hasAnimationGenre,
        timelineLabel: entry.timelineLabel,
        notes: entry.notes,
        title: baseTitle,
        displayTitle: baseTitle,
        overview: movie.overview || 'Synopsis unavailable.',
        posterUrl: getTmdbImageUrl(movie.poster_path, 'w342'),
        backdropUrl: getTmdbImageUrl(movie.backdrop_path, 'w780'),
        releaseDate: movie.release_date ?? entry.fallbackYear ?? null,
        releaseYear: extractYear(movie.release_date) ?? entry.fallbackYear ?? null,
        runtimeMinutes,
        tmdbUrl: `https://www.themoviedb.org/movie/${entry.tmdbId}`,
        metadataSource: 'tmdb',
      },
      rawPosterPath: movie.poster_path ?? null,
      errorMessage: null,
    };
  }

  // TV series enrichment (plus optional season/episodeRange calculation)
  const tvResult = await fetchTmdbJson<TmdbTvResponse>(`/tv/${entry.tmdbId}`, apiKey);
  if (!tvResult.ok) {
    return {
      enriched: createFallbackEntry(entry),
      rawPosterPath: null,
      errorMessage: tvResult.message,
    };
  }

  const show = tvResult.data;
  const baseTitle = show.name || entry.fallbackTitle || `Series #${entry.tmdbId}`;
  const hasAnimationGenre =
    show.genres?.some((g) => g.id === ANIMATION_GENRE_ID) ?? false;
  const defaultEpisodeRuntime =
    show.episode_run_time?.[0] ?? show.last_episode_to_air?.runtime ?? 42;

  let posterPath = show.poster_path;
  let releaseDate = show.first_air_date ?? entry.fallbackYear ?? null;
  let overview = show.overview || 'Synopsis unavailable.';
  let runtimeMinutes = entry.fallbackRuntimeMinutes ?? 0;
  let episodeCount: number | undefined;

  if (entry.season !== undefined) {
    const seasonResult = await fetchTmdbJson<TmdbTvSeasonResponse>(
      `/tv/${entry.tmdbId}/season/${entry.season}`,
      apiKey,
    );

    if (seasonResult.ok) {
      const season = seasonResult.data;
      if (season.poster_path) posterPath = season.poster_path;
      if (season.overview) overview = season.overview;
      if (season.air_date) releaseDate = season.air_date;

      const episodes = season.episodes ?? [];
      const wantedEpisodes = parseEpisodeRange(entry.episodeRange);
      const selectedEpisodes =
        wantedEpisodes.length > 0
          ? episodes.filter((ep) => wantedEpisodes.includes(ep.episode_number))
          : episodes;

      if (selectedEpisodes.length > 0) {
        episodeCount = selectedEpisodes.length;
        if (selectedEpisodes[0]?.air_date) {
          releaseDate = selectedEpisodes[0].air_date;
        }
        const computedMinutes = selectedEpisodes.reduce((sum, ep) => {
          const epRuntime =
            typeof ep.runtime === 'number' && ep.runtime > 0
              ? ep.runtime
              : defaultEpisodeRuntime;
          return sum + epRuntime;
        }, 0);
        if (computedMinutes > 0) {
          runtimeMinutes = computedMinutes;
        }
      }
    }
  } else if (typeof show.number_of_episodes === 'number' && show.number_of_episodes > 0) {
    episodeCount = show.number_of_episodes;
    const estimated = show.number_of_episodes * defaultEpisodeRuntime;
    if (estimated > 0) {
      runtimeMinutes = estimated;
    }
  }

  return {
    enriched: {
      entryKey: getEntryKey(entry),
      tmdbId: entry.tmdbId,
      mediaType: 'tv',
      releaseOrder: entry.releaseOrder,
      chronologicalOrder: entry.chronologicalOrder,
      season: entry.season,
      episodeRange: entry.episodeRange,
      episodeCount,
      isCanon: entry.isCanon,
      priority: entry.priority ?? 'recommended',
      category: entry.category,
      essentialPrerequisites: entry.essentialPrerequisites,
      isShort: entry.isShort ?? false,
      isAnimated: entry.isAnimated ?? hasAnimationGenre,
      timelineLabel: entry.timelineLabel,
      notes: entry.notes,
      title: baseTitle,
      displayTitle: buildDisplayTitle(baseTitle, entry.season, entry.episodeRange),
      overview,
      posterUrl: getTmdbImageUrl(posterPath, 'w342'),
      backdropUrl: getTmdbImageUrl(show.backdrop_path, 'w780'),
      releaseDate,
      releaseYear: extractYear(releaseDate) ?? entry.fallbackYear ?? null,
      runtimeMinutes,
      tmdbUrl: `https://www.themoviedb.org/tv/${entry.tmdbId}`,
      metadataSource: 'tmdb',
    },
    rawPosterPath: posterPath ?? null,
    errorMessage: null,
  };
}

/**
 * Enriches a franchise definition with live TMDB metadata (cached per build/request)
 * and falls back gracefully when TMDB_API_KEY is missing or unreachable.
 */
export async function enrichFranchise(
  franchise: FranchiseInput,
): Promise<EnrichedFranchise> {
  const apiKey = getTmdbApiKey();
  const results = await Promise.all(
    franchise.entries.map((entry) => enrichEntry(entry, apiKey)),
  );

  const entries = results.map((r) => r.enriched);
  const firstError = results.find((r) => r.errorMessage !== null)?.errorMessage ?? null;
  const liveMetadataCount = entries.filter((e) => e.metadataSource === 'tmdb').length;
  const fallbackMetadataCount = entries.length - liveMetadataCount;

  const tmdbStatus: TmdbStatus = {
    configured: apiKey !== null,
    liveMetadataCount,
    fallbackMetadataCount,
    errorMessage: firstError,
  };

  const prioritizedEntries = [...entries].sort((a, b) => {
    const rank = { essential: 0, recommended: 1, optional: 2 };
    const diff = rank[a.priority] - rank[b.priority];
    return diff !== 0 ? diff : a.releaseOrder - b.releaseOrder;
  });

  const posterUrls: string[] = [];
  const seenPosters = new Set<string>();
  for (const item of prioritizedEntries) {
    if (item.posterUrl && !seenPosters.has(item.posterUrl)) {
      seenPosters.add(item.posterUrl);
      posterUrls.push(item.posterUrl);
      if (posterUrls.length === 4) break;
    }
  }

  const backdropUrlFromEntries =
    prioritizedEntries.find((item) => item.backdropUrl !== null)?.backdropUrl ?? null;

  let franchisePosterUrl: string | null = null;
  let flagshipBackdropUrl: string | null = null;

  if (apiKey) {
    if (franchise.posterMovieId !== undefined) {
      const existing = results.find(
        (r) => r.enriched.mediaType === 'movie' && r.enriched.tmdbId === franchise.posterMovieId,
      );
      if (existing?.rawPosterPath) {
        franchisePosterUrl = getTmdbImageUrl(existing.rawPosterPath, 'w500');
        flagshipBackdropUrl = existing.enriched.backdropUrl;
      } else {
        const movieRes = await fetchTmdbJson<TmdbMovieResponse>(
          `/movie/${franchise.posterMovieId}`,
          apiKey,
        );
        if (movieRes.ok && movieRes.data.poster_path) {
          franchisePosterUrl = getTmdbImageUrl(movieRes.data.poster_path, 'w500');
          flagshipBackdropUrl = getTmdbImageUrl(movieRes.data.backdrop_path, 'w780');
        }
      }
    }

    if (!franchisePosterUrl) {
      const rank = { essential: 0, recommended: 1, optional: 2 };
      const flagshipResult = [...results]
        .filter((r) => Boolean(r.rawPosterPath))
        .sort((a, b) => {
          const canonDiff = (a.enriched.isCanon ? 0 : 1) - (b.enriched.isCanon ? 0 : 1);
          if (canonDiff !== 0) return canonDiff;
          const pDiff = rank[a.enriched.priority] - rank[b.enriched.priority];
          return pDiff !== 0 ? pDiff : a.enriched.releaseOrder - b.enriched.releaseOrder;
        })[0];

      if (flagshipResult?.rawPosterPath) {
        franchisePosterUrl = getTmdbImageUrl(flagshipResult.rawPosterPath, 'w500');
        flagshipBackdropUrl = flagshipResult.enriched.backdropUrl;
      }
    }
  }

  const finalFranchisePosterUrl = franchisePosterUrl ?? posterUrls[0] ?? null;
  const backdropUrl = flagshipBackdropUrl ?? backdropUrlFromEntries;

  return {
    slug: franchise.slug,
    name: franchise.name,
    description: franchise.description,
    coverImage: franchise.coverImage,
    genre: franchise.genre,
    franchisePosterUrl: finalFranchisePosterUrl,
    posterUrls,
    backdropUrl,
    entries,
    stats: computeFranchiseStats(entries),
    tmdbStatus,
  };
}
