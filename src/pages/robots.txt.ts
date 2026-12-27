import type { APIContext } from 'astro';

export async function GET({ site }: APIContext) {
  const base = (site ?? new URL('https://remyd12138.github.io')).href.replace(/\/$/, '');
  const body = `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
