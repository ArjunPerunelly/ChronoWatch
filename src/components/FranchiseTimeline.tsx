import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  Clock,
  Eye,
  EyeOff,
  Film,
  Flag,
  Info,
  Layers,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import { formatDuration } from '../lib/format';
import type { EnrichedFranchise, WatchPriority } from '../lib/types';

type OrderMode = 'chronological' | 'release';
type PriorityFilter = 'all' | 'essential' | 'recommended';
type TimelineScope = 'path' | 'franchise';

interface FranchiseTimelineProps {
  franchise: EnrichedFranchise;
}

const PRIORITY_BADGE_STYLES: Record<
  WatchPriority,
  { label: string; className: string }
> = {
  essential: {
    label: 'Essential',
    className: 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200',
  },
  recommended: {
    label: 'Recommended',
    className: 'border-sky-400/30 bg-sky-500/10 text-sky-200',
  },
  optional: {
    label: 'Optional',
    className: 'border-white/[0.14] bg-white/[0.05] text-[#b0bacd]',
  },
};

function readOrderFromUrl(): OrderMode {
  if (typeof window === 'undefined') return 'chronological';
  const params = new URLSearchParams(window.location.search);
  const order = params.get('order');
  return order === 'release' ? 'release' : 'chronological';
}

function readPriorityFromUrl(
  entries: EnrichedFranchise['entries'],
  highlightKey: string | null,
): PriorityFilter {
  if (typeof window === 'undefined') return 'essential';
  const params = new URLSearchParams(window.location.search);
  const priority = params.get('priority');
  if (priority === 'all' || priority === 'essential' || priority === 'recommended') {
    return priority;
  }
  if (highlightKey) {
    const highlighted = entries.find((e) => e.entryKey === highlightKey);
    if (highlighted?.priority === 'optional') return 'all';
    if (highlighted?.priority === 'recommended') return 'recommended';
  }
  return 'essential';
}

function readHighlightFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const highlight = params.get('highlight');
  if (highlight) return highlight;
  if (window.location.hash && window.location.hash.length > 1) {
    return decodeURIComponent(window.location.hash.slice(1));
  }
  return null;
}

function readScopeFromUrl(highlightKey: string | null): TimelineScope {
  if (typeof window === 'undefined' || !highlightKey) return 'franchise';
  const params = new URLSearchParams(window.location.search);
  return params.get('scope') === 'franchise' ? 'franchise' : 'path';
}

function readCategoryFromUrl(): string {
  if (typeof window === 'undefined') return 'all';
  const params = new URLSearchParams(window.location.search);
  return params.get('category') || 'all';
}

export default function FranchiseTimeline({ franchise }: FranchiseTimelineProps) {
  const [orderMode, setOrderMode] = useState<OrderMode>('chronological');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('essential');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [scope, setScope] = useState<TimelineScope>('franchise');
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const [titleQuery, setTitleQuery] = useState('');
  const [watchedKeys, setWatchedKeys] = useState<string[]>([]);
  const [hasHydratedStorage, setHasHydratedStorage] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const [showNonCanon, setShowNonCanon] = useState(true);
  const [showShorts, setShowShorts] = useState(true);
  const [showAnimated, setShowAnimated] = useState(true);
  const [spoilerFree, setSpoilerFree] = useState(false);

  const storageKey = `chronowatch:progress:${franchise.slug}`;
  const spoilerStorageKey = 'chronowatch:spoiler-free';

  // Sync initial URL query params and localStorage state on client mount
  useEffect(() => {
    const initialHighlight = readHighlightFromUrl();
    const initialCategory = readCategoryFromUrl();
    setOrderMode(readOrderFromUrl());
    setHighlightedKey(initialHighlight);
    setSelectedCategory(initialCategory);
    setPriorityFilter(
      initialCategory !== 'all'
        ? 'all'
        : readPriorityFromUrl(franchise.entries, initialHighlight),
    );
    setScope(readScopeFromUrl(initialHighlight));

    const handlePopState = () => {
      const nextHighlight = readHighlightFromUrl();
      const nextCategory = readCategoryFromUrl();
      setOrderMode(readOrderFromUrl());
      setHighlightedKey(nextHighlight);
      setSelectedCategory(nextCategory);
      setPriorityFilter(
        nextCategory !== 'all'
          ? 'all'
          : readPriorityFromUrl(franchise.entries, nextHighlight),
      );
      setScope(readScopeFromUrl(nextHighlight));
    };
    window.addEventListener('popstate', handlePopState);

    try {
      const savedProgress = window.localStorage.getItem(storageKey);
      if (savedProgress) {
        const parsed = JSON.parse(savedProgress);
        if (Array.isArray(parsed)) {
          setWatchedKeys(parsed.filter((v): v is string => typeof v === 'string'));
        }
      }
      const savedSpoiler = window.localStorage.getItem(spoilerStorageKey);
      if (savedSpoiler === 'true') {
        setSpoilerFree(true);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHasHydratedStorage(true);
    }

    return () => window.removeEventListener('popstate', handlePopState);
  }, [storageKey, franchise.entries]);

  // Show quick back-to-top button once scrolled down long lists
  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 520);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Persist watched keys to localStorage after hydration
  useEffect(() => {
    if (!hasHydratedStorage) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(watchedKeys));
    } catch {
      // Ignore storage quota/privacy errors
    }
  }, [watchedKeys, hasHydratedStorage, storageKey]);

  // Persist spoiler-free preference
  useEffect(() => {
    if (!hasHydratedStorage) return;
    try {
      window.localStorage.setItem(spoilerStorageKey, String(spoilerFree));
    } catch {
      // Ignore storage errors
    }
  }, [spoilerFree, hasHydratedStorage]);

  const handleOrderChange = useCallback((nextOrder: OrderMode) => {
    setOrderMode(nextOrder);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('order', nextOrder);
      window.history.pushState({ order: nextOrder }, '', url.toString());
    }
  }, []);

  const handleScopeChange = useCallback((nextScope: TimelineScope) => {
    setScope(nextScope);
    if (nextScope === 'path') {
      setPriorityFilter('essential');
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextScope === 'path') {
        url.searchParams.set('scope', 'path');
        url.searchParams.delete('priority');
      } else {
        url.searchParams.set('scope', 'franchise');
      }
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  const handlePriorityChange = useCallback(
    (nextPriority: PriorityFilter) => {
      setPriorityFilter(nextPriority);
      if (nextPriority !== 'essential' && scope === 'path') {
        setScope('franchise');
      }
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (nextPriority === 'essential') {
          url.searchParams.delete('priority');
        } else {
          url.searchParams.set('priority', nextPriority);
          if (scope === 'path') {
            url.searchParams.set('scope', 'franchise');
          }
        }
        window.history.replaceState(null, '', url.toString());
      }
    },
    [scope],
  );

  const handleCategoryChange = useCallback(
    (nextCategory: string) => {
      setSelectedCategory(nextCategory);
      if (nextCategory !== 'all') {
        setScope('franchise');
        setPriorityFilter('all');
      }
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (nextCategory === 'all') {
          url.searchParams.delete('category');
        } else {
          url.searchParams.set('category', nextCategory);
          url.searchParams.set('priority', 'all');
          if (scope === 'path') {
            url.searchParams.set('scope', 'franchise');
          }
        }
        window.history.replaceState(null, '', url.toString());
      }
    },
    [scope],
  );

  const scrollToHighlighted = useCallback(() => {
    if (!highlightedKey || typeof window === 'undefined') return;
    const el = document.getElementById(highlightedKey);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedKey]);

  const clearHighlight = useCallback(() => {
    setHighlightedKey(null);
    setScope('franchise');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('highlight');
      url.searchParams.delete('scope');
      url.hash = '';
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  const watchedSet = useMemo(() => new Set(watchedKeys), [watchedKeys]);

  const toggleWatched = useCallback((entryKey: string) => {
    setWatchedKeys((prev) =>
      prev.includes(entryKey) ? prev.filter((k) => k !== entryKey) : [...prev, entryKey],
    );
  }, []);

  const categoryCounts = useMemo(() => {
    let nonCanon = 0;
    let shorts = 0;
    let animated = 0;
    let essential = 0;
    let recommendedOrEssential = 0;

    for (const entry of franchise.entries) {
      if (!entry.isCanon) nonCanon++;
      if (entry.isShort) shorts++;
      if (entry.isAnimated) animated++;
      if (entry.priority === 'essential') {
        essential++;
        recommendedOrEssential++;
      } else if (entry.priority === 'recommended') {
        recommendedOrEssential++;
      }
    }
    return { nonCanon, shorts, animated, essential, recommendedOrEssential };
  }, [franchise.entries]);

  const highlightedTarget = useMemo(
    () =>
      highlightedKey
        ? franchise.entries.find((entry) => entry.entryKey === highlightedKey) ?? null
        : null,
    [highlightedKey, franchise.entries],
  );

  const pathEntryKeys = useMemo(() => {
    if (!highlightedTarget) return null;
    const keys = new Set<string>([highlightedTarget.entryKey]);

    if (
      highlightedTarget.essentialPrerequisites &&
      highlightedTarget.essentialPrerequisites.length > 0
    ) {
      const prereqIds = new Set(highlightedTarget.essentialPrerequisites);
      for (const entry of franchise.entries) {
        if (prereqIds.has(entry.tmdbId)) {
          keys.add(entry.entryKey);
        }
      }
    } else {
      for (const entry of franchise.entries) {
        if (
          entry.chronologicalOrder <= highlightedTarget.chronologicalOrder &&
          entry.priority === 'essential'
        ) {
          keys.add(entry.entryKey);
        }
      }
    }

    return keys;
  }, [highlightedTarget, franchise.entries]);

  const categoryTabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of franchise.entries) {
      if (entry.category) {
        counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [franchise.entries]);

  const normalizedTitleQuery = titleQuery.trim().toLowerCase();

  const filteredEntries = useMemo(() => {
    return franchise.entries.filter((entry) => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) return false;
      if (scope === 'path' && pathEntryKeys) {
        if (!pathEntryKeys.has(entry.entryKey)) return false;
      } else {
        if (priorityFilter === 'essential' && entry.priority !== 'essential') return false;
        if (priorityFilter === 'recommended' && entry.priority === 'optional') return false;
      }
      if (!showNonCanon && !entry.isCanon) return false;
      if (!showShorts && entry.isShort) return false;
      if (!showAnimated && entry.isAnimated) return false;
      if (
        normalizedTitleQuery &&
        !entry.displayTitle.toLowerCase().includes(normalizedTitleQuery) &&
        !entry.title.toLowerCase().includes(normalizedTitleQuery) &&
        !entry.timelineLabel.toLowerCase().includes(normalizedTitleQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [
    franchise.entries,
    selectedCategory,
    scope,
    pathEntryKeys,
    priorityFilter,
    showNonCanon,
    showShorts,
    showAnimated,
    normalizedTitleQuery,
  ]);

  const sortedEntries = useMemo(() => {
    return [...filteredEntries].sort((a, b) =>
      orderMode === 'chronological'
        ? a.chronologicalOrder - b.chronologicalOrder
        : a.releaseOrder - b.releaseOrder,
    );
  }, [filteredEntries, orderMode]);

  const firstUnwatchedKey = useMemo(() => {
    if (watchedKeys.length === 0) return sortedEntries[0]?.entryKey ?? null;
    return sortedEntries.find((entry) => !watchedSet.has(entry.entryKey))?.entryKey ?? null;
  }, [sortedEntries, watchedKeys.length, watchedSet]);

  const progressStats = useMemo(() => {
    const totalVisible = sortedEntries.length;
    let watchedVisible = 0;
    let totalVisibleMinutes = 0;
    let remainingMinutes = 0;

    for (const entry of sortedEntries) {
      totalVisibleMinutes += entry.runtimeMinutes;
      if (watchedSet.has(entry.entryKey)) {
        watchedVisible++;
      } else {
        remainingMinutes += entry.runtimeMinutes;
      }
    }

    const percent = totalVisible > 0 ? Math.round((watchedVisible / totalVisible) * 100) : 0;

    return {
      totalVisible,
      watchedVisible,
      totalVisibleMinutes,
      remainingMinutes,
      percent,
    };
  }, [sortedEntries, watchedSet]);

  const resetProgress = useCallback(() => {
    setWatchedKeys([]);
  }, []);

  const markVisibleWatched = useCallback(() => {
    setWatchedKeys((prev) => {
      const next = new Set(prev);
      for (const entry of sortedEntries) {
        next.add(entry.entryKey);
      }
      return Array.from(next);
    });
  }, [sortedEntries]);

  const resetFilters = useCallback(() => {
    setScope('franchise');
    setTitleQuery('');
    handleCategoryChange('all');
    handlePriorityChange('all');
    setShowNonCanon(true);
    setShowShorts(true);
    setShowAnimated(true);
  }, [handleCategoryChange, handlePriorityChange]);

  const hasActiveFilter =
    scope === 'path' ||
    selectedCategory !== 'all' ||
    priorityFilter !== 'all' ||
    normalizedTitleQuery.length > 0 ||
    !showNonCanon ||
    !showShorts ||
    !showAnimated;

  const highlightedEntry = useMemo(
    () =>
      highlightedKey
        ? sortedEntries.find((entry) => entry.entryKey === highlightedKey) ?? highlightedTarget
        : null,
    [highlightedKey, sortedEntries, highlightedTarget],
  );

  const highlightedStepNumber = useMemo(() => {
    if (!highlightedEntry) return 0;
    const idx = sortedEntries.findIndex((entry) => entry.entryKey === highlightedEntry.entryKey);
    return idx >= 0 ? idx + 1 : 0;
  }, [highlightedEntry, sortedEntries]);

  const pathCount = pathEntryKeys?.size ?? 0;

  return (
    <div className="space-y-6">
      {/* Selected Search Target Banner (keeps viewport at top of watch order) */}
      {highlightedEntry && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/[0.08] px-4 py-3.5 text-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-[#f3f5f8]">
            <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
              {highlightedEntry.mediaType === 'movie' ? 'Target Movie' : 'Target Series'}
            </span>
            <span className="font-display font-semibold">{highlightedEntry.displayTitle}</span>
            <span className="font-mono-data text-xs text-[#b0bacd]">
              {scope === 'path'
                ? `Showing ${sortedEntries.length} direct prerequisite & target titles`
                : highlightedStepNumber > 0
                  ? `Step #${highlightedStepNumber} in ${
                      orderMode === 'chronological' ? 'chronological' : 'release'
                    } order`
                  : 'Hidden by current filters'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Target watch scope"
              className="inline-flex items-center rounded-lg border border-white/[0.12] bg-[#090b10] p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => {
                  setPriorityFilter('essential');
                  handleScopeChange('path');
                }}
                aria-pressed={scope === 'path'}
                className={`min-h-[30px] rounded-md px-2.5 py-1 font-medium transition-colors duration-150 ${
                  scope === 'path'
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'text-[#b0bacd] hover:text-[#f3f5f8]'
                }`}
              >
                Direct Prep Path ({pathCount})
              </button>
              <button
                type="button"
                onClick={() => handleScopeChange('franchise')}
                aria-pressed={scope === 'franchise'}
                className={`min-h-[30px] rounded-md px-2.5 py-1 font-medium transition-colors duration-150 ${
                  scope === 'franchise'
                    ? 'bg-white/[0.12] text-[#f3f5f8]'
                    : 'text-[#b0bacd] hover:text-[#f3f5f8]'
                }`}
              >
                Full Franchise ({franchise.entries.length})
              </button>
            </div>

            {highlightedStepNumber > 0 && (
              <button
                type="button"
                onClick={scrollToHighlighted}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors duration-150 hover:bg-amber-500/25"
              >
                <span>Jump to #{highlightedStepNumber}</span>
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={clearHighlight}
              className="min-h-[32px] rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#b0bacd] transition-colors duration-150 hover:text-[#f3f5f8]"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Control Dock */}
      <section
        aria-label="Timeline controls and progress"
        className="rounded-2xl border border-white/[0.08] bg-[#111520] p-4 sm:p-5"
      >
        <div className="flex flex-col gap-4">
          {/* Row 1: Order Switcher + Progress Summary */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="group"
              aria-label="Watch order mode"
              className="relative inline-grid w-full grid-cols-2 rounded-xl border border-white/[0.08] bg-[#090b10] p-1 sm:w-auto"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg transition-transform duration-200 ease-out ${
                  orderMode === 'chronological'
                    ? 'translate-x-0 border border-amber-400/35 bg-amber-500/15'
                    : 'translate-x-full border border-sky-400/35 bg-sky-500/15'
                }`}
              />
              <button
                type="button"
                onClick={() => handleOrderChange('chronological')}
                aria-pressed={orderMode === 'chronological'}
                className={`relative z-10 inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-150 ${
                  orderMode === 'chronological'
                    ? 'text-amber-300'
                    : 'text-[#b0bacd] hover:text-[#f3f5f8]'
                }`}
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                <span>Chronological Order</span>
              </button>
              <button
                type="button"
                onClick={() => handleOrderChange('release')}
                aria-pressed={orderMode === 'release'}
                className={`relative z-10 inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-150 ${
                  orderMode === 'release'
                    ? 'text-sky-300'
                    : 'text-[#b0bacd] hover:text-[#f3f5f8]'
                }`}
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span>Release Order</span>
              </button>
            </div>

            {/* Progress Bar & Remaining Watch Time */}
            <div className="flex flex-1 flex-col gap-2 lg:max-w-md">
              <div
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span className="font-medium text-[#f3f5f8]">
                  <span className="tabular-nums text-amber-300">
                    {progressStats.watchedVisible}
                  </span>{' '}
                  of{' '}
                  <span className="tabular-nums">{progressStats.totalVisible}</span> watched (
                  <span className="tabular-nums">{progressStats.percent}%</span>)
                </span>
                <span className="tabular-nums text-[#b0bacd]">
                  {progressStats.remainingMinutes === 0 && progressStats.totalVisible > 0 ? (
                    <span className="font-medium text-emerald-300">Completed</span>
                  ) : (
                    <>
                      <span className="font-medium text-[#f3f5f8]">
                        {formatDuration(progressStats.remainingMinutes)}
                      </span>{' '}
                      remaining
                    </>
                  )}
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={progressStats.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Franchise watch progress"
                className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    progressStats.percent === 100 ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${progressStats.percent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Row 2: Priority Selector, Category Filters, Inline Search, Spoiler-Free */}
          <div className="flex flex-col gap-3 border-t border-white/[0.06] pt-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
              {/* Priority Selector */}
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Watch priority"
              >
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#8b96ab]">
                  <Flag className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  <span>Priority:</span>
                </span>

                <button
                  type="button"
                  onClick={() => handlePriorityChange('essential')}
                  aria-pressed={scope === 'path' || priorityFilter === 'essential'}
                  className={`min-h-[32px] rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                    scope === 'path' || priorityFilter === 'essential'
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/[0.08] bg-transparent text-[#b0bacd] hover:border-white/[0.16] hover:text-[#f3f5f8]'
                  }`}
                >
                  Essential Only (
                  {scope === 'path' && pathCount > 0 ? pathCount : categoryCounts.essential})
                </button>

                <button
                  type="button"
                  onClick={() => handlePriorityChange('recommended')}
                  aria-pressed={scope === 'franchise' && priorityFilter === 'recommended'}
                  className={`min-h-[32px] rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                    scope === 'franchise' && priorityFilter === 'recommended'
                      ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                      : 'border-white/[0.08] bg-transparent text-[#b0bacd] hover:border-white/[0.16] hover:text-[#f3f5f8]'
                  }`}
                >
                  Essential + Rec. ({categoryCounts.recommendedOrEssential})
                </button>

                <button
                  type="button"
                  onClick={() => handlePriorityChange('all')}
                  aria-pressed={scope === 'franchise' && priorityFilter === 'all'}
                  className={`min-h-[32px] rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                    scope === 'franchise' && priorityFilter === 'all'
                      ? 'border-white/[0.22] bg-white/[0.1] text-[#f3f5f8]'
                      : 'border-white/[0.08] bg-transparent text-[#b0bacd] hover:border-white/[0.16] hover:text-[#f3f5f8]'
                  }`}
                >
                  All ({franchise.entries.length})
                </button>
              </div>

              <span className="hidden h-4 w-px bg-white/[0.08] sm:inline-block" aria-hidden="true" />

              {/* Include Category Filters */}
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Entry filters">
                <span className="text-xs font-medium text-[#8b96ab]">Include:</span>

                <button
                  type="button"
                  onClick={() => setShowNonCanon((v) => !v)}
                  aria-pressed={showNonCanon}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                    showNonCanon
                      ? 'border-white/[0.16] bg-white/[0.08] text-[#f3f5f8]'
                      : 'border-white/[0.08] bg-transparent text-[#8b96ab] hover:text-[#b0bacd]'
                  }`}
                >
                  <span>Non-Canon</span>
                  <span className="tabular-nums text-[11px] opacity-80">
                    ({categoryCounts.nonCanon})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowShorts((v) => !v)}
                  aria-pressed={showShorts}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                    showShorts
                      ? 'border-white/[0.16] bg-white/[0.08] text-[#f3f5f8]'
                      : 'border-white/[0.08] bg-transparent text-[#8b96ab] hover:text-[#b0bacd]'
                  }`}
                >
                  <span>Shorts</span>
                  <span className="tabular-nums text-[11px] opacity-80">
                    ({categoryCounts.shorts})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAnimated((v) => !v)}
                  aria-pressed={showAnimated}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                    showAnimated
                      ? 'border-white/[0.16] bg-white/[0.08] text-[#f3f5f8]'
                      : 'border-white/[0.08] bg-transparent text-[#8b96ab] hover:text-[#b0bacd]'
                  }`}
                >
                  <span>Animated</span>
                  <span className="tabular-nums text-[11px] opacity-80">
                    ({categoryCounts.animated})
                  </span>
                </button>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="ml-1 min-h-[32px] px-1.5 text-xs font-medium text-amber-300 transition-colors duration-150 hover:text-amber-200"
                  >
                    Show all
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {franchise.entries.length > 8 && (
                <div className="relative w-full sm:w-52">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8b96ab]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={titleQuery}
                    onChange={(e) => setTitleQuery(e.target.value)}
                    placeholder="Filter titles..."
                    aria-label={`Filter titles in ${franchise.name}`}
                    className="min-h-[32px] w-full rounded-full border border-white/[0.1] bg-[#090b10] py-1 pr-7 pl-8 text-xs text-[#f3f5f8] placeholder-[#8b96ab] transition-colors duration-150 focus:border-amber-400/60 focus:outline-none"
                  />
                  {titleQuery && (
                    <button
                      type="button"
                      onClick={() => setTitleQuery('')}
                      aria-label="Clear title filter"
                      className="absolute top-1/2 right-1.5 flex min-h-[24px] min-w-[24px] -translate-y-1/2 items-center justify-center rounded-full text-[#8b96ab] hover:bg-white/[0.08] hover:text-[#f3f5f8]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setSpoilerFree((v) => !v)}
                aria-pressed={spoilerFree}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                  spoilerFree
                    ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                    : 'border-white/[0.1] bg-white/[0.04] text-[#b0bacd] hover:text-[#f3f5f8]'
                }`}
              >
                {spoilerFree ? (
                  <EyeOff className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{spoilerFree ? 'Spoiler-Free On' : 'Spoiler-Free'}</span>
              </button>

              {progressStats.watchedVisible < progressStats.totalVisible && (
                <button
                  type="button"
                  onClick={markVisibleWatched}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-xs font-medium text-[#b0bacd] transition-colors duration-150 hover:border-white/[0.2] hover:text-[#f3f5f8]"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>Mark all</span>
                </button>
              )}

              {watchedKeys.length > 0 && (
                <button
                  type="button"
                  onClick={resetProgress}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-xs font-medium text-[#b0bacd] transition-colors duration-150 hover:border-rose-400/40 hover:text-rose-200"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Row 3: Optional Era / Continuity Categories */}
          {categoryTabs.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4"
              role="group"
              aria-label="Continuity category"
            >
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#8b96ab]">
                <Layers className="h-3 w-3 text-indigo-300" aria-hidden="true" />
                <span>Category:</span>
              </span>

              <button
                type="button"
                onClick={() => handleCategoryChange('all')}
                aria-pressed={selectedCategory === 'all'}
                className={`min-h-[32px] rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                  selectedCategory === 'all'
                    ? 'border-indigo-400/45 bg-indigo-500/15 text-indigo-200'
                    : 'border-white/[0.08] bg-transparent text-[#b0bacd] hover:border-white/[0.16] hover:text-[#f3f5f8]'
                }`}
              >
                All Categories ({franchise.entries.length})
              </button>

              {categoryTabs.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => handleCategoryChange(cat.name)}
                  aria-pressed={selectedCategory === cat.name}
                  className={`min-h-[32px] rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                    selectedCategory === cat.name
                      ? 'border-indigo-400/45 bg-indigo-500/15 text-indigo-200'
                      : 'border-white/[0.08] bg-transparent text-[#b0bacd] hover:border-white/[0.16] hover:text-[#f3f5f8]'
                  }`}
                >
                  {cat.name} ({cat.count})
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Timeline Entries */}
      {sortedEntries.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#111520] px-6 py-12 text-center">
          <p className="font-display text-base font-semibold text-[#f3f5f8]">
            No entries match your active filters
          </p>
          <p className="mt-1.5 text-sm text-[#b0bacd]">
            Reset priority, category, or title filters above to display the watch order.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex min-h-[36px] items-center rounded-lg border border-amber-400/35 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 transition-colors duration-150 hover:bg-amber-500/25"
          >
            Show all entries
          </button>
        </div>
      ) : (
        <ol className="space-y-3" aria-label={`${franchise.name} watch order`}>
          {sortedEntries.map((entry, idx) => {
            const isWatched = watchedSet.has(entry.entryKey);
            const isHighlighted = highlightedKey === entry.entryKey;
            const isUpNext = !isWatched && firstUnwatchedKey === entry.entryKey && watchedKeys.length > 0;
            const displayStepNumber = idx + 1;
            const priorityStyle = PRIORITY_BADGE_STYLES[entry.priority];

            return (
              <li
                key={entry.entryKey}
                id={entry.entryKey}
                className={`group scroll-mt-24 rounded-2xl border p-4 transition-colors duration-150 sm:p-5 ${
                  isHighlighted
                    ? 'border-amber-400/75 bg-[#161b2a] ring-2 ring-amber-400/25'
                    : isWatched
                      ? 'border-emerald-400/25 bg-[#0e1718]'
                      : isUpNext
                        ? 'border-amber-400/35 bg-[#131826]'
                        : 'border-white/[0.08] bg-[#111520] hover:border-white/[0.18] hover:bg-[#141926]'
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  {/* Left: Order Step + Poster */}
                  <div className="flex items-start gap-3.5 sm:shrink-0">
                    <div className="flex w-12 shrink-0 flex-col items-center pt-0.5 text-center">
                      <span
                        className={`font-mono-data inline-flex h-9 min-w-[2.5rem] items-center justify-center rounded-xl border px-2 text-sm font-semibold ${
                          orderMode === 'chronological'
                            ? 'border-amber-400/35 bg-amber-500/10 text-amber-300'
                            : 'border-sky-400/35 bg-sky-500/10 text-sky-300'
                        }`}
                        title={`Step ${displayStepNumber} in current view`}
                      >
                        #{String(displayStepNumber).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="relative aspect-[2/3] w-20 shrink-0 overflow-hidden rounded-xl border border-white/[0.1] bg-[#0b0e17] shadow-md shadow-black/40 sm:w-24">
                      {entry.posterUrl ? (
                        <img
                          src={entry.posterUrl}
                          alt={`${entry.title} poster`}
                          loading="lazy"
                          className={`h-full w-full object-cover transition-opacity duration-200 ${
                            isWatched ? 'opacity-60' : 'opacity-100'
                          }`}
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-2 text-center">
                          {entry.mediaType === 'movie' ? (
                            <Film className="h-5 w-5 text-[#8b96ab]" aria-hidden="true" />
                          ) : (
                            <Tv className="h-5 w-5 text-[#8b96ab]" aria-hidden="true" />
                          )}
                          <span className="line-clamp-2 text-[10px] leading-tight font-medium text-[#b0bacd]">
                            {entry.title}
                          </span>
                          {entry.releaseYear && (
                            <span className="font-mono-data text-[10px] text-[#8b96ab]">
                              {entry.releaseYear}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Middle: Clean Status Row, Title + Metadata, Overview & Watch Notes */}
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {isHighlighted && (
                        <button
                          type="button"
                          onClick={clearHighlight}
                          className="inline-flex min-h-[28px] items-center gap-1.5 rounded-full border border-amber-300/50 bg-amber-400/20 px-2.5 py-0.5 font-semibold text-amber-100 transition-colors duration-150 hover:bg-amber-400/30"
                          title="Clear search highlight"
                        >
                          <span>Selected title · ×</span>
                        </button>
                      )}

                      {isUpNext && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-200">
                          <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                          <span>Up Next</span>
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium ${priorityStyle.className}`}
                      >
                        <Flag className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>{priorityStyle.label}</span>
                      </span>

                      {entry.category && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-2.5 py-0.5 font-medium text-indigo-200">
                          <Layers className="h-2.5 w-2.5 text-indigo-300" aria-hidden="true" />
                          <span>{entry.category}</span>
                        </span>
                      )}

                      {entry.isAnimated && (
                        <span className="rounded-full border border-violet-400/25 bg-violet-500/10 px-2.5 py-0.5 font-medium text-violet-200">
                          Animated
                        </span>
                      )}

                      {entry.isShort && (
                        <span className="rounded-full border border-sky-400/25 bg-sky-500/10 px-2.5 py-0.5 font-medium text-sky-200">
                          Short
                        </span>
                      )}

                      {!entry.isCanon && (
                        <span className="rounded-full border border-rose-400/30 bg-rose-500/10 px-2.5 py-0.5 font-medium text-rose-200">
                          Non-Canon
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h2
                        className={`font-display text-lg font-bold tracking-tight sm:text-xl ${
                          isWatched
                            ? 'text-[#b0bacd] line-through decoration-white/25'
                            : 'text-[#f3f5f8]'
                        }`}
                      >
                        {entry.displayTitle}
                      </h2>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#b0bacd]">
                        <span className="inline-flex items-center gap-1 font-medium text-amber-200">
                          <Sparkles className="h-3 w-3 text-amber-300" aria-hidden="true" />
                          <span>{entry.timelineLabel}</span>
                        </span>
                        <span aria-hidden="true" className="text-[#8b96ab]">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {entry.mediaType === 'movie' ? (
                            <Film className="h-3 w-3 text-[#8b96ab]" aria-hidden="true" />
                          ) : (
                            <Tv className="h-3 w-3 text-[#8b96ab]" aria-hidden="true" />
                          )}
                          <span>{entry.mediaType === 'movie' ? 'Movie' : 'Series'}</span>
                        </span>
                        {entry.releaseYear && (
                          <>
                            <span aria-hidden="true" className="text-[#8b96ab]">
                              ·
                            </span>
                            <span className="font-mono-data">{entry.releaseYear}</span>
                          </>
                        )}
                        {entry.episodeCount && (
                          <>
                            <span aria-hidden="true" className="text-[#8b96ab]">
                              ·
                            </span>
                            <span className="font-mono-data">{entry.episodeCount} ep.</span>
                          </>
                        )}
                        <span aria-hidden="true" className="text-[#8b96ab]">
                          ·
                        </span>
                        <span className="font-mono-data font-semibold text-[#f3f5f8]">
                          {entry.runtimeMinutes > 0
                            ? formatDuration(entry.runtimeMinutes)
                            : 'Runtime TBD'}
                        </span>
                      </div>
                    </div>

                    {/* Overview (blurred in spoiler-free mode) */}
                    <div className="relative">
                      <p
                        aria-hidden={spoilerFree}
                        className={`max-w-[75ch] text-sm leading-relaxed text-[#b0bacd] transition-all duration-200 ${
                          spoilerFree ? 'select-none opacity-45 blur-sm' : ''
                        }`}
                      >
                        {entry.overview}
                      </p>
                      {spoilerFree && (
                        <div className="pointer-events-none absolute inset-0 flex items-center">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#090b10]/90 px-2.5 py-1 text-[11px] font-medium text-[#b0bacd]">
                            <EyeOff className="h-3 w-3 text-amber-300" aria-hidden="true" />
                            <span>Synopsis hidden in spoiler-free mode</span>
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Watch Order Note (blurred in spoiler-free mode) */}
                    {entry.notes && (
                      <div className="relative rounded-xl border border-sky-400/20 bg-sky-500/[0.06] px-3 py-2 text-xs text-sky-100">
                        <div
                          aria-hidden={spoilerFree}
                          className={`flex items-start gap-2 transition-all duration-200 ${
                            spoilerFree ? 'select-none opacity-40 blur-sm' : ''
                          }`}
                        >
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />
                          <p className="leading-relaxed">{entry.notes}</p>
                        </div>
                        {spoilerFree && (
                          <div className="pointer-events-none absolute inset-0 flex items-center px-3">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky-200">
                              <EyeOff className="h-3 w-3" aria-hidden="true" />
                              <span>Timeline note hidden in spoiler-free mode</span>
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right: Watched Checkbox */}
                  <div className="flex shrink-0 items-center justify-end border-t border-white/[0.06] pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isWatched}
                      onClick={() => toggleWatched(entry.entryKey)}
                      className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors duration-150 ${
                        isWatched
                          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                          : 'border-white/[0.12] bg-white/[0.04] text-[#f3f5f8] hover:border-amber-400/45 hover:bg-amber-500/10'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          isWatched
                            ? 'border-emerald-300 bg-emerald-400 text-[#090b10]'
                            : 'border-[#8b96ab] bg-transparent'
                        }`}
                        aria-hidden="true"
                      >
                        {isWatched && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span>{isWatched ? 'Watched' : 'Mark watched'}</span>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {/* Floating Quick-Scroll Back to Top */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          className="fixed right-5 bottom-5 z-30 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/[0.14] bg-[#111520]/95 px-3.5 py-2 text-xs font-semibold text-[#f3f5f8] shadow-lg shadow-black/50 backdrop-blur-md transition-colors duration-150 hover:border-amber-400/50 hover:text-amber-200"
        >
          <ArrowUp className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
          <span>Top</span>
        </button>
      )}
    </div>
  );
}
