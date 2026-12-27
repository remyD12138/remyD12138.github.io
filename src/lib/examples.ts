import { getCollection, type CollectionEntry } from 'astro:content';

/**
 * A layout exhibit. The `examples` collection is deliberately kept apart from
 * `posts`: an exhibit is never a real post and is never merged into any reader
 * surface such as the home page, archive, tags, RSS, sitemap or studio.
 */
export type LabExample = CollectionEntry<'examples'>;

export const LAB_PATH = '/lab/';
export const LAB_DISCLAIMER = '版式示例，非 Remy 的真实文章或经历';

/** All exhibits in their curated reading order. */
export async function getLabExamples(): Promise<LabExample[]> {
  const examples = await getCollection('examples');
  return examples.sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id));
}

export function labExampleUrl(example: LabExample): string {
  return `/lab/${example.id.split('/').map(encodeURIComponent).join('/')}/`;
}

/** Two-digit exhibit number used across the lab (EX–01 …). */
export function labExampleCode(index: number): string {
  return String(index + 1).padStart(2, '0');
}
