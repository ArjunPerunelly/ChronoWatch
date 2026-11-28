import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const franchiseEntrySchema = z.object({
  tmdbId: z.number().int().positive(),
  mediaType: z.enum(['movie', 'tv']),
  releaseOrder: z.number().int().positive(),
  chronologicalOrder: z.number().int().positive(),
  season: z.number().int().positive().optional(),
  episodeRange: z.string().min(1).optional(),
  isCanon: z.boolean(),
  priority: z.enum(['essential', 'recommended', 'optional']).default('recommended'),
  category: z.string().min(1).optional(),
  essentialPrerequisites: z.array(z.number().int().positive()).optional(),
  timelineLabel: z.string().min(1),
  notes: z.string().optional(),
  isShort: z.boolean().default(false),
  isAnimated: z.boolean().default(false),
  fallbackTitle: z.string().optional(),
  fallbackYear: z.string().optional(),
  fallbackRuntimeMinutes: z.number().int().nonnegative().optional(),
});

export const franchiseSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  coverImage: z.string().min(1),
  genre: z.string().optional(),
  posterMovieId: z.number().int().positive().optional(),
  entries: z.array(franchiseEntrySchema).min(1),
});

const franchises = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/data/franchises' }),
  schema: franchiseSchema,
});

export const collections = { franchises };
