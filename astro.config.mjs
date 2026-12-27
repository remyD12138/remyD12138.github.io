import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import rehypeSlug from 'rehype-slug';
import rehypeBlog from './src/lib/rehype-blog.mjs';

export default defineConfig({
  site: 'https://remyd12138.github.io',
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  markdown: {
    processor: unified({
      rehypePlugins: [rehypeSlug, rehypeBlog],
    }),
    shikiConfig: {
      theme: 'github-dark-default',
      wrap: true,
    },
  },
  devToolbar: {
    enabled: false,
  },
});
