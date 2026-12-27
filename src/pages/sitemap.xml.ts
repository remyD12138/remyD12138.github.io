import type { APIContext } from 'astro';
import { getPublishedPosts, collectTags, postUrl, formatDate } from '../lib/posts';

const escapeXml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

interface SitemapEntry {
  path: string;
  lastmod?: Date;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
}

export async function GET({ site }: APIContext) {
  const base = site ?? new URL('https://remyd12138.github.io');
  const posts = await getPublishedPosts();
  const tags = collectTags(posts);
  const latest = posts[0]?.data.date;

  const entries: SitemapEntry[] = [
    { path: '/', lastmod: latest, changefreq: 'weekly', priority: '1.0' },
    { path: '/me/', changefreq: 'monthly', priority: '0.7' },
    { path: '/experience/', changefreq: 'monthly', priority: '0.7' },
    { path: '/posts/', lastmod: latest, changefreq: 'weekly', priority: '0.8' },
    { path: '/tags/', lastmod: latest, changefreq: 'weekly', priority: '0.6' },
    { path: '/about/', changefreq: 'monthly', priority: '0.6' },
    ...posts.map((post) => ({
      path: postUrl(post),
      lastmod: post.data.date,
      changefreq: 'monthly' as const,
      priority: '0.8',
    })),
    ...tags.map((tag) => ({
      path: `/tags/${tag.slug}/`,
      lastmod: tag.latest,
      changefreq: 'weekly' as const,
      priority: '0.5',
    })),
  ];

  const urls = entries
    .map((entry) => {
      const loc = escapeXml(new URL(entry.path, base).href);
      const lastmod = entry.lastmod ? `<lastmod>${formatDate(entry.lastmod, 'numeric')}</lastmod>` : '';
      const changefreq = entry.changefreq ? `<changefreq>${entry.changefreq}</changefreq>` : '';
      const priority = entry.priority ? `<priority>${entry.priority}</priority>` : '';
      return `<url><loc>${loc}</loc>${lastmod}${changefreq}${priority}</url>`;
    })
    .join('\n  ');

  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${urls}\n</urlset>\n`;
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
