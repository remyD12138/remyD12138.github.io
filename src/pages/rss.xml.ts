import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPublishedPosts, postUrl, excerpt } from '../lib/posts';
import { site } from '../lib/site';

export async function GET(context: APIContext) {
  const posts = await getPublishedPosts();
  const year = new Date().getFullYear();

  return rss({
    title: site.title,
    description: site.description,
    site: context.site ?? 'https://remyd12138.github.io',
    trailingSlash: true,
    items: posts.map((post) => ({
      title: post.data.title,
      link: postUrl(post),
      pubDate: post.data.date,
      description: excerpt(post, 150),
      categories: post.data.tags,
      author: 'Remy',
    })),
    customData: `<language>zh-CN</language><copyright>© ${year} Remy</copyright><generator>Astro</generator>`,
  });
}
