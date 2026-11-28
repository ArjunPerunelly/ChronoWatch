import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Calendar, Clock, Film, Search, Sparkles, Tv, X } from 'lucide-react';
import { formatDuration } from '../lib/format';
import type { EnrichedEntry, EnrichedFranchise } from '../lib/types';

interface FranchiseBrowserProps {
  franchises: EnrichedFranchise[];
}

interface ProgressSummary {
  watchedCount: number;
  totalCount: number;
}

interface TitleMatch {
  franchiseSlug: string;
  franchiseName: string;
  entry: EnrichedEntry;
}

const GENRE_ORDER = [
  'Superhero',
  'Sci-Fi & Fantasy',
  'Action & Adventure',
  'Horror & Thriller',
  'Animation & Family',
  'Drama & Classics',
];

export default function FranchiseBrowser({ franchises }: FranchiseBrowserProps) {
  const [query, setQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<string>('all');
  const [progressBySlug, setProgressBySlug] = useState<Record<string, ProgressSummary>>({});
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const summaries: Record<string, ProgressSummary> = {};
    for (const franchise of franchises) {
      try {
        const raw = window.localStorage.getItem(`chronowatch:progress:${franchise.slug}`);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const validKeys = new Set(franchise.entries.map((e) => e.entryKey));
          const watchedCount = parsed.filter(
            (item): item is string => typeof item === 'string' && validKeys.has(item),
          ).length;
          if (watchedCount > 0) {
            summaries[franchise.slug] = {
              watchedCount,
              totalCount: franchise.entries.length,
            };
          }
        }
      } catch {
        // Ignore storage parse/access errors
      }
    }
    setProgressBySlug(summaries);
  }, [franchises]);

  // Focus search on "/" key outside inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const normalizedQuery = query.trim().toLowerCase();

  const genreTabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of franchises) {
      if (f.genre) {
        counts.set(f.genre, (counts.get(f.genre) ?? 0) + 1);
      }
    }
    const ordered: Array<{ name: string; count: number }> = [];
    for (const g of GENRE_ORDER) {
      const count = counts.get(g);
      if (count) ordered.push({ name: g, count });
    }
    for (const [g, count] of counts.entries()) {
      if (!GENRE_ORDER.includes(g)) ordered.push({ name: g, count });
    }
    return ordered;
  }, [franchises]);

  const matchingTitles = useMemo<TitleMatch[]>(() => {
    if (!normalizedQuery) return [];
    const matches: TitleMatch[] = [];

    for (const franchise of franchises) {
      if (selectedGenre !== 'all' && franchise.genre !== selectedGenre) continue;
      for (const entry of franchise.entries) {
        if (
          entry.displayTitle.toLowerCase().includes(normalizedQuery) ||
          entry.title.toLowerCase().includes(normalizedQuery) ||
          entry.timelineLabel.toLowerCase().includes(normalizedQuery) ||
          (entry.category && entry.category.toLowerCase().includes(normalizedQuery))
        ) {
          matches.push({
            franchiseSlug: franchise.slug,
            franchiseName: franchise.name,
            entry,
          });
        }
      }
    }

    const priorityRank: Record<string, number> = {
      essential: 0,
      recommended: 1,
      optional: 2,
    };
    matches.sort((a, b) => {
      const rankDiff =
        (priorityRank[a.entry.priority] ?? 1) - (priorityRank[b.entry.priority] ?? 1);
      if (rankDiff !== 0) return rankDiff;
      return a.entry.chronologicalOrder - b.entry.chronologicalOrder;
    });

    return matches;
  }, [franchises, normalizedQuery, selectedGenre]);

  const filteredFranchises = useMemo(() => {
    return franchises.filter((franchise) => {
      if (selectedGenre !== 'all' && franchise.genre !== selectedGenre) return false;
      if (!normalizedQuery) return true;
      if (franchise.name.toLowerCase().includes(normalizedQuery)) return true;
      if (franchise.description.toLowerCase().includes(normalizedQuery)) return true;
      if (franchise.genre && franchise.genre.toLowerCase().includes(normalizedQuery)) return true;
      return franchise.entries.some(
        (entry) =>
          entry.displayTitle.toLowerCase().includes(normalizedQuery) ||
          entry.title.toLowerCase().includes(normalizedQuery),
      );
    });
  }, [franchises, normalizedQuery, selectedGenre]);

  const hasMatches = matchingTitles.length > 0 || filteredFranchises.length > 0;

  return (
    <section aria-label="Franchise directory" className="space-y-6">
      {/* Search & Stats Row */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-lg">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8b96ab]"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, series, or franchises..."
            aria-label="Search movies, series, or franchises"
            className="min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#111520] py-2.5 pr-12 pl-10 text-sm text-[#f3f5f8] placeholder-[#8b96ab] transition-colors duration-150 focus:border-amber-400/60 focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 flex min-h-[28px] min-w-[28px] -translate-y-1/2 items-center justify-center rounded-md text-[#8b96ab] transition-colors duration-150 hover:bg-white/[0.08] hover:text-[#f3f5f8]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-[#8b96ab] sm:inline-block"
            >
              /
            </kbd>
          )}
        </div>

        <div
          aria-live="polite"
          className="flex flex-wrap items-center gap-2.5 text-xs text-[#b0bacd]"
        >
          <span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111520] px-3 py-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span className="tabular-nums font-medium text-[#f3f5f8]">
              {filteredFranchises.length}
            </span>
            <span>{filteredFranchises.length === 1 ? 'franchise' : 'franchises'}</span>
          </span>
        </div>
      </div>

      {/* Genre Navigation */}
      {genreTabs.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter franchises by genre"
        >
          <button
            type="button"
            onClick={() => setSelectedGenre('all')}
            aria-pressed={selectedGenre === 'all'}
            className={`min-h-[32px] rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
              selectedGenre === 'all'
                ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                : 'border-white/[0.08] bg-[#111520] text-[#b0bacd] hover:border-white/[0.18] hover:text-[#f3f5f8]'
            }`}
          >
            All ({franchises.length})
          </button>
          {genreTabs.map((genre) => (
            <button
              key={genre.name}
              type="button"
              onClick={() => setSelectedGenre(genre.name)}
              aria-pressed={selectedGenre === genre.name}
              className={`min-h-[32px] rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
                selectedGenre === genre.name
                  ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                  : 'border-white/[0.08] bg-[#111520] text-[#b0bacd] hover:border-white/[0.18] hover:text-[#f3f5f8]'
              }`}
            >
              {genre.name} ({genre.count})
            </button>
          ))}
        </div>
      )}

      {/* Matching Movies & Series (shown when searching) */}
      {normalizedQuery && matchingTitles.length > 0 && (
        <div className="space-y-3" aria-label="Matching movies and series">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#f3f5f8]">
              Matching Movies &amp; Series{' '}
              <span className="font-mono-data text-sm font-normal text-[#b0bacd]">
                ({matchingTitles.length})
              </span>
            </h2>
            <span className="text-xs text-[#8b96ab]">Click any title to view its watch order</span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {matchingTitles.map(({ franchiseSlug, franchiseName, entry }) => {
              const initialPriority =
                entry.priority === 'essential'
                  ? 'essential'
                  : entry.priority === 'recommended'
                    ? 'recommended'
                    : 'all';
              const targetHref = `/${franchiseSlug}?order=chronological&priority=${initialPriority}&scope=path&highlight=${encodeURIComponent(entry.entryKey)}`;
              return (
                <a
                  key={`${franchiseSlug}:${entry.entryKey}`}
                  href={targetHref}
                  className="group flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#111520] p-3.5 transition-colors duration-150 hover:border-amber-400/45 hover:bg-[#151a28]"
                >
                  <div className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-lg border border-white/[0.08] bg-[#0b0e17]">
                    {entry.posterUrl ? (
                      <img
                        src={entry.posterUrl}
                        alt={`${entry.title} poster`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-1 text-center">
                        {entry.mediaType === 'movie' ? (
                          <Film className="h-4 w-4 text-[#8b96ab]" aria-hidden="true" />
                        ) : (
                          <Tv className="h-4 w-4 text-[#8b96ab]" aria-hidden="true" />
                        )}
                        {entry.releaseYear && (
                          <span className="font-mono-data text-[10px] text-[#8b96ab]">
                            {entry.releaseYear}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 font-medium text-[#b0bacd]">
                        {franchiseName}
                      </span>
                      {entry.category && (
                        <span className="rounded-full border border-indigo-400/30 bg-indigo-500/10 px-2 py-0.5 font-medium text-indigo-200">
                          {entry.category}
                        </span>
                      )}
                      <span
                        className={`rounded-full border px-2 py-0.5 font-medium capitalize ${
                          entry.priority === 'essential'
                            ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                            : entry.priority === 'recommended'
                              ? 'border-sky-400/25 bg-sky-500/10 text-sky-200'
                              : 'border-white/[0.1] bg-white/[0.04] text-[#b0bacd]'
                        }`}
                      >
                        {entry.priority}
                      </span>
                      <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-medium text-amber-200">
                        {entry.timelineLabel}
                      </span>
                    </div>

                    <h3 className="truncate font-display text-base font-bold text-[#f3f5f8] transition-colors duration-150 group-hover:text-amber-300">
                      {entry.displayTitle}
                    </h3>

                    <div className="font-mono-data flex flex-wrap items-center gap-3 text-xs text-[#b0bacd]">
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Chrono #{entry.chronologicalOrder}
                      </span>
                      <span className="inline-flex items-center gap-1 text-sky-300">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        Rel #{entry.releaseOrder}
                      </span>
                      {entry.runtimeMinutes > 0 && (
                        <span>{formatDuration(entry.runtimeMinutes)}</span>
                      )}
                    </div>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition-transform duration-150 group-hover:translate-x-0.5">
                    <span className="hidden sm:inline">View order</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      )}

      {!hasMatches ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#111520] px-6 py-12 text-center">
          <p className="font-display text-base font-semibold text-[#f3f5f8]">
            No titles or franchises match &ldquo;{query}&rdquo;
          </p>
          <p className="mt-1.5 text-sm text-[#b0bacd]">
            Try clearing your search or switching back to All genres.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedGenre('all');
            }}
            className="mt-4 inline-flex min-h-[36px] items-center rounded-lg border border-white/[0.12] bg-white/[0.05] px-4 py-2 text-xs font-medium text-[#f3f5f8] transition-colors duration-150 hover:bg-white/[0.1]"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {normalizedQuery && (
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#f3f5f8]">
              Franchises
            </h2>
          )}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {filteredFranchises.map((franchise) => {
              const progress = progressBySlug[franchise.slug];
              const progressPct = progress
                ? Math.round((progress.watchedCount / progress.totalCount) * 100)
                : 0;
              const franchisePoster = franchise.franchisePosterUrl ?? franchise.posterUrls[0] ?? null;

              return (
                <a
                  key={franchise.slug}
                  href={`/${franchise.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111520] transition-colors duration-200 hover:border-amber-400/40 hover:bg-[#151a28]"
                >
                  {/* Official Franchise Poster over Atmospheric Backdrop */}
                  <div className="relative h-56 w-full overflow-hidden border-b border-white/[0.06] bg-[#0a0d14]">
                    {franchise.backdropUrl ? (
                      <img
                        src={franchise.backdropUrl}
                        alt=""
                        loading="lazy"
                        aria-hidden="true"
                        className="absolute inset-0 h-full w-full scale-105 object-cover opacity-35 blur-[2px] transition-transform duration-300 group-hover:scale-110"
                      />
                    ) : (
                      <img
                        src={franchise.coverImage}
                        alt=""
                        loading="lazy"
                        aria-hidden="true"
                        className="absolute inset-0 h-full w-full object-cover opacity-50"
                      />
                    )}
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111520] via-[#111520]/55 to-[#090b10]/35"
                      aria-hidden="true"
                    />

                    {franchisePoster && (
                      <div className="relative z-10 flex h-full items-center justify-center px-6 pt-3 pb-11">
                        <div className="aspect-[2/3] h-full overflow-hidden rounded-xl border border-white/[0.16] bg-[#0b0e17] shadow-2xl shadow-black/70 ring-1 ring-white/[0.06] transition-transform duration-200 group-hover:-translate-y-0.5">
                          <img
                            src={franchisePoster}
                            alt={`${franchise.name} poster`}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </div>
                    )}

                    <div className="absolute right-3 bottom-2.5 left-3 z-20 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#090b10]/90 px-2.5 py-1 text-[11px] font-medium text-[#f3f5f8] backdrop-blur-sm">
                        <Clock className="h-3 w-3 text-amber-400" aria-hidden="true" />
                        <span className="tabular-nums">
                          {formatDuration(franchise.stats.totalMinutes)}
                        </span>
                      </span>
                      <span className="inline-flex items-center rounded-full border border-white/[0.12] bg-[#090b10]/90 px-2.5 py-1 text-[11px] font-medium text-[#b0bacd] backdrop-blur-sm">
                        <span className="tabular-nums text-[#f3f5f8]">
                          {franchise.stats.totalTitles}
                        </span>
                        &nbsp;{franchise.stats.totalTitles === 1 ? 'title' : 'titles'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-display text-lg font-bold tracking-tight text-[#f3f5f8] transition-colors duration-150 group-hover:text-amber-300">
                          {franchise.name}
                        </h2>
                        {franchise.genre && (
                          <span className="mt-0.5 shrink-0 rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#b0bacd]">
                            {franchise.genre}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#b0bacd]">
                        {franchise.description}
                      </p>
                    </div>

                    <div className="mt-4 space-y-3 border-t border-white/[0.06] pt-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#b0bacd]">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Film className="h-3.5 w-3.5 text-[#8b96ab]" aria-hidden="true" />
                            <span className="tabular-nums font-medium text-[#f3f5f8]">
                              {franchise.stats.movieCount}
                            </span>
                            <span>{franchise.stats.movieCount === 1 ? 'movie' : 'movies'}</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Tv className="h-3.5 w-3.5 text-[#8b96ab]" aria-hidden="true" />
                            <span className="tabular-nums font-medium text-[#f3f5f8]">
                              {franchise.stats.seriesCount}
                            </span>
                            <span>series</span>
                          </span>
                        </div>

                        <span className="inline-flex items-center gap-1 font-medium text-amber-300 transition-transform duration-150 group-hover:translate-x-0.5">
                          <span>Explore</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </div>

                      {progress && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-[#b0bacd]">
                            <span>Your progress</span>
                            <span className="tabular-nums font-medium text-amber-300">
                              {progress.watchedCount}/{progress.totalCount} ({progressPct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                            <div
                              className="h-full rounded-full bg-amber-400 transition-all duration-300"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
