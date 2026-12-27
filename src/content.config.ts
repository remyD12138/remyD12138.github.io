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

export const collections = { posts };
