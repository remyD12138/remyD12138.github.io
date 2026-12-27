import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;
export type DateStyle = 'long' | 'dotted' | 'short' | 'numeric';

export interface TagSummary {
  key: string;
  name: string;
  slug: string;
  count: number;
  latest: Date;
  posts: Post[];
}

/** Every post, newest first. Add a `draft` guard here if drafts are introduced later. */
export async function getPublishedPosts(): Promise<Post[]> {
  const posts = await getCollection('posts');
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export function postUrl(post: Post): string {
  return `/posts/${post.id.split('/').map(encodeURIComponent).join('/')}/`;
}

/** Pages CMS hosted workspace for this repository. Entry links mirror its own route format. */
const pagesCmsRoot = 'https://app.pagescms.org/github/remyD12138/remyd12138.github.io';
export const pagesCmsLinks = {
  workspace: pagesCmsRoot,
  newPost: `${pagesCmsRoot}/main/collection/posts/new`,
} as const;

export function postEditUrl(post: Post): string {
  const sourcePath = `src/content/posts/${post.id}.md`;
  const splat = sourcePath.split('/').map(encodeURIComponent).join('/');
  return `${pagesCmsRoot}/main/collection/posts/entry/${splat}`;
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getDateParts(date: Date): { year: string; month: string; day: string } {
  const parts = dateFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return { year: get('year'), month: get('month'), day: get('day') };
}

export function formatDate(date: Date, style: DateStyle = 'dotted'): string {
  const { year, month, day } = getDateParts(date);
  if (style === 'long') return `${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
  if (style === 'short') return `${month}.${day}`;
  if (style === 'numeric') return `${year}-${month}-${day}`;
  return `${year}.${month}.${day}`;
}

/** Plain text extracted from Markdown for excerpts, reading time and RSS. */
export function plainText(body: string = ''): string {
  return body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^[ \t]{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, ' ')
    .replace(/[*_~]/g, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function excerpt(post: Post, maxLength = 96): string {
  const description = post.data.description.trim();
  if (description) return description;
  const text = plainText(post.body ?? '');
  return text.length > maxLength ? `${text.slice(0, maxLength).trimEnd()}…` : text;
}

export function wordCount(body: string = ''): number {
  const text = plainText(body);
  const cjk = (text.match(/[\u3400-\u9fff]/g) ?? []).length;
  const latin = (text.replace(/[\u3400-\u9fff]/g, ' ').match(/[A-Za-z0-9][A-Za-z0-9'-]*/g) ?? []).length;
  return cjk + latin;
}

export function readingTime(body: string = ''): number {
  const text = plainText(body);
  const cjk = (text.match(/[\u3400-\u9fff]/g) ?? []).length;
  const words = (text.replace(/[\u3400-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g) ?? []).length;
  return Math.max(1, Math.ceil(cjk / 300 + words / 180));
}

/** ASCII-safe, deterministic tag slug: works for Chinese, spaces and punctuation alike. */
export function tagSlug(tag: string): string {
  return Array.from(encodeURIComponent(tag.trim().toLowerCase()))
    .filter((character) => character !== '%')
    .join('');
}

export function tagUrl(tag: string): string {
  return `/tags/${tagSlug(tag)}/`;
}

export function collectTags(posts: Post[]): TagSummary[] {
  const map = new Map<string, TagSummary>();
  for (const post of posts) {
    const seen = new Set<string>();
    for (const rawTag of post.data.tags) {
      const name = rawTag.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.posts.push(post);
        if (post.data.date > existing.latest) existing.latest = post.data.date;
      } else {
        map.set(key, {
          key,
          name,
          slug: tagSlug(key),
          count: 1,
          latest: post.data.date,
          posts: [post],
        });
      }
    }
  }
  return [...map.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'),
  );
}

export function groupPostsByYear(posts: Post[]): { year: string; posts: Post[] }[] {
  const groups: { year: string; posts: Post[] }[] = [];
  for (const post of posts) {
    const { year } = getDateParts(post.data.date);
    const last = groups.at(-1);
    if (last && last.year === year) last.posts.push(post);
    else groups.push({ year, posts: [post] });
  }
  return groups;
}
