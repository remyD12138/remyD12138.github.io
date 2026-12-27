import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string().trim().min(1),
    description: z.string().trim().default(''),
    date: z.coerce.date(),
    cover: z.string().trim().optional(),
    tags: z.array(z.string().trim()).default([]),
  }),
});

/**
 * Layout exhibits shown only under /lab/. They are intentionally a separate
 * collection: nothing here is a real post, and no reader surface (home,
 * archive, tags, RSS, sitemap, studio) reads this collection.
 */
const examples = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/examples' }),
  schema: z.object({
    title: z.string().trim().min(1),
    description: z.string().trim().default(''),
    kind: z.literal('layout-demo'),
    order: z.number().int().positive(),
    navLabel: z.string().trim().min(1),
    format: z.string().trim().min(1),
    summary: z.string().trim().min(1),
    tone: z.enum(['lime', 'cyan', 'amber', 'orange', 'teal']),
    cover: z.string().trim().optional(),
    tags: z.array(z.string().trim()).default([]),
  }),
});

export const collections = { posts, examples };
