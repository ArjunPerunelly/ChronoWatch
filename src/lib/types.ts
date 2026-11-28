export type MediaType = 'movie' | 'tv';
export type WatchPriority = 'essential' | 'recommended' | 'optional';

export interface FranchiseEntryInput {
  tmdbId: number;
  mediaType: MediaType;
  releaseOrder: number;
  chronologicalOrder: number;
  season?: number;
  episodeRange?: string;
  isCanon: boolean;
  priority?: WatchPriority;
  category?: string;
  essentialPrerequisites?: number[];
  timelineLabel: string;
  notes?: string;
  isShort?: boolean;
  isAnimated?: boolean;
  fallbackTitle?: string;
  fallbackYear?: string;
  fallbackRuntimeMinutes?: number;
}

export interface FranchiseInput {
  slug: string;
  name: string;
  description: string;
  coverImage: string;
  genre?: string;
  posterMovieId?: number;
  entries: FranchiseEntryInput[];
}

export type MetadataSource = 'tmdb' | 'fallback';

export interface EnrichedEntry {
  entryKey: string;
  tmdbId: number;
  mediaType: MediaType;
  releaseOrder: number;
  chronologicalOrder: number;
  season?: number;
  episodeRange?: string;
  episodeCount?: number;
  isCanon: boolean;
  priority: WatchPriority;
  category?: string;
  essentialPrerequisites?: number[];
  isShort: boolean;
  isAnimated: boolean;
  timelineLabel: string;
  notes?: string;
  title: string;
  displayTitle: string;
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseDate: string | null;
  releaseYear: string | null;
  runtimeMinutes: number;
  tmdbUrl: string;
  metadataSource: MetadataSource;
}

export interface TmdbStatus {
  configured: boolean;
  liveMetadataCount: number;
  fallbackMetadataCount: number;
  errorMessage: string | null;
}

export interface FranchiseStats {
  totalTitles: number;
  canonTitles: number;
  movieCount: number;
  seriesCount: number;
  shortCount: number;
  animatedCount: number;
  totalMinutes: number;
  canonMinutes: number;
}

export interface EnrichedFranchise {
  slug: string;
  name: string;
  description: string;
  coverImage: string;
  genre?: string;
  franchisePosterUrl: string | null;
  posterUrls: string[];
  backdropUrl: string | null;
  entries: EnrichedEntry[];
  stats: FranchiseStats;
  tmdbStatus: TmdbStatus;
}
