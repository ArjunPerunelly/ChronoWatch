import type { EnrichedEntry, FranchiseEntryInput, FranchiseStats } from './types';

/**
 * Generates a stable, collision-free identifier for a franchise entry
 * so progress tracking works even when a TV show spans multiple season/episode blocks.
 */
export function getEntryKey(entry: Pick<FranchiseEntryInput, 'mediaType' | 'tmdbId' | 'season' | 'episodeRange'>): string {
  const seasonPart = entry.season !== undefined ? `s${entry.season}` : 'all';
  const epPart = entry.episodeRange ? `e${entry.episodeRange}` : 'all';
  return `${entry.mediaType}-${entry.tmdbId}-${seasonPart}-${epPart}`;
}

/**
 * Parses an episode range string like "1-7", "8,9,10", or "1-4,6" into a sorted list of episode numbers.
 */
export function parseEpisodeRange(range?: string): number[] {
  if (!range) return [];
  const numbers = new Set<number>();

  for (const part of range.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    if (trimmed.includes('-')) {
      const [startStr, endStr] = trimmed.split('-').map((s) => s.trim());
      const start = Number.parseInt(startStr, 10);
      const end = Number.parseInt(endStr, 10);
      if (Number.isFinite(start) && Number.isFinite(end) && start > 0 && end >= start) {
        for (let ep = start; ep <= end; ep++) {
          numbers.add(ep);
        }
      }
    } else {
      const single = Number.parseInt(trimmed, 10);
      if (Number.isFinite(single) && single > 0) {
        numbers.add(single);
      }
    }
  }

  return Array.from(numbers).sort((a, b) => a - b);
}

/**
 * Formats a total duration in minutes into a concise, readable string (e.g., "42h 15m" or "54m").
 */
export function formatDuration(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  if (safeMinutes === 0) return '0m';

  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;

  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

/**
 * Extracts a 4-digit release year from an ISO date string ("YYYY-MM-DD") or year string.
 */
export function extractYear(dateString?: string | null): string | null {
  if (!dateString) return null;
  const match = dateString.match(/^(\d{4})/);
  return match ? match[1] : null;
}

/**
 * Aggregates franchise-level statistics from enriched timeline entries.
 */
export function computeFranchiseStats(entries: EnrichedEntry[]): FranchiseStats {
  let canonTitles = 0;
  let movieCount = 0;
  let seriesCount = 0;
  let shortCount = 0;
  let animatedCount = 0;
  let totalMinutes = 0;
  let canonMinutes = 0;

  for (const entry of entries) {
    if (entry.isCanon) {
      canonTitles++;
      canonMinutes += entry.runtimeMinutes;
    }
    if (entry.mediaType === 'movie') movieCount++;
    if (entry.mediaType === 'tv') seriesCount++;
    if (entry.isShort) shortCount++;
    if (entry.isAnimated) animatedCount++;
    totalMinutes += entry.runtimeMinutes;
  }

  return {
    totalTitles: entries.length,
    canonTitles,
    movieCount,
    seriesCount,
    shortCount,
    animatedCount,
    totalMinutes,
    canonMinutes,
  };
}
