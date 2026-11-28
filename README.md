# ChronoWatch

ChronoWatch is a web application built with **Astro**, **React**, **TypeScript**, and **Tailwind CSS** for browsing the chronological and theatrical release watch orders of movie and TV series franchises.

## Features

- **Franchise Directory (`/`)**: Searchable grid of franchises with total entry counts, total watch times, and per-franchise progress previews.
- **Dual Watch Orders (`/[slug]`)**: Toggle smoothly between **Chronological Order** (`?order=chronological`) and **Release Order** (`?order=release`), synced directly with the URL.
- **Local Progress Tracking**: Per-entry checkboxes persisted in `localStorage`, updating your completion percentage and remaining watch time dynamically.
- **Granular Filters & Spoiler-Free Mode**: Filter out non-canon entries, shorts, or animated series, and blur plot overviews and timeline notes when avoiding spoilers.
- **Build-Time TMDB Enrichment**: Fetches movie/TV posters, titles, release dates, runtimes, overviews, and episode-range durations from TMDB via `src/lib/tmdb.ts`, with graceful local fallbacks if `TMDB_API_KEY` is not yet configured.

## Quick Start

1. **Install dependencies**:

   ```bash
   npm install
   ```

2. **Configure your TMDB API key**:

   Copy `.env.example` to `.env`:

   ```bash
   cp .env.example .env
   ```

   Create a free API key or Read Access Token at [TMDB API Settings](https://www.themoviedb.org/settings/api) and set it in `.env`:

   ```env
   TMDB_API_KEY=your_actual_tmdb_key_or_read_access_token
   ```

   *(Both TMDB v3 API keys and v4 Read Access Tokens are supported automatically.)*

3. **Run the development server**:

   ```bash
   npm run dev
   ```

4. **Build for production**:

   ```bash
   npm run build
   npm run preview
   ```

## Adding or Editing Franchises

Franchise timelines live in `src/data/franchises/*.json` and are validated by Astro Content Collections in `src/content.config.ts`.

Each entry supports:
- `tmdbId` (`number`), `mediaType` (`"movie"` | `"tv"`)
- `releaseOrder` (`number`), `chronologicalOrder` (`number`)
- `season` (`number`, optional) & `episodeRange` (`string`, optional, e.g. `"1-7"`)
- `isCanon` (`boolean`), `isShort` (`boolean`), `isAnimated` (`boolean`)
- `timelineLabel` (`string`, e.g. `"19 BBY"` or `"2014"`)
- `notes` (`string`, optional watch-order guidance)

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.
