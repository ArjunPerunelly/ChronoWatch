import { useEffect, useMemo, useState } from 'react';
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

export default function FranchiseBrowser({ franchises }: FranchiseBrowserProps) {
  const [query, setQuery] = useState('');
  const [progressBySlug, setProgressBySlug] = useState<Record<string, ProgressSummary>>({});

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

  const normalizedQuery = query.trim().toLowerCase();

  const matchingTitles = useMemo<TitleMatch[]>(() => {
    if (!normalizedQuery) return [];
    const matches: TitleMatch[] = [];

    for (const franchise of franchises) {
      for (const entry of franchise.entries) {
        if (
          entry.displayTitle.toLowerCase().includes(normalizedQuery) ||
          entry.title.toLowerCase().includes(normalizedQuery) ||
          entry.timelineLabel.toLowerCase().includes(normalizedQuery)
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
  }, [franchises, normalizedQuery]);

  const filteredFranchises = useMemo(() => {
    if (!normalizedQuery) return franchises;

    return franchises.filter((franchise) => {
      if (franchise.name.toLowerCase().includes(normalizedQuery)) return true;
      if (franchise.description.toLowerCase().includes(normalizedQuery)) return true;
      return franchise.entries.some(
        (entry) =>
          entry.displayTitle.toLowerCase().includes(normalizedQuery) ||
          entry.title.toLowerCase().includes(normalizedQuery),
      );
    });
  }, [franchises, normalizedQuery]);

  const aggregateStats = useMemo(() => {
    const totalTitles = franchises.reduce((sum, f) => sum + f.stats.totalTitles, 0);
    const totalMinutes = franchises.reduce((sum, f) => sum + f.stats.totalMinutes, 0);
    return { totalTitles, totalMinutes };
  }, [franchises]);

  const hasMatches = matchingTitles.length > 0 || filteredFranchises.length > 0;

  return (
    <section aria-label="Franchise directory" className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#707b91]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, series, or franchises (e.g., Doomsday, Loki)..."
            aria-label="Search movies, series, or franchises"
            className="w-full rounded-xl border border-white/[0.1] bg-[#111520] py-2.5 pr-9 pl-10 text-sm text-[#f3f5f8] placeholder-[#707b91] transition-colors focus:border-amber-400/60 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[#707b91] transition-colors hover:bg-white/[0.06] hover:text-[#f3f5f8]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#a1abbe]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111520] px-3 py-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span className="tabular-nums font-medium text-[#f3f5f8]">
              {filteredFranchises.length}
            </span>
            <span>{filteredFranchises.length === 1 ? 'franchise' : 'franchises'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111520] px-3 py-1.5">
            <Clock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span className="tabular-nums font-medium text-[#f3f5f8]">
              {aggregateStats.totalTitles}
            </span>
            <span>entries · {formatDuration(aggregateStats.totalMinutes)} total</span>
          </span>
        </div>
      </div>

      {/* Matching Movies & Series (shown when searching) */}
      {normalizedQuery && matchingTitles.length > 0 && (
        <div className="space-y-3" aria-label="Matching movies and series">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#f3f5f8]">
              Matching Movies &amp; Series{' '}
              <span className="font-mono-data text-sm font-normal text-[#a1abbe]">
                ({matchingTitles.length})
              </span>
            </h2>
            <span className="text-xs text-[#707b91]">Click any title to jump to its watch order</span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-1 text-center">
                        {entry.mediaType === 'movie' ? (
                          <Film className="h-4 w-4 text-[#707b91]" aria-hidden="true" />
                        ) : (
                          <Tv className="h-4 w-4 text-[#707b91]" aria-hidden="true" />
                        )}
                        {entry.releaseYear && (
                          <span className="font-mono-data text-[10px] text-[#707b91]">
                            {entry.releaseYear}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 font-medium text-[#a1abbe]">
                        {franchiseName}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-medium capitalize ${
                          entry.priority === 'essential'
                            ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                            : entry.priority === 'recommended'
                              ? 'border-sky-400/25 bg-sky-500/10 text-sky-200'
                              : 'border-white/[0.1] bg-white/[0.04] text-[#a1abbe]'
                        }`}
                      >
                        {entry.priority}
                      </span>
                      <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-medium text-amber-200">
                        {entry.timelineLabel}
                      </span>
                    </div>

                    <h3 className="truncate font-display text-base font-bold text-[#f3f5f8] transition-colors group-hover:text-amber-300">
                      {entry.displayTitle}
                    </h3>

                    <div className="font-mono-data flex flex-wrap items-center gap-3 text-xs text-[#a1abbe]">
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

                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition-transform group-hover:translate-x-0.5">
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
          <p className="mt-1.5 text-sm text-[#a1abbe]">
            Try searching by franchise name or a movie or series title (such as Doomsday, Logan, or Rogue One).
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-4 inline-flex items-center rounded-lg border border-white/[0.12] bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-[#f3f5f8] transition-colors hover:bg-white/[0.1]"
          >
            Reset search
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {normalizedQuery && (
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#f3f5f8]">
              Franchises
            </h2>
          )}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredFranchises.map((franchise) => {
              const progress = progressBySlug[franchise.slug];
              const progressPct = progress
                ? Math.round((progress.watchedCount / progress.totalCount) * 100)
                : 0;

              return (
                <a
                  key={franchise.slug}
                  href={`/${franchise.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111520] transition-colors duration-200 hover:border-amber-400/40 hover:bg-[#151a28]"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-white/[0.06] bg-[#0b0e17]">
                    <img
                      src={franchise.coverImage}
                      alt={`${franchise.name} timeline artwork`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111520] via-[#111520]/25 to-transparent"
                      aria-hidden="true"
                    />
                    <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#090b10]/85 px-2.5 py-1 text-[11px] font-medium text-[#f3f5f8] backdrop-blur-sm">
                        <Clock className="h-3 w-3 text-amber-400" aria-hidden="true" />
                        <span className="tabular-nums">
                          {formatDuration(franchise.stats.totalMinutes)}
                        </span>
                      </span>
                      <span className="inline-flex items-center rounded-full border border-white/[0.12] bg-[#090b10]/85 px-2.5 py-1 text-[11px] font-medium text-[#a1abbe] backdrop-blur-sm">
                        <span className="tabular-nums text-[#f3f5f8]">
                          {franchise.stats.totalTitles}
                        </span>
                        &nbsp;titles
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h2 className="font-display text-xl font-bold tracking-tight text-[#f3f5f8] transition-colors group-hover:text-amber-300">
                        {franchise.name}
                      </h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#a1abbe]">
                        {franchise.description}
                      </p>
                    </div>

                    <div className="mt-5 space-y-3 border-t border-white/[0.06] pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#a1abbe]">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Film className="h-3.5 w-3.5 text-[#707b91]" aria-hidden="true" />
                            <span className="tabular-nums font-medium text-[#f3f5f8]">
                              {franchise.stats.movieCount}
                            </span>
                            <span>movies</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Tv className="h-3.5 w-3.5 text-[#707b91]" aria-hidden="true" />
                            <span className="tabular-nums font-medium text-[#f3f5f8]">
                              {franchise.stats.seriesCount}
                            </span>
                            <span>series</span>
                          </span>
                        </div>

                        <span className="inline-flex items-center gap-1 font-medium text-amber-300 transition-transform group-hover:translate-x-0.5">
                          <span>Explore</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </div>

                      {progress && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-[#a1abbe]">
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
