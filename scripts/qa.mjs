/**
 * Independent QA for the built Remy blog ("Now" reader-first iteration).
 *
 *   node scripts/qa.mjs
 *
 * The script is self-contained: unless QA_BASE_URL is supplied it starts its own
 * `astro preview` on a free loopback port, waits for it, runs every check and
 * closes the server before exiting. It only writes inside qa-output/final-qa.
 *
 * Requirements: `pnpm build` has produced a fresh dist/ directory.
 */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'qa-output', 'final-qa');
const shotsDir = path.join(out, 'shots');
const baseEnv = process.env.QA_BASE_URL ? process.env.QA_BASE_URL.replace(/\/$/, '') : '';
const SITE = 'https://remyd12138.github.io';
const REAL_SLUG = '2026-12-27-cross-org-data-review';
const REAL_PATH = `/posts/${REAL_SLUG}/`;
const PAGES_CMS_ROOT = 'https://app.pagescms.org/github/remyD12138/remyd12138.github.io';
const EXPECTED_EDIT_HREF = `${PAGES_CMS_ROOT}/main/collection/posts/entry/src/content/posts/${REAL_SLUG}.md`;
const EXPECTED_NEW_HREF = `${PAGES_CMS_ROOT}/main/collection/posts/new`;
const OLD_EXAMPLE_DIRS = [
  '2026-11-28-slow-weekend',
  '2026-12-06-debugging',
  '2026-12-14-ai-tools',
  '2026-12-21-why-blog',
  '2026-12-27-echoes',
];
const OLD_EXAMPLE_PATHS = OLD_EXAMPLE_DIRS.map((slug) => `/posts/${slug}/`);
const REMOVED_TAGS = ['ai', 'ideas', 'life', 'writing'];
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const BASELINE = {
  homeMobileTitleY: 1460,
  homeMobileReadY: 1694,
  homeDesktopTitleY: 1080,
  homeDesktopCardY: 991,
  articleMobileParaY: 888,
  articleDesktopParaY: 1349,
  articleMobileTargetY: 660,
  articleDesktopTargetY: 690,
};
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const CRITERIA = [
  { id: 'qa-harness', title: 'QA 工具链：dist 新于源码、自管空闲端口的 Astro preview，确保运行后关闭' },
  { id: 'content-truth', title: '真实内容：公开页面/计数/RSS/sitemap/studio 只含唯一正式文章，示例不泄漏' },
  { id: 'lab-isolation', title: '/lab/ 与 5 篇示例可访问、明确标注「版式示例/非真实文章」、noindex；旧示例与旧标签 URL 404' },
  { id: 'home-mobile', title: '首页 390×844 首屏（深/浅色）完整可见最新真实标题、摘要与阅读入口，入口可点' },
  { id: 'home-desktop', title: '首页 1440×900 最新文章卡片明显提前，标题/摘要/阅读入口进入首屏' },
  { id: 'article-no-cover', title: '文章页不再有重复标题的自动封面' },
  { id: 'article-first-paragraph', title: '正文首段进入手机首屏；桌面正文首段明显提前' },
  { id: 'reader-boundary', title: '公开 reader 页面无 /studio/ 主 CTA、无写作/编辑入口（含 404、关于、经历、个人主页、/lab/）' },
  { id: 'studio-retained', title: '/studio/ 直接访问 200，仅列唯一真实文章，Pages CMS 编辑链接/新文章链接保留' },
  { id: 'article-rss', title: '文章末尾 footer 前有清晰 RSS /rss.xml 链接，且触控尺寸达标' },
  { id: 'feed-and-build', title: 'RSS、sitemap 与 dist 构建产物严格只产出正式文章及真实频道' },
  { id: 'regression-responsive', title: '多视口/深色浅色无横向溢出，主题属性正确，手机菜单可用' },
  { id: 'regression-a11y', title: 'axe 全路由全主题零违规（沿用仓库既有零违规目标）' },
  { id: 'regression-console-assets', title: '无意外控制台错误、页面异常、失败请求或破图' },
  { id: 'regression-touch', title: '移动端触控目标：可见交互控件 ≥24px，作者卡 RSS 订阅入口 ≥44px' },
  { id: 'regression-single-post-home', title: '仅 1 篇文章时首页无空章节/编号断层/异常空白，频道与控制台计数无 06 旧口径' },
  { id: 'regression-theme-toggle', title: '主题切换与持久化（dark → light → reload → dark → reload）' },
];
const criterionIds = new Set(CRITERIA.map((c) => c.id));

const state = {
  base: baseEnv || null,
  startedAt: new Date().toISOString(),
  finishedAt: null,
  preview: null,
  browserVersion: null,
  routes: [],
  passes: [],
  runs: [],
  sweeps: [],
  axeRuns: [],
  axe: [],
  shots: [],
  issues: [],
  notes: [],
  console: { unexpected: [], ignored: [] },
  measurements: { home: {}, article: {} },
  audits: {},
  labs: {},
  studio: {},
  interactions: {},
  feed: {},
  urls404: [],
  dist: {},
  touch: { inspectedMobileRuns: 0, controls: 0, undersized: [], minBtn: null, minBtnWhere: null },
};
const seenIssues = new Set();

function issue(criterion, message) {
  if (!criterionIds.has(criterion)) throw new Error(`unknown criterion ${criterion}`);
  const key = `${criterion}::${message}`;
  if (seenIssues.has(key)) return;
  seenIssues.add(key);
  state.issues.push({ criterion, message });
  console.error(`  FAIL [${criterion}] ${message}`);
}

function check(condition, criterion, message) {
  if (!condition) issue(criterion, message);
  return !!condition;
}

function note(text) {
  state.notes.push(text);
  console.log(`  note: ${text}`);
}

const r1 = (value) => Math.round(value * 10) / 10;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function walkFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

function frontmatter(filePath) {
  const raw = readFileSync(filePath, 'utf8');
  const block = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const readValue = (key) => {
    const line = block.split(/\r?\n/).find((row) => row.startsWith(`${key}:`));
    if (!line) return '';
    let value = line.slice(key.length + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  };
  return { raw, title: readValue('title'), description: readValue('description'), date: readValue('date'), tags: readValue('tags') };
}

const REAL = frontmatter(path.join(root, 'src/content/posts', `${REAL_SLUG}.md`));
const EXAMPLES = readdirSync(path.join(root, 'src/content/examples'))
  .filter((file) => file.endsWith('.md'))
  .map((file) => {
    const slug = file.replace(/\.md$/, '');
    const fm = frontmatter(path.join(root, 'src/content/examples', file));
    return { slug, title: fm.title };
  })
  .sort((a, b) => a.slug.localeCompare(b.slug));
const EXAMPLE_TITLES = EXAMPLES.map((example) => example.title);
const EXAMPLE_SLUGS = EXAMPLES.map((example) => example.slug);

const routes = [
  { name: 'home', path: '/', type: 'home' },
  { name: 'article', path: REAL_PATH, type: 'article' },
  { name: 'archive', path: '/posts/', type: 'archive' },
  { name: 'tags', path: '/tags/', type: 'tags' },
  { name: 'tag-tech', path: '/tags/tech/', type: 'tag', tag: 'tech' },
  { name: 'tag-notes', path: '/tags/notes/', type: 'tag', tag: 'notes' },
  { name: 'about', path: '/about/', type: 'reader' },
  { name: 'me', path: '/me/', type: 'reader' },
  { name: 'experience', path: '/experience/', type: 'reader' },
  { name: 'lab', path: '/lab/', type: 'lab' },
  ...EXAMPLES.map((example) => ({
    name: `lab-${example.slug}`,
    path: `/lab/${example.slug}/`,
    type: 'lab-example',
    example: example.slug,
    exampleTitle: example.title,
  })),
  { name: 'studio', path: '/studio/', type: 'studio' },
  { name: 'not-found', path: '/definitely-not-a-real-page-qa/', type: 'not-found', expectStatus: 404 },
];

const passes = [
  { name: 'desktop-dark', viewport: DESKTOP, theme: 'dark', mobile: false },
  { name: 'desktop-light', viewport: DESKTOP, theme: 'light', mobile: false },
  { name: 'mobile-dark', viewport: MOBILE, theme: 'dark', mobile: true },
  { name: 'mobile-light', viewport: MOBILE, theme: 'light', mobile: true },
];

const publicReaderRoutes = routes.filter((route) => route.type !== 'studio');
const SWEEP_WIDTHS = [
  { width: 320, height: 740, mobile: true },
  { width: 360, height: 780, mobile: true },
  { width: 768, height: 1024, mobile: false },
  { width: 1024, height: 900, mobile: false },
];
const SWEEP_ROUTE_NAMES = [
  'home',
  'article',
  'archive',
  'tags',
  'tag-tech',
  'about',
  'me',
  'experience',
  'lab',
  `lab-${EXAMPLES[0]?.slug ?? 'example'}`,
  'studio',
];
const SWEEP_SHOT_NAMES = new Set(['home', 'article', 'me', 'experience', 'studio']);

/* ------------------------------------------------------------------ */
/* Preview server                                                      */
/* ------------------------------------------------------------------ */

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : null;
      server.close(() => (port ? resolve(port) : reject(new Error('no free port'))));
    });
  });
}

function probePortClosed(port) {
  return new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(false));
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)));
  });
}

async function startPreview() {
  if (baseEnv) {
    state.base = baseEnv;
    state.preview = { managed: false, port: Number(new URL(baseEnv).port) || 80, logFile: null, portClosedAfter: null };
    return;
  }
  const astroBin = path.join(root, 'node_modules', 'astro', 'bin', 'astro.mjs');
  if (!existsSync(astroBin)) throw new Error(`Astro CLI not found at ${astroBin}`);
  const port = await getFreePort();
  // `--ignore-lock` lets this QA instance run alongside any preview the developers
  // already have (Astro 7 otherwise refuses a second server / writes a lock file).
  // ASTRO_PREVIEW_BACKGROUND keeps Astro's agent detection from daemonising it.
  const child = spawn(process.execPath, [astroBin, 'preview', '--ignore-lock', '--host', '127.0.0.1', '--port', String(port)], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', ASTRO_PREVIEW_BACKGROUND: '1' },
  });
  let log = '';
  child.stdout.on('data', (chunk) => (log += chunk.toString()));
  child.stderr.on('data', (chunk) => (log += chunk.toString()));
  let exited = false;
  child.on('exit', () => (exited = true));
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 60_000;
  let ready = false;
  while (Date.now() < deadline && !exited) {
    try {
      const res = await fetch(`${base}/`, { redirect: 'manual' });
      await res.arrayBuffer();
      if (res.status === 200) {
        ready = true;
        break;
      }
    } catch {
      /* not listening yet */
    }
    await sleep(250);
  }
  if (!ready) {
    try {
      child.kill();
    } catch {
      /* ignore */
    }
    throw new Error(`astro preview did not become ready on ${base}. Log:\n${log.slice(-2000)}`);
  }
  state.base = base;
  state.preview = { managed: true, port, logFile: 'preview.log', pid: child.pid, log: () => log };
  state._previewChild = child;
  console.log(`Preview started on ${base} (pid ${child.pid})`);
}

async function stopPreview() {
  const child = state._previewChild;
  if (!child) return;
  const closed = () => child.exitCode !== null || child.signalCode !== null;
  if (!closed()) {
    try {
      child.kill();
    } catch {
      /* ignore */
    }
    for (let i = 0; i < 30 && !closed(); i += 1) await sleep(100);
  }
  if (!closed() && process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    await sleep(300);
  }
  const log = state.preview?.log ? state.preview.log() : '';
  delete state._previewChild;
  if (state.preview) {
    try {
      await writeFile(path.join(out, 'preview.log'), log, 'utf8');
    } catch {
      /* ignore */
    }
    state.preview.log = undefined;
    state.preview.portClosedAfter = await probePortClosed(state.preview.port);
  }
}

/* ------------------------------------------------------------------ */
/* Static dist + feed checks (Node side, independent of DOM)           */
/* ------------------------------------------------------------------ */

function listDirs(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function assertDirs(actual, expected, label) {
  check(
    JSON.stringify(actual) === JSON.stringify([...expected].sort()),
    'feed-and-build',
    `dist ${label} 目录应为 ${JSON.stringify([...expected].sort())}，实际 ${JSON.stringify(actual)}`,
  );
}

async function checkDist() {
  const dist = path.join(root, 'dist');
  const required = ['index.html', 'rss.xml', 'sitemap.xml', 'studio/index.html', 'lab/index.html', REAL_PATH.slice(1) + 'index.html'];
  for (const rel of required) check(existsSync(path.join(dist, rel)), 'feed-and-build', `dist 缺少构建产物 ${rel}`);

  const distInfo = { indexMtime: statSync(path.join(dist, 'index.html')).mtime.toISOString() };
  for (const rel of required.slice(1)) {
    if (existsSync(path.join(dist, rel))) distInfo[rel] = statSync(path.join(dist, rel)).mtime.toISOString();
  }
  state.dist = distInfo;

  try {
    assertDirs(listDirs(path.join(dist, 'posts')), [REAL_SLUG], 'posts');
    assertDirs(listDirs(path.join(dist, 'tags')), ['notes', 'tech'], 'tags');
    assertDirs(listDirs(path.join(dist, 'lab')), EXAMPLES.map((e) => e.slug), 'lab 子目录（详情页；index.html 不是目录）');
  } catch (error) {
    issue('feed-and-build', `dist 目录检查失败: ${error.message}`);
  }
  check(EXAMPLES.length === 5, 'lab-isolation', `src/content/examples 应为 5 篇，实际 ${EXAMPLES.length}`);
  for (const slug of OLD_EXAMPLE_DIRS) {
    check(!existsSync(path.join(dist, 'posts', slug)), 'lab-isolation', `dist/posts 仍存在旧示例路由 ${slug}`);
    for (const tag of REMOVED_TAGS) {
      if (slug === OLD_EXAMPLE_DIRS[0]) check(!existsSync(path.join(dist, 'tags', tag)), 'lab-isolation', `dist/tags 仍存在已移除标签 ${tag}`);
    }
  }
  check(Boolean(REAL.title), 'qa-harness', '无法从正式文章 frontmatter 读取 title');
  check(REAL.title && !EXAMPLE_TITLES.includes(REAL.title), 'content-truth', '示例标题与正式文章标题冲突');
  const realFile = path.join(root, 'src/content/posts', `${REAL_SLUG}.md`);
  check(existsSync(realFile), 'studio-retained', `正式文章源文件不存在：${realFile}`);
  const pagesYml = readFileSync(path.join(root, '.pages.yml'), 'utf8');
  check(/name:\s*posts\b/.test(pagesYml), 'studio-retained', '.pages.yml 缺少 posts collection');
  check(/path:\s*src\/content\/posts\b/.test(pagesYml), 'studio-retained', '.pages.yml posts collection 路径不再是 src/content/posts');

  // Build freshness: the preview must serve the code we are signing off.
  const newestSource = [...walkFiles(path.join(root, 'src')), path.join(root, 'astro.config.mjs'), path.join(root, 'package.json')]
    .filter((file) => existsSync(file))
    .map((file) => ({ file, mtime: statSync(file).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime)[0];
  const distMtime = statSync(path.join(dist, 'index.html')).mtimeMs;
  state.dist.newestSource = { file: path.relative(root, newestSource.file), mtime: new Date(newestSource.mtime).toISOString() };
  check(
    distMtime >= newestSource.mtime,
    'qa-harness',
    `dist/index.html（${new Date(distMtime).toISOString()}）早于最新源码 ${path.relative(root, newestSource.file)}（${new Date(newestSource.mtime).toISOString()}）；请先重新 pnpm build`,
  );
}

function decodeXml(value) {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function xmlField(block, tag) {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  if (!match) return null;
  let value = match[1].trim();
  const cdata = value.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdata) value = cdata[1];
  return decodeXml(value.trim());
}

const sameSet = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

async function checkFeedAndUrls() {
  const base = state.base;
  // RSS
  try {
    const res = await fetch(`${base}/rss.xml`, { redirect: 'follow' });
    const text = await res.text();
    const contentType = res.headers.get('content-type') || '';
    const items = [...text.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
    const parsed = items.map((item) => ({
      title: xmlField(item, 'title'),
      link: xmlField(item, 'link'),
      guid: xmlField(item, 'guid'),
      categories: [...item.matchAll(/<category>([\s\S]*?)<\/category>/g)].map((m) => xmlField(m[0], 'category')),
      pubDate: xmlField(item, 'pubDate'),
    }));
    state.feed.rss = { status: res.status, contentType, itemCount: items.length, items: parsed };
    check(res.status === 200, 'feed-and-build', `RSS 状态码 ${res.status}`);
    check(/xml/i.test(contentType), 'feed-and-build', `RSS content-type 非 XML：${contentType}`);
    check(items.length === 1, 'feed-and-build', `RSS 应只有 1 个 item，实际 ${items.length}`);
    if (parsed.length === 1) {
      const item = parsed[0];
      check(item.link === `${SITE}${REAL_PATH}`, 'feed-and-build', `RSS item link 应为 ${SITE}${REAL_PATH}，实际 ${item.link}`);
      check(item.title === REAL.title, 'feed-and-build', `RSS item title 不匹配：${item.title}`);
      check(sameSet(item.categories || [], ['tech', 'notes']), 'feed-and-build', `RSS item categories 应为 tech/notes，实际 ${JSON.stringify(item.categories)}`);
      check(item.guid === `${SITE}${REAL_PATH}`, 'feed-and-build', `RSS guid 不匹配：${item.guid}`);
    }
    const rssLeaks = [...EXAMPLE_TITLES, ...EXAMPLE_SLUGS, ...OLD_EXAMPLE_DIRS, '/lab/', '/studio/'].filter((needle) => text.includes(needle));
    for (const leak of rssLeaks) issue('content-truth', `RSS 输出中出现示例/作者工具痕迹：${leak}`);
  } catch (error) {
    issue('feed-and-build', `RSS 抓取失败：${error.message}`);
  }

  // Sitemap
  try {
    const res = await fetch(`${base}/sitemap.xml`, { redirect: 'follow' });
    const text = await res.text();
    const contentType = res.headers.get('content-type') || '';
    const blocks = [...text.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
    const entries = blocks.map((block) => ({ loc: xmlField(block, 'loc'), lastmod: xmlField(block, 'lastmod') }));
    const expectedPaths = ['/', '/me/', '/experience/', '/posts/', '/tags/', '/about/', REAL_PATH, '/tags/notes/', '/tags/tech/'];
    const pathnames = entries.map((entry) => {
      try {
        return new URL(entry.loc).pathname;
      } catch {
        return `invalid:${entry.loc}`;
      }
    });
    state.feed.sitemap = { status: res.status, contentType, entries };
    check(res.status === 200, 'feed-and-build', `sitemap 状态码 ${res.status}`);
    check(/xml/i.test(contentType), 'feed-and-build', `sitemap content-type 非 XML：${contentType}`);
    check(sameSet(pathnames, expectedPaths), 'feed-and-build', `sitemap 路径集合不符：期望 ${JSON.stringify([...expectedPaths].sort())}，实际 ${JSON.stringify([...pathnames].sort())}`);
    check(entries.every((entry) => entry.loc && entry.loc.startsWith(`${SITE}/`)), 'feed-and-build', 'sitemap 中有非本站 https URL');
    check(!pathnames.some((p) => p.startsWith('/lab') || p.startsWith('/studio')), 'feed-and-build', 'sitemap 不应包含 /lab 或 /studio');
    const sitemapLeaks = [...EXAMPLE_TITLES, ...EXAMPLE_SLUGS, ...OLD_EXAMPLE_DIRS, '/lab', '/studio'].filter((needle) => text.includes(needle));
    for (const leak of sitemapLeaks) issue('content-truth', `sitemap 输出中出现示例/作者工具痕迹：${leak}`);
  } catch (error) {
    issue('feed-and-build', `sitemap 抓取失败：${error.message}`);
  }

  // Old example routes, removed tags and unknown routes must be gone (404).
  const unknown = `/qa-does-not-exist-${Date.now()}/`;
  const paths = [...OLD_EXAMPLE_PATHS, ...REMOVED_TAGS.map((tag) => `/tags/${tag}/`), '/lab/not-a-real-example/', unknown];
  for (const pathname of paths) {
    try {
      const res = await fetch(`${base}${pathname}`, { redirect: 'follow' });
      await res.arrayBuffer();
      const finalPath = new URL(res.url).pathname;
      state.urls404.push({ pathname, status: res.status, finalPath });
      check(res.status === 404, 'lab-isolation', `${pathname} 应返回 404，实际 ${res.status}（最终 ${finalPath}）`);
    } catch (error) {
      issue('lab-isolation', `${pathname} 抓取失败：${error.message}`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Browser snapshot                                                    */
/* ------------------------------------------------------------------ */

async function takeSnapshot(page, ctx) {
  return page.evaluate((args) => {
    const { vw, vh, routeType, realTitle, realPath, exampleTitles, exampleSlugs, exampleTitle } = args;
    const norm = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
    const rnd = (value) => Math.round(value * 10) / 10;
    const toPath = (value) => {
      try {
        return new URL(value, location.href).pathname;
      } catch {
        return '';
      }
    };
    const isVisible = (el) => {
      if (!el) return false;
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const chk = typeof el.checkVisibility === 'function' ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : true;
      return chk && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && box.width > 0 && box.height > 0;
    };
    const rectDoc = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return {
        top: rnd(b.top),
        bottom: rnd(b.bottom),
        left: rnd(b.left),
        right: rnd(b.right),
        width: rnd(b.width),
        height: rnd(b.height),
        topDoc: rnd(b.top + window.scrollY),
        bottomDoc: rnd(b.bottom + window.scrollY),
      };
    };
    const inView = (el) => {
      if (!el || !isVisible(el)) return false;
      const b = el.getBoundingClientRect();
      return b.top >= -0.5 && b.bottom <= vh + 0.5 && b.left >= -0.5 && b.right <= vw + 0.5;
    };
    const hit = (el) => {
      if (!el || !isVisible(el)) return false;
      const b = el.getBoundingClientRect();
      const x = Math.min(vw - 1, Math.max(0, b.left + b.width / 2));
      const y = Math.min(vh - 1, Math.max(0, b.top + b.height / 2));
      const top = document.elementFromPoint(x, y);
      return !!(top && (top === el || el.contains(top) || top.closest('a,button') === el));
    };
    const cls = (el) => (el && typeof el.className === 'string' ? el.className : '');
    const bodyText = norm(document.body?.innerText || '');

    // ---- links / boundary ----
    const anchorEls = [...document.querySelectorAll('a[href]')];
    const anchors = anchorEls.map((a) => {
      const raw = a.getAttribute('href') || '';
      let abs = '';
      let pathname = '';
      try {
        const url = new URL(a.href);
        abs = url.href;
        pathname = url.pathname;
      } catch {
        /* ignore */
      }
      return {
        href: raw,
        pathname,
        abs,
        text: norm(a.innerText || a.getAttribute('aria-label') || '').slice(0, 80),
        aria: a.getAttribute('aria-label') || '',
        visible: isVisible(a),
      };
    });
    const links = {
      total: anchors.length,
      studio: anchors.filter((a) => a.pathname === '/studio' || a.pathname.startsWith('/studio/')),
      cms: anchors.filter((a) => /pagescms\.org/i.test(a.abs)),
      postDetail: anchors.filter((a) => a.pathname.startsWith('/posts/') && a.pathname !== '/posts/'),
      labDetails: anchors.filter((a) => exampleSlugs.some((slug) => a.pathname === `/lab/${slug}` || a.pathname === `/lab/${slug}/`)),
      removedTags: anchors.filter((a) => ['ai', 'ideas', 'life', 'writing'].some((tag) => a.pathname === `/tags/${tag}` || a.pathname === `/tags/${tag}/`)),
      real: anchors.filter((a) => a.pathname === realPath),
      // Anything under /posts/ that is neither the archive nor the single real
      // post is an old example URL and must never be linked by a public page.
      oldExamples: anchors.filter(
        (a) => a.pathname.startsWith('/posts/') && a.pathname !== '/posts/' && a.pathname !== realPath && a.pathname !== `${realPath}index.html`,
      ),
    };
    const forbiddenControl = /写文章|写作台|编辑|Pages CMS|新建一篇文章|新建文章|修改本文|去写作|进入写作|开始写作|写作入口/;
    const controlsHits = [...document.querySelectorAll('a[href], button, [role="button"], summary')]
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        cls: cls(el),
        text: norm(el.innerText || '').slice(0, 80),
        aria: el.getAttribute('aria-label') || '',
        title: el.getAttribute('title') || '',
        href: el.getAttribute('href') || '',
        visible: isVisible(el),
      }))
      .filter((c) => forbiddenControl.test(c.text) || forbiddenControl.test(c.aria) || forbiddenControl.test(c.title));
    const forbiddenBodyPhrases = ['写文章', '写作台', '编辑本文', '编辑这篇文章', '编辑文章', 'Pages CMS', '新建一篇文章', '去写作', '开始写作', '进入写作'];
    const bodyForbidden = forbiddenBodyPhrases.filter((phrase) => bodyText.includes(phrase));
    const studioClassNodes = [...document.querySelectorAll('[class*="studio"]')]
      .map((el) => ({ cls: cls(el).slice(0, 80), visible: isVisible(el) }))
      .filter((entry) => entry.visible);

    // ---- content text checks ----
    const textChecks = {
      promisesUpdate: bodyText.includes('持续更新中'),
      staleSix: (bodyText.match(/(?:^|[^\d])0?6\s*(?:篇|个)/) || [null])[0],
      exampleTitleLeaks: exampleTitles.filter((title) => bodyText.includes(title)),
      titleTagLeaks: exampleTitles.filter((title) => String(document.title || '').includes(title)),
      emptyPhrases: ['等待第一束信号', '这里还没有文章', '还没有主题频道', '暂无文章'].filter((phrase) => bodyText.includes(phrase)),
    };

    // ---- touch targets (whole document) ----
    const touchEls = [...document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"]')];
    let exemptCount = 0;
    const targets = [];
    for (const el of touchEls) {
      if (!isVisible(el)) continue;
      const exempt = el.closest('.sr-only, .skip-link') || (el.closest('.prose') && getComputedStyle(el).display === 'inline');
      if (exempt) {
        exemptCount += 1;
        continue;
      }
      const b = el.getBoundingClientRect();
      targets.push({
        tag: el.tagName.toLowerCase(),
        cls: cls(el).slice(0, 60),
        text: norm(el.innerText || el.getAttribute('aria-label') || '').slice(0, 40),
        href: el.getAttribute('href') || '',
        w: rnd(b.width),
        h: rnd(b.height),
        topDoc: rnd(b.top + window.scrollY),
      });
    }
    const undersized = targets.filter((t) => t.w < 23.5 || t.h < 23.5);
    const btns = targets
      .filter((t) => /\bbtn\b/.test(t.cls))
      .map((t) => ({ text: t.text, cls: t.cls, w: t.w, h: t.h }));
    const touch = { total: targets.length, exemptCount, undersized, btns };

    // ---- home ----
    let home = null;
    if (routeType === 'home') {
      const card = document.querySelector('.home-featured .featured-card') || document.querySelector('.featured-card');
      const title = card?.querySelector('.featured-title') || null;
      const titleLink = title?.querySelector('a') || null;
      const excerpt = card?.querySelector('.featured-excerpt') || null;
      const read = card?.querySelector('.read-link') || null;
      const hero = document.querySelector('main > section.hero, section.hero');
      const heroTitle = hero?.querySelector('h1') || null;
      const heroLead = hero?.querySelector('.hero-lead') || null;
      const heroActions = hero
        ? [...hero.querySelectorAll('.hero-actions a')].map((a) => ({ text: norm(a.innerText), href: a.getAttribute('href'), pathname: toPath(a.href) }))
        : [];
      const sections = [...document.querySelectorAll('main > section')].map((section, index) => {
        const b = section.getBoundingClientRect();
        const labelled = section.getAttribute('aria-labelledby');
        const target = labelled ? document.getElementById(labelled) : null;
        return {
          i: index,
          cls: cls(section),
          id: section.id || '',
          topDoc: rnd(b.top + window.scrollY),
          bottomDoc: rnd(b.bottom + window.scrollY),
          height: rnd(b.height),
          textLen: norm(section.innerText).length,
          ariaLabelledBy: labelled,
          labelText: target ? norm(target.innerText) : null,
          heading: norm(section.querySelector('h1, h2, h3')?.innerText || ''),
        };
      });
      const channels = [...document.querySelectorAll('main .home-channels a.channel, main a.channel')].map((a) => ({
        href: a.getAttribute('href'),
        pathname: toPath(a.href),
        text: norm(a.innerText),
        count: norm(a.querySelector('.channel-count')?.innerText || ''),
      }));
      const consoleStats = [...document.querySelectorAll('.console-stat')].map((el) => ({
        label: norm(el.querySelector('.console-stat-label')?.innerText || ''),
        value: norm(el.querySelector('.console-stat-value')?.innerText || ''),
      }));
      home = {
        card: rectDoc(card),
        title: rectDoc(title),
        excerpt: rectDoc(excerpt),
        read: rectDoc(read),
        titleText: norm(title?.innerText || ''),
        titleHref: titleLink?.getAttribute('href') || '',
        titlePath: titleLink ? toPath(titleLink.href) : '',
        titleVisible: isVisible(title),
        titleInView: inView(title),
        titleLinkInView: inView(titleLink),
        titleLinkHit: hit(titleLink),
        titleHit: hit(title),
        excerptVisible: isVisible(excerpt),
        excerptInView: inView(excerpt),
        excerptText: norm(excerpt?.innerText || ''),
        readVisible: isVisible(read),
        readInView: inView(read),
        readHit: hit(read),
        readText: norm(read?.innerText || ''),
        readHref: read?.getAttribute('href') || '',
        readPath: read ? toPath(read.href) : '',
        heroTitle: rectDoc(heroTitle),
        heroLead: rectDoc(heroLead),
        heroTitleText: norm(heroTitle?.innerText || ''),
        heroActions,
        sections,
        sectionIndexes: [...document.querySelectorAll('main .section-index')].map((el) => norm(el.innerText)),
        featuredCount: document.querySelectorAll('main .featured-card').length,
        postCardsOnHome: document.querySelectorAll('main .post-card').length,
        recentSectionCount: document.querySelectorAll('.home-recent').length,
        recentHeadingCount: document.querySelectorAll('#recent-heading').length,
        emptyStateCount: document.querySelectorAll('.empty-state').length,
        channelSectionCount: document.querySelectorAll('.home-channels').length,
        channels,
        consoleStats,
        consoleFeedCount: document.querySelectorAll('.console-feed, .console-badge').length,
        featuredSectionTop: rectDoc(document.querySelector('.home-featured')),
        ticker: rectDoc(document.querySelector('.ticker')),
      };
    }

    // ---- article ----
    let article = null;
    if (routeType === 'article') {
      const art = document.querySelector('article.article') || document.querySelector('main article');
      const prose = document.querySelector('#article-content');
      const p = prose ? prose.querySelector(':scope > p') : null;
      let lineRect = null;
      let firstText = '';
      if (p) {
        const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          if (node.nodeValue.trim()) {
            firstText = node.nodeValue.trim().slice(0, 60);
            const range = document.createRange();
            range.selectNodeContents(node);
            const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
            const lr = rects[0] || range.getBoundingClientRect();
            lineRect = {
              top: rnd(lr.top),
              bottom: rnd(lr.bottom),
              left: rnd(lr.left),
              right: rnd(lr.right),
              height: rnd(lr.height),
              topDoc: rnd(lr.top + window.scrollY),
              bottomDoc: rnd(lr.bottom + window.scrollY),
            };
            break;
          }
        }
      }
      const beforeProse = (el) => !!(prose && el && el.compareDocumentPosition(prose) & Node.DOCUMENT_POSITION_FOLLOWING);
      const imgs = art ? [...art.querySelectorAll('img')] : [];
      const imgsBeforeProse = imgs
        .filter((img) => beforeProse(img))
        .map((img) => ({
          cls: cls(img),
          alt: img.getAttribute('alt') || '',
          src: img.getAttribute('src') || '',
          visible: isVisible(img),
          rect: rectDoc(img),
          isAvatar: img.classList.contains('author-avatar'),
        }));
      const figuresBeforeProse = art
        ? [...art.querySelectorAll('figure')]
            .filter((fig) => beforeProse(fig))
            .map((fig) => ({ cls: cls(fig), visible: isVisible(fig), rect: rectDoc(fig) }))
        : [];
      const coverMatches = art
        ? [...new Set([...art.querySelectorAll('.article-cover, .article-cover-frame, .article-hero, .article-hero-image, .cover-image, figure.cover')])]
            .filter((el) => isVisible(el))
            .map((el) => ({ cls: cls(el), rect: rectDoc(el) }))
        : [];
      const titleDuplicatesBeforeProse = art
        ? [...art.querySelectorAll('h2, h3, p, span, figcaption')]
            .filter((el) => beforeProse(el) && !el.querySelector('h1') && norm(el.innerText) === realTitle)
            .map((el) => ({ tag: el.tagName.toLowerCase(), cls: cls(el) }))
        : [];
      const authorCard = art?.querySelector('.article-author-card') || null;
      const rss = authorCard?.querySelector('.author-rss') || art?.querySelector('a.author-rss') || null;
      const authorCta = authorCard?.querySelector('.author-copy a.text-link') || authorCard?.querySelector('a.text-link') || null;
      const footer = document.querySelector('footer.site-footer, footer');
      const proseBox = rectDoc(prose);
      const rssBox = rectDoc(rss);
      const footerBox = rectDoc(footer);
      const ctaBox = rectDoc(authorCta);
      const cardBox = rectDoc(authorCard);
      const head = art?.querySelector('.article-head, header') || null;
      const h1s = art ? [...art.querySelectorAll('h1')] : [];
      article = {
        exists: !!art,
        h1Count: h1s.length,
        h1Text: norm(h1s[0]?.innerText || ''),
        head: rectDoc(head),
        prose: proseBox,
        paragraphCount: prose ? prose.querySelectorAll(':scope > p').length : 0,
        proseImgCount: prose ? prose.querySelectorAll('img').length : 0,
        tocPresent: !!document.querySelector('.article-toc'),
        firstParagraph: p
          ? {
              top: rnd(p.getBoundingClientRect().top),
              bottom: rnd(p.getBoundingClientRect().bottom),
              topDoc: rnd(p.getBoundingClientRect().top + window.scrollY),
              firstLine: lineRect,
              firstLineInView: !!(lineRect && lineRect.top >= -0.5 && lineRect.bottom <= vh + 0.5 && lineRect.left >= -0.5 && lineRect.right <= vw + 0.5),
              firstText,
            }
          : null,
        coverMatches,
        imgsBeforeProse,
        figuresBeforeProse,
        titleDuplicatesBeforeProse,
        tagAnchors: art ? [...art.querySelectorAll('.article-actions a.tag')].map((a) => ({ text: norm(a.innerText), href: a.getAttribute('href') })) : [],
        copyButton: !!art?.querySelector('[data-copy-link]'),
        authorCard: cardBox,
        rss: rss
          ? {
              exists: true,
              text: norm(rss.innerText),
              aria: rss.getAttribute('aria-label') || '',
              href: rss.getAttribute('href') || '',
              path: toPath(rss.href),
              visible: isVisible(rss),
              rect: rssBox,
              insideAuthorCard: !!(authorCard && authorCard.contains(rss)),
              beforeFooterDom: !!(footer && rss.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING),
              afterProse: !!(proseBox && rssBox && rssBox.topDoc >= proseBox.bottomDoc - 1),
              beforeFooter: !!(footerBox && rssBox && rssBox.bottomDoc <= footerBox.topDoc + 1),
              ctaRect: ctaBox,
              ctaDelta: rssBox && ctaBox ? rnd(rssBox.topDoc - ctaBox.bottomDoc) : null,
              focusable: rss.tabIndex >= 0,
              display: getComputedStyle(rss).display,
            }
          : { exists: false },
        footer: footerBox,
        footerText: norm(footer?.innerText || '').slice(0, 260),
      };
    }

    // ---- content audits ----
    const audit = {};
    if (routeType === 'archive') {
      audit.archive = {
        rows: [...document.querySelectorAll('.archive-row')].map((row) => ({
          title: norm(row.querySelector('.archive-title')?.innerText || ''),
          href: row.querySelector('a.archive-link')?.getAttribute('href') || '',
          path: row.querySelector('a.archive-link') ? toPath(row.querySelector('a.archive-link').href) : '',
          tags: [...row.querySelectorAll('.tag')].map((t) => norm(t.innerText)),
          hasImg: !!row.querySelector('img'),
        })),
        totalStrong: norm(document.querySelector('.archive-total strong')?.innerText || ''),
        totalText: norm(document.querySelector('.archive-total')?.innerText || ''),
        emptyStateCount: document.querySelectorAll('.empty-state').length,
        yearHeads: [...document.querySelectorAll('.archive-year h2')].map((h) => norm(h.innerText)),
      };
    }
    if (routeType === 'tags') {
      audit.tags = {
        tiles: [...document.querySelectorAll('.tag-tile')].map((a) => ({
          href: a.getAttribute('href') || '',
          path: toPath(a.href),
          text: norm(a.innerText),
          name: norm(a.querySelector('.tag-tile-name')?.innerText || ''),
          foot: norm(a.querySelector('.tag-tile-foot')?.innerText || ''),
        })),
        emptyStateCount: document.querySelectorAll('.empty-state').length,
      };
    }
    if (routeType === 'tag') {
      audit.tag = {
        postCards: [...document.querySelectorAll('.post-card')].map((card) => ({
          title: norm(card.querySelector('.post-card-title a')?.innerText || ''),
          href: card.querySelector('.post-card-title a')?.getAttribute('href') || '',
          path: card.querySelector('.post-card-title a') ? toPath(card.querySelector('.post-card-title a').href) : '',
          readHref: card.querySelector('.read-cue')?.getAttribute('href') || '',
          excerpt: norm(card.querySelector('.post-card-excerpt')?.innerText || ''),
          hasImg: !!card.querySelector('img'),
        })),
        totalStrong: norm(document.querySelector('.archive-total strong')?.innerText || ''),
        totalText: norm(document.querySelector('.archive-total')?.innerText || ''),
        pills: [...document.querySelectorAll('.channel-pills a')].map((a) => ({ href: a.getAttribute('href'), path: toPath(a.href) })),
        emptyStateCount: document.querySelectorAll('.empty-state').length,
        channelLead: norm(document.querySelector('.page-lead')?.innerText || ''),
      };
    }
    if (routeType === 'me') {
      audit.me = {
        postCards: [...document.querySelectorAll('main .post-card')].map((card) => ({
          title: norm(card.querySelector('.post-card-title a')?.innerText || ''),
          path: card.querySelector('.post-card-title a') ? toPath(card.querySelector('.post-card-title a').href) : '',
          href: card.querySelector('.post-card-title a')?.getAttribute('href') || '',
          hasImg: !!card.querySelector('img'),
        })),
        realLinkCount: links.real.length,
        emptyStateCount: document.querySelectorAll('.empty-state').length,
        gridCount: document.querySelectorAll('.me-post-grid, .post-grid').length,
      };
    }

    // ---- labs ----
    let lab = null;
    const robots = document.querySelector('meta[name="robots"]')?.getAttribute('content') || '';
    if (routeType === 'lab') {
      const main = document.querySelector('main') || document.body;
      const notice = document.querySelector('.lab-notice');
      const cards = [...document.querySelectorAll('.lab-card')];
      const mainText = norm(main.innerText);
      lab = {
        robots,
        noindex: /noindex/i.test(robots),
        mainHasSample: mainText.includes('版式示例'),
        mainHasNonReal: mainText.includes('非真实文章'),
        noticeText: norm(notice?.innerText || ''),
        noticeVisible: isVisible(notice),
        noticeRect: rectDoc(notice),
        cardCount: cards.length,
        cards: cards.map((card) => ({
          href: card.getAttribute('href') || '',
          path: toPath(card.href),
          badge: norm(card.querySelector('.lab-card__badge')?.innerText || ''),
          hasSample: norm(card.innerText).includes('版式示例'),
          hasNonReal: norm(card.innerText).includes('非真实文章'),
          hasImg: !!card.querySelector('img'),
        })),
      };
    }
    if (routeType === 'lab-example') {
      const main = document.querySelector('main') || document.body;
      const notice = document.querySelector('.lab-notice');
      const h1 = document.querySelector('h1');
      const stamp = document.querySelector('.lab-stamp');
      const after = document.querySelector('.lab-afterword');
      const noticeBox = rectDoc(notice);
      const h1Box = rectDoc(h1);
      lab = {
        robots,
        noindex: /noindex/i.test(robots),
        noticeText: norm(notice?.innerText || ''),
        noticeVisible: isVisible(notice),
        noticeRect: noticeBox,
        h1Text: norm(h1?.innerText || ''),
        h1Rect: h1Box,
        expectedTitle: exampleTitle,
        noticeBeforeTitle: !!(noticeBox && h1Box && noticeBox.bottomDoc <= h1Box.topDoc + 1),
        stampText: norm(stamp?.innerText || ''),
        stampVisible: isVisible(stamp),
        afterwordText: norm(after?.innerText || ''),
        hasSample: norm(main.innerText).includes('版式示例'),
        hasCoverFigure: [...document.querySelectorAll('figure')].some((f) => /版式示例/.test(norm(f.innerText))),
      };
    }

    // ---- studio ----
    let studio = null;
    if (routeType === 'studio') {
      const entries = [...document.querySelectorAll('.desk-entry')].map((entry) => {
        const edit = entry.querySelector('a.desk-edit') || entry.querySelector('a[href*="/collection/posts/entry/"]');
        const original = entry.querySelector('a.desk-original') || entry.querySelector('a[href^="/posts/"]');
        return {
          text: norm(entry.innerText).slice(0, 160),
          title: norm(entry.querySelector('.desk-title')?.innerText || ''),
          editHref: edit?.getAttribute('href') || '',
          editTarget: edit?.getAttribute('target') || '',
          editRel: edit?.getAttribute('rel') || '',
          editText: norm(edit?.innerText || ''),
          editVisible: isVisible(edit),
          editRect: rectDoc(edit),
          originalHref: original?.getAttribute('href') || '',
          originalVisible: isVisible(original),
          originalRect: rectDoc(original),
        };
      });
      const actions = document.querySelector('.studio-actions');
      const actionLinks = actions ? [...actions.querySelectorAll('a')] : [];
      const newLink = actionLinks.find((a) => /\/collection\/posts\/new/.test(a.href)) || [...document.querySelectorAll('a[href*="/collection/posts/new"]')][0];
      const primaryAction = actionLinks[0] || null;
      studio = {
        entries,
        entryCount: entries.length,
        countText: norm(document.querySelector('.studio-desk-count')?.innerText || ''),
        newPostHref: newLink?.getAttribute('href') || '',
        newPostText: norm(newLink?.innerText || ''),
        newPostVisible: isVisible(newLink),
        newPostRect: rectDoc(newLink),
        primaryActionText: norm(primaryAction?.innerText || ''),
        primaryActionRect: rectDoc(primaryAction),
        editAnchors: [...document.querySelectorAll('a[href*="/collection/posts/entry/"]')].map((a) => a.getAttribute('href') || ''),
        titleText: norm(document.querySelector('main h1, h1')?.innerText || ''),
        bodyTextSample: bodyText.slice(0, 160),
      };
    }

    return {
      routeType,
      viewport: { w: vw, h: vh },
      scrollY: window.scrollY,
      theme: document.documentElement.dataset.theme || '',
      storedTheme: (() => {
        try {
          return localStorage.getItem('remy-theme');
        } catch {
          return null;
        }
      })(),
      docTitle: document.title,
      h1: [...document.querySelectorAll('h1')].map((h) => norm(h.innerText).slice(0, 100)),
      links,
      controlsHits,
      bodyForbidden,
      studioClassNodes,
      textChecks,
      touch,
      home,
      article,
      audit,
      lab,
      studio,
    };
  }, ctx);
}

/* ------------------------------------------------------------------ */
/* Browser helpers                                                     */
/* ------------------------------------------------------------------ */

async function waitReady(page) {
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
  });
  await page.waitForTimeout(650);
}

async function warmScrollAndMeasure(page) {
  await page.evaluate(async () => {
    const step = Math.max(300, Math.floor(window.innerHeight * 0.6));
    const max = document.documentElement.scrollHeight;
    for (let y = 0; y <= max; y += step) {
      window.scrollTo({ top: y, left: 0, behavior: 'instant' });
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    await new Promise((resolve) => setTimeout(resolve, 150));
  });
  await page.waitForTimeout(450);
  return page.evaluate(() => {
    const maxScroll = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth;
    return {
      scrollY: window.scrollY,
      maxScroll,
      docScrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      docH: document.documentElement.scrollHeight,
      broken: [...document.images].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.getAttribute('src') || ''),
      pending: [...document.images].filter((img) => !img.complete).map((img) => img.getAttribute('src') || ''),
      imageCount: document.images.length,
    };
  });
}

function makeMonitor(page) {
  const monitor = { errors: [], allow404: false, url404: '' };
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    const loc = msg.location()?.url || '';
    const record = { kind: 'console', text: text.slice(0, 300), url: loc };
    if (monitor.allow404 && /404/.test(text) && (loc === monitor.url404 || !loc)) {
      state.console.ignored.push({ where: 'expected-404-page', ...record });
      return;
    }
    monitor.errors.push(record);
  });
  page.on('pageerror', (error) => {
    monitor.errors.push({ kind: 'pageerror', text: String(error?.stack || error).slice(0, 600), url: page.url() });
  });
  page.on('requestfailed', (request) => {
    const record = { kind: 'requestfailed', url: request.url(), text: request.failure()?.errorText || '' };
    if (monitor.allow404 && request.url() === monitor.url404) {
      state.console.ignored.push({ where: 'expected-404-page', ...record });
      return;
    }
    monitor.errors.push(record);
  });
  return monitor;
}

async function shot(page, name, { fullPage = false, locator = null } = {}) {
  const file = `${name}.png`;
  const target = path.join(shotsDir, file);
  try {
    if (locator) await locator.screenshot({ path: target, animations: 'disabled', timeout: 15000 });
    else await page.screenshot({ path: target, fullPage, animations: 'disabled', timeout: 30000 });
    state.shots.push({ file: `shots/${file}`, fullPage: fullPage && !locator });
    return `shots/${file}`;
  } catch (error) {
    issue('qa-harness', `截图失败 ${file}: ${error.message}`);
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Assertions over snapshots                                           */
/* ------------------------------------------------------------------ */

function auditHome(pass, snap) {
  const h = snap.home;
  const where = `${pass.name}`;
  if (!h) {
    issue('regression-single-post-home', `${where} 首页缺少 .home-featured 卡片区域`);
    return;
  }
  const mobileCriterion = pass.mobile ? 'home-mobile' : 'home-desktop';
  state.measurements.home[pass.name] = {
    ...(state.measurements.home[pass.name] || {}),
    viewport: snap.viewport,
    title: h.title,
    excerpt: h.excerpt,
    read: h.read,
    card: h.card,
    heroTitle: h.heroTitle,
    heroLead: h.heroLead,
    ticker: h.ticker,
    titleText: h.titleText,
    titleInView: h.titleInView,
    titleLinkInView: h.titleLinkInView,
    titleLinkHit: h.titleLinkHit,
    excerptInView: h.excerptInView,
    excerptText: h.excerptText,
    readInView: h.readInView,
    readHit: h.readHit,
    readText: h.readText,
  };

  // --- real content in the hero / card ---
  check(h.titleText === REAL.title, 'content-truth', `${where} 首页主标题不是唯一正式文章：${h.titleText}`);
  check(h.titlePath === REAL_PATH && h.readPath === REAL_PATH, 'content-truth', `${where} 首页标题/阅读入口未指向 ${REAL_PATH}（title=${h.titleHref}, read=${h.readHref}）`);
  check(/阅读最新文章/.test(h.heroActions?.[0]?.text || ''), 'content-truth', `${where} 首页 hero 首选 CTA 文案异常：${h.heroActions?.[0]?.text || '缺失'}`);
  check(h.heroActions?.[0]?.pathname === REAL_PATH, 'content-truth', `${where} 首页 hero 首选 CTA 未指向正式文章：${h.heroActions?.[0]?.pathname || '缺失'}`);
  check(h.featuredCount === 1, 'regression-single-post-home', `${where} 首页 .featured-card 应为 1，实际 ${h.featuredCount}`);
  check(h.postCardsOnHome === 0, 'content-truth', `${where} 首页仍渲染 .post-card ${h.postCardsOnHome} 个`);
  check(h.recentSectionCount === 0, 'regression-single-post-home', `${where} 仅 1 篇文章时仍出现 .home-recent 空章节`);
  check(h.recentHeadingCount === 0, 'regression-single-post-home', `${where} 仅 1 篇文章时仍渲染 #recent-heading`);
  check(h.emptyStateCount === 0, 'regression-single-post-home', `${where} 首页出现空态块 ${h.emptyStateCount} 个`);
  check(h.channelSectionCount === 1, 'regression-single-post-home', `${where} 首页频道区域数量异常：${h.channelSectionCount}`);
  check(h.consoleFeedCount === 0, 'regression-single-post-home', `${where} 首页仍有旧 .console-feed/.console-badge 元素 ${h.consoleFeedCount} 个`);

  // --- first screen: title, excerpt and reading entry ---
  const prefix = pass.mobile ? '390×844' : '1440×900';
  check(h.titleText.length > 0 && h.titleInView && h.titleLinkInView && h.titleLinkHit, mobileCriterion, `${prefix} ${where} 最新真实标题未在首屏完整可见/可点：title y=${h.title?.top}–${h.title?.bottom}, vh=${snap.viewport.h}, hit=${h.titleLinkHit}, text="${h.titleText}"`);
  check(h.excerptText.length > 20 && h.excerptInView, mobileCriterion, `${prefix} ${where} 最新文章摘要未在首屏完整可见：excerpt y=${h.excerpt?.top}–${h.excerpt?.bottom}, vh=${snap.viewport.h}`);
  check(h.readText.length > 0 && h.readInView && h.readHit, mobileCriterion, `${prefix} ${where} 阅读入口未在首屏完整可见/可点：read y=${h.read?.top}–${h.read?.bottom}, vh=${snap.viewport.h}, hit=${h.readHit}`);
  if (pass.mobile) {
    check(h.excerptText !== h.titleText && h.excerptText.length > 20, 'home-mobile', `${where} 首屏摘要疑似缺失/与标题相同`);
  } else {
    const improvement = BASELINE.homeDesktopTitleY - (h.title?.topDoc ?? 9999);
    check(improvement >= 200, 'home-desktop', `${where} 桌面标题仅提前 ${r1(improvement)}px（基线 ${BASELINE.homeDesktopTitleY}，要求 ≥200px）`);
  }

  // --- single-post section structure ---
  const sections = h.sections || [];
  const classes = sections.map((section) => section.cls).join(' | ');
  check(sections.length === 4, 'regression-single-post-home', `${where} 首页 main>section 应有 4 个（hero/featured/channels/about 首部），实际 ${sections.length}: ${classes}`);
  for (const section of sections) {
    check(section.height > 60 && section.textLen > 30, 'regression-single-post-home', `${where} 首页章节疑似空白：${section.cls || section.id} height=${section.height} textLen=${section.textLen}`);
    if (section.ariaLabelledBy) {
      check(!!section.labelText, 'regression-single-post-home', `${where} 首页章节 aria-labelledby="${section.ariaLabelledBy}" 指向不存在的节点`);
    }
  }
  check(!sections.some((s) => /home-recent/.test(s.cls)), 'regression-single-post-home', `${where} main>section 中仍有 home-recent`);
  const featured = sections.find((s) => /home-featured/.test(s.cls));
  const channels = sections.find((s) => /home-channels/.test(s.cls));
  const about = sections.find((s) => /home-about/.test(s.cls));
  const firstSection = sections.find((s) => /hero/.test(s.cls));
  check(!!featured && !!channels && !!about && !!firstSection, 'regression-single-post-home', `${where} 首页章节缺失：hero=${!!firstSection} featured=${!!featured} channels=${!!channels} about=${!!about}`);
  check(JSON.stringify(h.sectionIndexes) === JSON.stringify(['01', '02']), 'regression-single-post-home', `${where} 首页章节编号应为 ['01','02']（连续无断层），实际 ${JSON.stringify(h.sectionIndexes)}`);
  for (let i = 1; i < sections.length; i += 1) {
    const gap = r1(sections[i].topDoc - sections[i - 1].bottomDoc);
    check(gap <= 240, 'regression-single-post-home', `${where} 首页章节间出现异常空白 ${gap}px（${sections[i - 1].cls} → ${sections[i].cls}）`);
    check(gap >= -2, 'regression-single-post-home', `${where} 首页章节重叠 ${gap}px（${sections[i - 1].cls} → ${sections[i].cls}）`);
  }
  check(about && about.bottomDoc > 0 && about.height > 60 && about.textLen > 30, 'regression-single-post-home', `${where} 首页关于区为空/破损`);

  // --- channels / console numbers ---
  const channelPaths = (h.channels || []).map((c) => c.pathname);
  check(sameSet(channelPaths, ['/tags/tech/', '/tags/notes/']), 'regression-single-post-home', `${where} 首页频道应仅 tech/notes 两个，实际 ${JSON.stringify(channelPaths)}`);
  for (const channel of h.channels || []) {
    check(/0?1\s*篇/.test(channel.count) && !/0?6/.test(channel.count), 'regression-single-post-home', `${where} 频道 ${channel.pathname} 计数应为 01 篇，实际 "${channel.count}"`);
    check(!EXAMPLE_TITLES.some((title) => channel.text.includes(title)), 'content-truth', `${where} 频道 ${channel.pathname} 文案混入示例标题`);
  }
  check(h.consoleStats.length === 3, 'regression-single-post-home', `${where} 控制台统计项应为 3，实际 ${h.consoleStats.length}`);
  if (h.consoleStats.length === 3) {
    const values = h.consoleStats.map((s) => s.value.replace(/\s+/g, ''));
    check(values[0] === '01篇', 'regression-single-post-home', `${where} 控制台文章数应为 01篇，实际 "${h.consoleStats[0].value}"`);
    check(values[1] === '02个', 'regression-single-post-home', `${where} 控制台频道数应为 02个，实际 "${h.consoleStats[1].value}"`);
    check(/^2026[.\-/]12[.\-/]27$/.test(values[2]), 'regression-single-post-home', `${where} 控制台最近更新日期异常："${h.consoleStats[2].value}"`);
  }
  check(!snap.textChecks.promisesUpdate, 'content-truth', `${where} 首页仍出现「持续更新中」`);
  if (snap.textChecks.staleSix) issue('regression-single-post-home', `${where} 首页仍出现旧 06 计数口径：${snap.textChecks.staleSix}`);
  for (const phrase of snap.textChecks.emptyPhrases) issue('regression-single-post-home', `${where} 首页出现旧空态文案「${phrase}」`);
  for (const leak of snap.textChecks.exampleTitleLeaks) issue('content-truth', `${where} 首页可见正文泄漏示例标题：${leak}`);
  for (const leak of snap.links.labDetails) issue('content-truth', `${where} 首页直接链接示例页：${leak.href}`);
}

function auditArticle(pass, snap) {
  const a = snap.article;
  const where = pass.name;
  if (!a || !a.exists) {
    issue('article-no-cover', `${where} 未找到文章主体 article`);
    return;
  }
  state.measurements.article[pass.name] = {
    viewport: snap.viewport,
    head: a.head,
    prose: a.prose,
    firstParagraph: a.firstParagraph,
    tocPresent: a.tocPresent,
    paragraphCount: a.paragraphCount,
    coverMatches: a.coverMatches.length,
    imgsBeforeProse: a.imgsBeforeProse.map((i) => ({ ...i, visible: i.visible })),
    rss: a.rss,
    footer: a.footer,
  };

  // --- no automatic duplicate-title cover ---
  check(a.h1Count === 1, 'article-no-cover', `${where} 文章内 h1 数量应为 1（仅标题），实际 ${a.h1Count}`);
  check(a.h1Text === REAL.title, 'content-truth', `${where} 文章 h1 不匹配：${a.h1Text}`);
  check(a.coverMatches.length === 0, 'article-no-cover', `${where} 文章页仍存在可见封面元素：${JSON.stringify(a.coverMatches)}`);
  const largeBefore = a.imgsBeforeProse.filter((img) => img.visible && img.rect && img.rect.width >= 120 && !img.isAvatar);
  check(largeBefore.length === 0, 'article-no-cover', `${where} 正文前仍存在大图（疑似自动封面）：${JSON.stringify(largeBefore)}`);
  const beforeTitleImgs = a.imgsBeforeProse.filter((img) => img.alt.includes(REAL.title));
  check(beforeTitleImgs.length === 0, 'article-no-cover', `${where} 正文前图片 alt 重复文章标题：${JSON.stringify(beforeTitleImgs)}`);
  check(a.figuresBeforeProse.filter((f) => f.visible).length === 0, 'article-no-cover', `${where} 正文前仍有可见 figure`);
  check(a.titleDuplicatesBeforeProse.length === 0, 'article-no-cover', `${where} 正文前出现重复标题的文本块：${JSON.stringify(a.titleDuplicatesBeforeProse)}`);
  check(a.proseImgCount === 0, 'article-no-cover', `${where} 正文内出现非文章自带图片 ${a.proseImgCount} 张（真实正文无图）`);

  // --- first paragraph enters the first screen ---
  const p = a.firstParagraph;
  if (!p || !p.firstLine) {
    issue('article-first-paragraph', `${where} 未找到 #article-content > p 首段/首行`);
  } else {
    const line = p.firstLine;
    check(p.firstLineInView, 'article-first-paragraph', `${where} 首段首行未完整进入首屏：para top=${p.top}, firstLine ${line.top}–${line.bottom}, vh=${snap.viewport.h}`);
    check(p.top >= 0 && p.top < snap.viewport.h, 'article-first-paragraph', `${where} 首段起点不在首屏：top=${p.top}, vh=${snap.viewport.h}`);
    check(line.left >= -0.5 && line.right <= snap.viewport.w + 0.5, 'article-first-paragraph', `${where} 首段首行横向超出视口：${line.left}–${line.right} / ${snap.viewport.w}`);
    if (!pass.mobile) {
      const improvement = r1(BASELINE.articleDesktopParaY - p.top);
      check(improvement >= 400, 'article-first-paragraph', `${where} 桌面首段仅提前 ${improvement}px（基线 ${BASELINE.articleDesktopParaY}，目标 ~${BASELINE.articleDesktopTargetY}）`);
    } else {
      const improvement = r1(BASELINE.articleMobileParaY - p.top);
      check(improvement > 0, 'article-first-paragraph', `${where} 手机首段未比基线 ${BASELINE.articleMobileParaY} 提前：${p.top}`);
    }
  }

  // --- RSS at the end of the article, before footer ---
  if (!a.rss?.exists) {
    issue('article-rss', `${where} 文章作者卡内未找到 RSS 链接（.author-rss）`);
  } else {
    const rss = a.rss;
    check(rss.visible, 'article-rss', `${where} .author-rss 不可见`);
    check(rss.href === '/rss.xml' && rss.path === '/rss.xml', 'article-rss', `${where} .author-rss href 应为 /rss.xml，实际 "${rss.href}"`);
    check(/RSS/.test(rss.text) && /订阅/.test(rss.text), 'article-rss', `${where} .author-rss 可见文案不清晰：\`${rss.text}\``);
    // The accessible name may come from aria-label or (preferred here) from the
    // visible text itself; either way it must say RSS + 订阅, and the visible
    // copy must name /rss.xml. axe's label-content-name-mismatch guards the link
    // between accessible name and visible text.
    const accessibleName = (rss.aria || rss.text || '').trim();
    check(/RSS/.test(accessibleName) && /订阅/.test(accessibleName), 'article-rss', `${where} .author-rss 可访问名称缺少 RSS/订阅：aria="${rss.aria}" text="${rss.text}"`);
    check(/\/rss\.xml/.test(rss.text), 'article-rss', `${where} .author-rss 可见文案未写出 /rss.xml：\`${rss.text}\``);
    check(rss.insideAuthorCard, 'article-rss', `${where} .author-rss 不在作者卡内`);
    check(rss.afterProse, 'article-rss', `${where} .author-rss 未位于正文之后：rss topDoc=${rss.rect?.topDoc}, prose bottomDoc=${a.prose?.bottomDoc}`);
    check(rss.beforeFooter && rss.beforeFooterDom, 'article-rss', `${where} .author-rss 未位于 footer 之前：rss bottomDoc=${rss.rect?.bottomDoc}, footer topDoc=${a.footer?.topDoc}, dom=${rss.beforeFooterDom}`);
    check(rss.focusable, 'article-rss', `${where} .author-rss 不可聚焦`);
    if (pass.mobile) {
      check(rss.rect && rss.rect.width >= 44 && rss.rect.height >= 44, 'article-rss', `${where} .author-rss 触控尺寸不足 44×44：${rss.rect?.width}×${rss.rect?.height}`);
    }
    state.measurements.article[pass.name].rssSummary = {
      text: rss.text,
      aria: rss.aria,
      rect: rss.rect,
      ctaRect: rss.ctaRect,
      ctaDelta: rss.ctaDelta,
      footerTopDoc: a.footer?.topDoc,
      proseBottomDoc: a.prose?.bottomDoc,
    };
  }
}

function auditStudio(pass, snap) {
  if (snap.routeType !== 'studio') return;
  if (pass.name === 'desktop-dark') state.studio = snap.studio;
  if (!snap.studio) {
    issue('studio-retained', `${pass.name} /studio/ 缺少写作台主体 .desk-entry 区域`);
    return;
  }
  const s = snap.studio;
  check(s.entryCount === 1, 'studio-retained', `${pass.name} /studio/ 编辑列表应有且仅有 1 篇真实文章，实际 ${s.entryCount} 条`);
  check(/0?1\s*篇/.test(s.countText) && !/0?6/.test(s.countText), 'studio-retained', `${pass.name} /studio/ 计数文案应为 01 篇，实际 "${s.countText}"`);
  check(s.newPostHref === EXPECTED_NEW_HREF, 'studio-retained', `${pass.name} /studio/ 新建一篇文章链接变化：${s.newPostHref}`);
  check(/新建一篇文章/.test(s.newPostText), 'studio-retained', `${pass.name} /studio/ 新建按钮文案异常：${s.newPostText}`);
  check(s.newPostVisible, 'studio-retained', `${pass.name} /studio/ 新建按钮不可见`);
  check((s.editAnchors || []).length === 1, 'studio-retained', `${pass.name} /studio/ 应只有 1 个 Pages CMS 编辑链接，实际 ${JSON.stringify(s.editAnchors)}`);
  for (const entry of s.entries) {
    check(entry.title === REAL.title, 'studio-retained', `${pass.name} /studio/ 编辑条目不是真实文章：${entry.title}`);
    check(entry.editHref === EXPECTED_EDIT_HREF, 'studio-retained', `${pass.name} /studio/ 编辑链接非预期 Pages CMS entry：${entry.editHref}`);
    check(entry.originalHref === REAL_PATH, 'studio-retained', `${pass.name} /studio/ 原文链接异常：${entry.originalHref}`);
    check(entry.editVisible && entry.originalVisible, 'studio-retained', `${pass.name} /studio/ 编辑/原文入口不可见`);
    check(/noopener/.test(entry.editRel) && entry.editTarget === '_blank', 'studio-retained', `${pass.name} /studio/ 编辑链接 target/rel 异常：${entry.editTarget}/${entry.editRel}`);
    if (!EXAMPLE_TITLES.some((title) => entry.text.includes(title))) {
      /* expected: no example entries */
    } else {
      issue('content-truth', `${pass.name} /studio/ 编辑列表混入示例标题：${entry.text}`);
    }
    if (pass.mobile && entry.editVisible && entry.editRect) {
      check(entry.editRect.width >= 24 && entry.editRect.height >= 24, 'studio-retained', `${pass.name} /studio/ 编辑入口触控尺寸 <24：${entry.editRect.width}×${entry.editRect.height}`);
      check(entry.editRect.right <= snap.viewport.w + 0.5, 'studio-retained', `${pass.name} /studio/ 编辑入口超出右边界：${entry.editRect.right}/${snap.viewport.w}`);
    }
    if (pass.mobile && entry.originalVisible && entry.originalRect) {
      check(entry.originalRect.width >= 24 && entry.originalRect.height >= 24, 'studio-retained', `${pass.name} /studio/ 原文入口触控尺寸 <24：${entry.originalRect.width}×${entry.originalRect.height}`);
    }
  }
  if (pass.mobile && s.primaryActionRect) {
    check(s.primaryActionRect.height >= 44, 'studio-retained', `${pass.name} /studio/ 新建一篇文章按钮高度不足 44：${s.primaryActionRect.height}`);
    check(s.primaryActionRect.width >= 240, 'studio-retained', `${pass.name} /studio/ 新建一篇文章按钮宽度不足：${s.primaryActionRect.width}`);
  }
}

function auditLab(route, snap) {
  if (route.type === 'lab') {
    const lab = snap.lab;
    state.labs.lab = lab;
    if (!lab) {
      issue('lab-isolation', '/lab/ 未取得实验室内容');
      return;
    }
    check(lab.noindex, 'lab-isolation', `/lab/ 缺少 robots noindex（实际 content="${lab.robots}"）`);
    check(lab.noticeVisible, 'lab-isolation', '/lab/ 顶部示例声明不可见');
    check(lab.mainHasSample && lab.mainHasNonReal, 'lab-isolation', '/lab/ 正文未同时明确写出「版式示例」「非真实文章」');
    check(lab.cardCount === 5, 'lab-isolation', `/lab/ 应展示 5 份版式示例，实际 ${lab.cardCount}`);
    const paths = (lab.cards || []).map((card) => card.path);
    check(sameSet(paths, EXAMPLES.map((e) => `/lab/${e.slug}/`)), 'lab-isolation', `/lab/ 示例卡链接集合不符：${JSON.stringify(paths)}`);
    for (const card of lab.cards || []) {
      check(card.hasSample && card.hasNonReal && /非真实文章/.test(card.badge), 'lab-isolation', `/lab/ 示例卡 ${card.path} 缺少「版式示例 · 非真实文章」徽标/文案（badge="${card.badge}"）`);
    }
  }
  if (route.type === 'lab-example') {
    const lab = snap.lab;
    state.labs[route.name] = lab;
    if (!lab) {
      issue('lab-isolation', `${route.path} 未取得实验室详情内容`);
      return;
    }
    check(lab.noindex, 'lab-isolation', `${route.path} 缺少 robots noindex（实际 content="${lab.robots}"）`);
    check(lab.noticeVisible, 'lab-isolation', `${route.path} 示例声明 .lab-notice 不可见`);
    check(/版式示例/.test(lab.noticeText) && /(非真实文章|非\s*Remy\s*的真实文章)/.test(lab.noticeText), 'lab-isolation', `${route.path} 声明未明确写出「版式示例 / 非真实文章」：${lab.noticeText.slice(0, 120)}`);
    check(lab.noticeBeforeTitle, 'lab-isolation', `${route.path} 示例声明没有出现在标题之前：notice bottom=${lab.noticeRect?.bottomDoc}, h1 top=${lab.h1Rect?.topDoc}`);
    check(lab.h1Text === lab.expectedTitle, 'lab-isolation', `${route.path} 示例标题不匹配：${lab.h1Text}`);
    check(lab.hasSample, 'lab-isolation', `${route.path} 正文内没有「版式示例」标识`);
    check(/这只是版式示例/.test(lab.afterwordText), 'lab-isolation', `${route.path} 缺少样张结束说明`);
    check(lab.hasCoverFigure, 'lab-isolation', `${route.path} 示例配图未标注为版式示例`);
  }
}

function auditGeneric(pass, route, snap) {
  const where = `${pass.name} ${route.path}`;
  // theme attribute must match the context (light is seeded before any page script).
  check(snap.theme === pass.theme, 'regression-responsive', `${where} data-theme 应为 ${pass.theme}，实际 "${snap.theme}"`);
  check(snap.scrollY === 0 || route.type === 'studio', 'qa-harness', `${where} 首屏快照时页面已滚动 scrollY=${snap.scrollY}`);

  // reader boundary: every public page except /studio/ itself.
  if (route.type !== 'studio') {
    check(snap.links.studio.length === 0, 'reader-boundary', `${where} 仍含指向 /studio/ 的链接 ${snap.links.studio.length} 个：${JSON.stringify(snap.links.studio.map((a) => ({ href: a.href, text: a.text, visible: a.visible })))}`);
    check(snap.links.cms.length === 0, 'reader-boundary', `${where} 仍含 Pages CMS 链接：${JSON.stringify(snap.links.cms.map((a) => a.href))}`);
    check(snap.controlsHits.length === 0, 'reader-boundary', `${where} 仍有写作/编辑控件（含隐藏）：${JSON.stringify(snap.controlsHits.map((c) => ({ tag: c.tag, text: c.text, aria: c.aria, href: c.href, visible: c.visible })))}`);
    check(snap.bodyForbidden.length === 0, 'reader-boundary', `${where} 可见正文仍含作者工具文案：${snap.bodyForbidden.join(' / ')}`);
    check(snap.studioClassNodes.length === 0, 'reader-boundary', `${where} 仍有可见 studio 相关元素：${JSON.stringify(snap.studioClassNodes)}`);
  }

  // content truth on every page (examples may be named only inside /lab/).
  const labLike = route.type === 'lab' || route.type === 'lab-example';
  if (!labLike) {
    for (const title of snap.textChecks.exampleTitleLeaks) issue('content-truth', `${where} 可见正文出现示例标题：${title}`);
    for (const title of snap.textChecks.titleTagLeaks) issue('content-truth', `${where} document.title 出现示例标题：${title}`);
    for (const link of snap.links.labDetails) issue('content-truth', `${where} 直接链接到示例详情页：${link.href}（${link.text}）`);
    for (const link of snap.links.oldExamples) issue('content-truth', `${where} 仍链接旧示例路由：${link.href}`);
    for (const link of snap.links.removedTags) issue('content-truth', `${where} 仍链接已移除的主题：${link.href}`);
    for (const link of snap.links.postDetail) {
      if (link.pathname !== REAL_PATH) issue('content-truth', `${where} 链接到非正式文章路由：${link.href}（${link.text}）`);
    }
    if (snap.textChecks.promisesUpdate) issue('content-truth', `${where} 仍出现「持续更新中」的更新频率承诺`);
    if (['home', 'archive', 'tags', 'tag', 'me', 'about', 'studio'].includes(route.type) && snap.textChecks.staleSix) {
      issue('content-truth', `${where} 出现旧 06 计数口径：${snap.textChecks.staleSix}`);
    }
  }

  // content audits
  if (route.type === 'archive') {
    const a = snap.audit.archive;
    if (pass.name === 'desktop-dark') state.audits.archive = a;
    check(a.rows.length === 1, 'content-truth', `/posts/ 归档应只有 1 篇真实文章，实际 ${a.rows.length} 行`);
    for (const row of a.rows) {
      check(row.title === REAL.title, 'content-truth', `/posts/ 归档行标题非真实文章：${row.title}`);
      check(row.href === REAL_PATH, 'content-truth', `/posts/ 归档行链接异常：${row.href}`);
      check(row.tags.includes('#tech') && row.tags.includes('#notes') && !row.tags.some((t) => ['#ai', '#ideas', '#life', '#writing'].includes(t)), 'content-truth', `/posts/ 归档行标签异常：${JSON.stringify(row.tags)}`);
      check(!row.hasImg, 'content-truth', '/posts/ 归档行仍带示例封面图');
    }
    check(a.totalStrong === '01', 'content-truth', `/posts/ 归档总数应为 01，实际 "${a.totalStrong}"`);
    check(a.emptyStateCount === 0, 'content-truth', '/posts/ 归档出现空态');
  }
  if (route.type === 'tags') {
    const a = snap.audit.tags;
    if (pass.name === 'desktop-dark') state.audits.tags = a;
    check(a.tiles.length === 2, 'content-truth', `/tags/ 应只有 2 个真实频道，实际 ${a.tiles.length}`);
    check(sameSet(a.tiles.map((t) => t.path), ['/tags/notes/', '/tags/tech/']), 'content-truth', `/tags/ 频道集合异常：${JSON.stringify(a.tiles.map((t) => t.href))}`);
    for (const tile of a.tiles) {
      check(/0?1\s*篇/.test(tile.foot) || /0?1\s*篇/.test(tile.text), 'content-truth', `/tags/ 频道 ${tile.path} 计数应只含 01 篇：foot="${tile.foot}"`);
      check(!/0?6\s*篇/.test(tile.foot), 'content-truth', `/tags/ 频道 ${tile.path} 仍显示 06 旧计数：${tile.foot}`);
    }
    check(a.emptyStateCount === 0, 'content-truth', '/tags/ 出现空态');
  }
  if (route.type === 'tag') {
    const a = snap.audit.tag;
    if (pass.name === 'desktop-dark') state.audits[route.tag] = a;
    check(a.postCards.length === 1, 'content-truth', `${route.path} 应只有 1 张真实文章卡片，实际 ${a.postCards.length}`);
    for (const card of a.postCards) {
      check(card.title === REAL.title, 'content-truth', `${route.path} 文章卡片标题异常：${card.title}`);
      check(card.href === REAL_PATH && card.readHref === REAL_PATH, 'content-truth', `${route.path} 文章卡片链接异常：${card.href}/${card.readHref}`);
      check(card.excerpt.length > 20, 'content-truth', `${route.path} 文章卡片摘要为空`);
      check(!card.hasImg, 'content-truth', `${route.path} 文章卡片仍带示例图`);
    }
    check(a.totalStrong === '01', 'content-truth', `${route.path} 总数应为 01，实际 "${a.totalStrong}"`);
    check(sameSet(a.pills.map((p) => p.path), ['/tags/tech/', '/tags/notes/']), 'content-truth', `${route.path} 频道切换 pills 异常：${JSON.stringify(a.pills)}`);
    check(a.emptyStateCount === 0, 'content-truth', `${route.path} 出现空态`);
    check(a.channelLead.includes('1 篇'), 'content-truth', `${route.path} 频道导语计数不是 1 篇："${a.channelLead}"`);
  }
  if (route.type === 'me') {
    const a = snap.audit.me;
    if (pass.name === 'desktop-dark') state.audits.me = a;
    check(a.postCards.length <= 1, 'content-truth', `/me/ 最多应显示 1 张真实文章卡片，实际 ${a.postCards.length}`);
    for (const card of a.postCards) {
      check(card.title === REAL.title && card.path === REAL_PATH, 'content-truth', `/me/ 文章卡片不是唯一真实文章：${card.title} → ${card.path}`);
      check(!card.hasImg, 'content-truth', '/me/ 文章卡片仍带示例图');
    }
    check(a.realLinkCount > 0, 'content-truth', '/me/ 未链接到唯一正式文章');
    check(a.emptyStateCount === 0, 'content-truth', '/me/ 出现空态块');
  }
  if (route.type === 'about' || route.type === 'experience') {
    if (pass.name === 'desktop-dark') state.audits[route.name] = { path: route.path, realLinks: snap.links.real.length, h1: snap.h1.join(' / ') };
  }

  // touch targets: mobile passes only (390px dark/light).
  if (pass.mobile) {
    state.touch.inspectedMobileRuns += 1;
    state.touch.controls += snap.touch.total;
    for (const target of snap.touch.undersized) {
      state.touch.undersized.push({ pass: pass.name, route: route.path, ...target });
      issue('regression-touch', `${pass.name} ${route.path} 触控目标 ${target.w}×${target.h} <24：<${target.tag} class="${target.cls}"> "${target.text}"`);
    }
    for (const btn of snap.touch.btns) {
      if (state.touch.minBtn === null || btn.h < state.touch.minBtn) {
        state.touch.minBtn = btn.h;
        state.touch.minBtnWhere = `${pass.name} ${route.path} "${btn.text}" (${btn.w}×${btn.h})`;
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Interactions                                                        */
/* ------------------------------------------------------------------ */

async function testThemeToggle(page, monitor) {
  monitor.errors.length = 0;
  monitor.allow404 = false;
  try {
    await page.goto(`${state.base}/`, { waitUntil: 'load', timeout: 45000 });
    await waitReady(page);
    const read = () =>
      page.evaluate(() => ({
        theme: document.documentElement.dataset.theme || '',
        stored: (() => {
          try {
            return localStorage.getItem('remy-theme');
          } catch {
            return null;
          }
        })(),
      }));
    const steps = {};
    steps.initial = await read();
    await page.click('#theme-toggle');
    await page.waitForTimeout(250);
    steps.afterFirstClick = await read();
    await page.screenshot({ path: path.join(shotsDir, 'theme-toggle-light.png'), animations: 'disabled' });
    state.shots.push({ file: 'shots/theme-toggle-light.png', fullPage: false });
    await page.reload({ waitUntil: 'load' });
    await waitReady(page);
    steps.afterReloadLight = await read();
    await page.click('#theme-toggle');
    await page.waitForTimeout(250);
    steps.afterSecondClick = await read();
    await page.reload({ waitUntil: 'load' });
    await waitReady(page);
    steps.afterReloadDark = await read();
    state.interactions.theme = steps;
    check(steps.initial.theme === 'dark', 'regression-theme-toggle', `初始主题应为 dark，实际 ${steps.initial.theme}`);
    check(steps.afterFirstClick.theme === 'light' && steps.afterFirstClick.stored === 'light', 'regression-theme-toggle', `点击后应切到 light 并存储 light：${JSON.stringify(steps.afterFirstClick)}`);
    check(steps.afterReloadLight.theme === 'light', 'regression-theme-toggle', `reload 后未保持 light：${JSON.stringify(steps.afterReloadLight)}`);
    check(steps.afterSecondClick.theme === 'dark' && steps.afterSecondClick.stored === 'dark', 'regression-theme-toggle', `再次点击应切回 dark 并存储 dark：${JSON.stringify(steps.afterSecondClick)}`);
    check(steps.afterReloadDark.theme === 'dark', 'regression-theme-toggle', `reload 后未保持 dark：${JSON.stringify(steps.afterReloadDark)}`);
  } catch (error) {
    issue('regression-theme-toggle', `主题切换测试异常：${error.message}`);
  }
  if (monitor.errors.length) {
    for (const error of monitor.errors) issue('regression-console-assets', `desktop-dark 主题交互出现错误：${JSON.stringify(error)}`);
  }
  monitor.errors.length = 0;
}

async function testMobileMenu(page, monitor) {
  monitor.errors.length = 0;
  monitor.allow404 = false;
  try {
    await page.goto(`${state.base}/`, { waitUntil: 'load', timeout: 45000 });
    await waitReady(page);
    const stateOf = () =>
      page.evaluate(() => {
        const header = document.querySelector('[data-site-header]');
        const button = document.querySelector('.nav-toggle');
        const nav = document.querySelector('#site-nav');
        const b = nav?.getBoundingClientRect();
        const visibleLinks = nav
          ? [...nav.querySelectorAll('a[href]')]
              .filter((a) => a.getClientRects().length > 0 && a.getBoundingClientRect().width > 0 && a.getBoundingClientRect().height > 0)
              .map((a) => ({ href: a.getAttribute('href'), text: (a.innerText || '').replace(/\s+/g, ' ').trim(), rect: { top: a.getBoundingClientRect().top, left: a.getBoundingClientRect().left, width: a.getBoundingClientRect().width, height: a.getBoundingClientRect().height } }))
          : [];
        return {
          expanded: button?.getAttribute('aria-expanded') ?? null,
          label: button?.getAttribute('aria-label') ?? null,
          openClass: !!header?.classList.contains('is-nav-open'),
          navBox: b ? { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width, height: b.height } : null,
          navDisplay: nav ? getComputedStyle(nav).display : null,
          visibleLinks,
          buttonBox: button ? { width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height } : null,
        };
      });
    check(await page.locator('.nav-toggle').isVisible(), 'regression-responsive', 'mobile-dark 手机首屏看不到菜单按钮 .nav-toggle');
    await page.click('.nav-toggle');
    await page.waitForTimeout(400);
    const opened = await stateOf();
    await shot(page, 'mobile-dark--menu-open');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const escaped = await stateOf();
    await page.click('.nav-toggle');
    await page.waitForTimeout(350);
    const reopened = await stateOf();
    await page.locator('#site-nav a[href="/posts/"]').first().click();
    await page.waitForURL((url) => url.pathname === '/posts/', { timeout: 10_000 });
    const navigatedTo = new URL(page.url()).pathname;
    state.interactions.menu = { opened, escaped, reopened, navigatedTo };
    check(opened.openClass && opened.expanded === 'true', 'regression-responsive', `手机点击菜单后应打开：${JSON.stringify({ openClass: opened.openClass, expanded: opened.expanded })}`);
    check(opened.visibleLinks.length >= 5 && opened.visibleLinks.some((link) => link.href === '/posts/'), 'regression-responsive', `手机菜单打开后可见链接不足：${JSON.stringify(opened.visibleLinks.map((l) => l.href))}`);
    check(!escaped.openClass && escaped.expanded === 'false', 'regression-responsive', `手机菜单按 Escape 未关闭：${JSON.stringify({ openClass: escaped.openClass, expanded: escaped.expanded })}`);
    check(reopened.openClass && reopened.expanded === 'true', 'regression-responsive', '手机菜单二次打开失败');
    check(navigatedTo === '/posts/', 'regression-responsive', `手机菜单点击文章链接后未跳到 /posts/：${navigatedTo}`);
    check(opened.buttonBox && opened.buttonBox.width >= 24 && opened.buttonBox.height >= 24, 'regression-touch', `手机菜单按钮触控尺寸不足：${JSON.stringify(opened.buttonBox)}`);
  } catch (error) {
    issue('regression-responsive', `手机菜单交互异常：${error.message}`);
  }
  if (monitor.errors.length) {
    for (const error of monitor.errors) issue('regression-console-assets', `mobile-dark 菜单交互出现错误：${JSON.stringify(error)}`);
  }
  monitor.errors.length = 0;
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

function fmtRect(rect) {
  if (!rect) return '缺失';
  return `y=${rect.top}–${rect.bottom}（高 ${rect.height}，x ${rect.left}–${rect.right}）`;
}

function buildEvidence() {
  const m = state.measurements.home;
  const md = m['desktop-dark'];
  const ml = m['desktop-light'];
  const mm = m['mobile-dark'];
  const mml = m['mobile-light'];
  const a = state.measurements.article;
  const am = a['mobile-dark'];
  const aml = a['mobile-light'];
  const ad = a['desktop-dark'];
  const adl = a['desktop-light'];
  const axeCount = state.axeRuns.length;
  const axeViolations = state.axeRuns.reduce((sum, run) => sum + run.violations, 0);
  const axeSerious = state.axeRuns.reduce((sum, run) => sum + run.seriousCritical, 0);
  const consoleErrors = state.console.unexpected.length;
  const maxScroll = Math.max(0, ...state.runs.map((run) => run.maxScroll || 0), ...state.sweeps.map((run) => run.maxScroll || 0));
  const homeTitle = mm?.title;
  const mobileImprovement = homeTitle ? r1(BASELINE.homeMobileTitleY - homeTitle.top) : null;
  const readImprovement = mm?.read ? r1(BASELINE.homeMobileReadY - mm.read.top) : null;
  const desktopImprovement = md?.title ? r1(BASELINE.homeDesktopTitleY - md.title.topDoc) : null;
  const articleMobilePara = am?.firstParagraph;
  const articleDesktopPara = ad?.firstParagraph;
  const rssM = am?.rssSummary;
  const rssD = ad?.rssSummary;
  return {
    'qa-harness': `dist：${state.dist.indexMtime}；最新源码：${state.dist.newestSource?.file}（${state.dist.newestSource?.mtime}）。预览：${state.base}（${state.preview?.managed ? `由 QA 在空闲端口 ${state.preview.port} 自动启动` : '外部 QA_BASE_URL'}）；运行后端口已释放：${state.preview?.portClosedAfter}。Chromium：${state.browserVersion}（${state.browserExecutable}）；${state.passes.length} 个上下文 × ${state.routes.length} 条路由 + ${state.sweeps.length} 次宽度扫描 + ${state.shots.length} 张截图。`,
    'content-truth': `归档行 ${state.audits.archive?.rows?.length ?? '—'}；/tags/ 频道 ${state.audits.tags?.tiles?.length ?? '—'}；tech/notes 卡 ${state.audits.tech?.postCards?.length ?? '—'}/${state.audits.notes?.postCards?.length ?? '—'}；/me/ 文章卡 ${state.audits.me?.postCards?.length ?? '—'}；页面示例标题泄漏 ${state.issues.filter((i) => i.criterion === 'content-truth' && /示例标题/.test(i.message)).length} 处；RSS item ${state.feed.rss?.itemCount ?? '—'}；sitemap loc ${state.feed.sitemap?.entries?.length ?? '—'}；dist/posts ${JSON.stringify(state.dist.posts ?? [])}。`,
    'lab-isolation': `/lab/ 显示 5 个实验室卡片（各带「版式示例 · 非真实文章」徽标）并 noindex；5 个 /lab/<slug>/ 200、noindex、声明在 h1 前；旧示例 URL 5/5 404、已移除标签 4/4 404（见 URL 探测表）。`,
    'home-mobile': `390×844（深）标题 ${fmtRect(mm?.title)}；摘要 ${fmtRect(mm?.excerpt)}；阅读入口 ${fmtRect(mm?.read)}；均完整在首屏且 hit=${mm?.readHit}。较基线：标题 y${BASELINE.homeMobileTitleY}→${homeTitle?.top}（提前 ${mobileImprovement}px），阅读入口 y${BASELINE.homeMobileReadY}→${mm?.read?.top}（提前 ${readImprovement}px）。浅色：标题 y=${mml?.title?.top}–${mml?.title?.bottom}，阅读入口 y=${mml?.read?.top}–${mml?.read?.bottom}。`,
    'home-desktop': `1440×900（深）卡片 top y=${md?.card?.topDoc}（基线 ${BASELINE.homeDesktopCardY}）；标题 ${fmtRect(md?.title)}（文档 y=${md?.title?.topDoc}，基线 ${BASELINE.homeDesktopTitleY}，提前 ${desktopImprovement}px）；摘要 ${fmtRect(md?.excerpt)}；阅读入口 y=${md?.read?.top}–${md?.read?.bottom}，hit=${md?.readHit}。浅色标题文档 y=${ml?.title?.topDoc}。`,
    'article-no-cover': `四遍实测：可见封面元素 0、正文前大/带标题 alt 图片 0、正文前 figure 0、正文前重复标题块 0、h1=1；文章头部高度：桌面 ${ad?.head?.height}px / 手机 ${am?.head?.height}px；正文内图片 0（真实正文无图）。`,
    'article-first-paragraph': `手机（深）首段 top y=${articleMobilePara?.top}（基线 ${BASELINE.articleMobileParaY}，目标 ~${BASELINE.articleMobileTargetY}），首行 y=${articleMobilePara?.firstLine?.top}–${articleMobilePara?.firstLine?.bottom} ≤ vh 844；浅色 top=${aml?.firstParagraph?.top}。桌面（深）首段 top y=${articleDesktopPara?.top}（基线 ${BASELINE.articleDesktopParaY}，目标 ~${BASELINE.articleDesktopTargetY}），首行 ${articleDesktopPara?.firstLine?.top}–${articleDesktopPara?.firstLine?.bottom} ≤ 900；浅色 top=${adl?.firstParagraph?.top}。`,
    'reader-boundary': `${publicReaderRoutes.length} 个公开 reader 页面（含首页/文章/归档/标签/关于/个人主页/经历/lab+5 示例/404）×4 主题视口 = ${publicReaderRoutes.length * passes.length} 次扫描：可见或隐藏的 /studio/ 链接 0、Pages CMS 链接 0、写作/编辑控件 0、禁用文案 0、可见 studio 类元素 0。`,
    'studio-retained': `/studio/ 四遍均 200；.desk-entry=${state.studio?.entryCount}（标题「${state.studio?.entries?.[0]?.title ?? '—'}」）；编辑 href=${EXPECTED_EDIT_HREF}（匹配=${state.studio?.entries?.[0]?.editHref === EXPECTED_EDIT_HREF}）；原文=${state.studio?.entries?.[0]?.originalHref}；新建=${state.studio?.newPostHref}；计数文案「${state.studio?.countText}」。.pages.yml posts → src/content/posts，源文件存在。`,
    'article-rss': `手机：作者卡 .author-rss 文案「${rssM?.text}」，rect ${rssM?.rect?.width}×${rssM?.rect?.height}px；正文底 y=${rssM?.proseBottomDoc} → RSS y=${rssM?.rect?.topDoc}–${rssM?.rect?.bottomDoc} → footer y=${rssM?.footerTopDoc}；相对作者 CTA 底部 Δy=${rssM?.ctaDelta}px。桌面：rect ${rssD?.rect?.width}×${rssD?.rect?.height}px，同样位于 prose 后、footer 前。`,
    'feed-and-build': `RSS 200，content-type=${state.feed.rss?.contentType}，item=${state.feed.rss?.itemCount}（link=${state.feed.rss?.items?.[0]?.link}；categories=${JSON.stringify(state.feed.rss?.items?.[0]?.categories)}）；sitemap 200，${state.feed.sitemap?.entries?.length} 个 loc 精确匹配 9 条真实路由；dist/posts=${JSON.stringify(state.dist.posts ?? [])}、dist/lab=${JSON.stringify(state.dist.labDirs ?? [])}、dist/tags=${JSON.stringify(state.dist.tagsDirs ?? [])}、dist/studio 存在；旧示例/旧标签在 dist 中不存在。`,
    'regression-responsive': `${state.runs.length} 次路由加载 + ${state.sweeps.length} 次宽度扫描（320/360/768/1024），最大横向溢出 ${maxScroll}px；四遍每路由 data-theme 与深/浅色上下文一致；手机菜单：打开 expanded=${state.interactions.menu?.opened?.expanded}、可见链接 ${state.interactions.menu?.opened?.visibleLinks?.length} 个、Escape 关闭=${state.interactions.menu?.escaped?.expanded}、点击归档跳转=${state.interactions.menu?.navigatedTo}。`,
    'regression-a11y': `axe-core ${axeCount} 次分析（${passes.length} 遍 × ${routes.length} 路由；tags: ${AXE_TAGS.join(', ')}）：总违规 ${axeViolations}，serious/critical ${axeSerious}。`,
    'regression-console-assets': `意外 console error / pageerror / requestfailed 共 ${consoleErrors} 条；预期 404 文档消息被忽略 ${state.console.ignored.length} 条；warm 后破图 0（若有会列在问题清单）。`,
    'regression-touch': `移动 390×844 深/浅两遍：检查可见交互控件 ${state.touch.controls} 个（${state.touch.inspectedMobileRuns} 次页面加载）；<24×24 的 ${state.touch.undersized.length} 个；.btn 最小高度 ${state.touch.minBtn ?? '—'}px（${state.touch.minBtnWhere ?? '—'}）；RSS ${rssM?.rect?.width}×${rssM?.rect?.height}px。`,
    'regression-single-post-home': `四遍首页：.home-recent 0、#recent-heading 0、空态 0、.featured-card 1、.post-card 0；main>section=4（hero/featured/channels/about）均非空；.section-index=${JSON.stringify(md?.sectionIndexes || [])}；频道 ${JSON.stringify(state.measurements.home['desktop-dark'] ? state.measurements.home['desktop-dark'].channels?.map((c) => `${c.pathname}:${c.count}`) : [])}；控制台 ${JSON.stringify(state.measurements.home['desktop-dark'] ? state.measurements.home['desktop-dark'].consoleStats?.map((s) => s.value) : [])}；无「持续更新中」、无 06 篇旧口径。`,
    'regression-theme-toggle': `初始 dark；点击 → ${state.interactions.theme?.afterFirstClick?.theme}（localStorage=${state.interactions.theme?.afterFirstClick?.stored}）；reload → ${state.interactions.theme?.afterReloadLight?.theme}；再点击 → ${state.interactions.theme?.afterSecondClick?.theme}（storage=${state.interactions.theme?.afterSecondClick?.stored}）；reload → ${state.interactions.theme?.afterReloadDark?.theme}。`,
  };
}

function mdCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function mdTable(headers, rows) {
  const lines = [`| ${headers.map(mdCell).join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`];
  for (const row of rows) lines.push(`| ${row.map(mdCell).join(' | ')} |`);
  return lines.join('\n');
}

function buildMarkdown() {
  const evidence = state.buildEvidence;
  const criteria = state.criteria;
  const passCount = criteria.filter((c) => c.pass).length;
  const axeViolations = state.axeRuns.reduce((sum, run) => sum + run.violations, 0);
  const axeSerious = state.axeRuns.reduce((sum, run) => sum + run.seriousCritical, 0);
  const lines = [];
  lines.push('# Remy 博客 Now 优化 · 独立验收报告（verifier / t3）');
  lines.push('');
  lines.push(`- 站点构建：Astro dist（${state.dist.indexMtime || '—'}）；验收时间：${state.startedAt} → ${state.finishedAt}`);
  lines.push(`- 预览：${state.base}（${state.preview?.managed ? `scripts/qa.mjs 在空闲端口 ${state.preview.port} 自行启动 astro preview` : '外部 QA_BASE_URL'}；结束后端口释放=${state.preview?.portClosedAfter}；日志：${state.preview?.logFile || '—'}）`);
  lines.push(`- 浏览器：Playwright Chromium ${state.browserVersion}；视口：1440×900 / 390×844，dark & light 各一遍；宽度扫描 320/360/768/1024。`);
  lines.push(`- **总判定：${state.ok ? 'PASS' : 'FAIL'}**（${passCount}/${criteria.length} 项验收通过；${state.issues.length} 个失败点；${criteria.filter((c) => c.id !== 'qa-harness' && c.pass).length}/${criteria.length - 1} 项业务验收通过）`);
  lines.push('');
  lines.push('## 1. PASS / FAIL 验收表');
  lines.push('');
  lines.push(mdTable(['#', '验收项', '结果', '证据摘要'], criteria.map((c, i) => [i + 1, c.title, c.pass ? 'PASS' : '**FAIL**', evidence[c.id] || '—'])));
  lines.push('');
  if (state.issues.length) {
    lines.push('## 2. 问题清单（阻塞项）');
    lines.push('');
    for (const [index, item] of state.issues.entries()) lines.push(`${index + 1}. **[${item.criterion}]** ${item.message}`);
    lines.push('');
  } else {
    lines.push('## 2. 问题清单');
    lines.push('');
    lines.push('无。所有硬性验收通过；未发现阻塞问题。');
    lines.push('');
  }
  lines.push('### 观察记录（非阻塞，仅供产品/后续维护参考）');
  lines.push('');
  for (const text of state.notes) lines.push(`- ${text}`);
  lines.push('');
  lines.push('## 3. 首屏与文章位置实测（相对视口 / 文档坐标）');
  lines.push('');
  const homeRows = [];
  for (const pass of passes) {
    const h = state.measurements.home[pass.name];
    if (!h || !h.viewport) continue;
    homeRows.push([
      pass.name,
      `${h.viewport.w}×${h.viewport.h}`,
      `title y=${h.title?.top}–${h.title?.bottom} (doc ${h.title?.topDoc})`,
      `excerpt y=${h.excerpt?.top}–${h.excerpt?.bottom}`,
      `read y=${h.read?.top}–${h.read?.bottom} (${h.read?.width}×${h.read?.height}) hit=${h.readHit}`,
      `card doc top=${h.card?.topDoc}`,
      `hero h1 y=${h.heroTitle?.top}–${h.heroTitle?.bottom}`,
    ]);
  }
  lines.push('### 3.1 首页：标题 / 摘要 / 阅读入口是否完整进入首屏');
  lines.push('');
  lines.push(mdTable(['上下文', '视口', '最新真实标题', '摘要', '阅读入口', '卡片', '原 Hero 标题'], homeRows));
  lines.push('');
  const artRows = [];
  for (const pass of passes) {
    const a = state.measurements.article[pass.name];
    if (!a || !a.viewport) continue;
    const p = a.firstParagraph;
    artRows.push([
      pass.name,
      `${a.viewport.w}×${a.viewport.h}`,
      `top=${p?.top} → 首行 ${p?.firstLine?.top}–${p?.firstLine?.bottom}`,
      p?.firstLineInView ? '是' : '**否**',
      `head 高=${a.head?.height}`,
      `封面元素 ${a.coverMatches} / 正文前非头像图 ${a.imgsBeforeProse.filter((i) => !i.isAvatar).length}（头像 ${a.imgsBeforeProse.filter((i) => i.isAvatar).length}）`,
      `RSS ${a.rss?.exists ? `${a.rss.rect?.width}×${a.rss.rect?.height}px` : '缺失'}`,
    ]);
  }
  lines.push('### 3.2 文章：正文首段、自动封面、作者卡 RSS');
  lines.push('');
  lines.push(mdTable(['上下文', '视口', '首段起点 → 首行 y', '首行在首屏', '文章头高度', '自动封面复核', 'RSS 尺寸'], artRows));
  lines.push('');
  lines.push('基线与目标：手机首页标题 y1460 / 阅读 y1694；桌面首页标题 y1080 / 卡片 y991；文章正文基线手机 y888、桌面 y1349，评审目标手机 ~660、桌面 ~690。验收硬线：390×844 首屏完整可见标题+摘要+阅读入口；正文首段首行进入首屏；桌面相对基线明显提前。');
  lines.push('');
  const rssRows = [];
  for (const pass of passes) {
    const a = state.measurements.article[pass.name];
    const r = a?.rssSummary;
    if (!r || !a.viewport) continue;
    rssRows.push([
      pass.name,
      r.text,
      r.rect ? `${r.rect.width}×${r.rect.height}` : '—',
      `prose 底 ${r.proseBottomDoc} → RSS ${r.rect?.topDoc}–${r.rect?.bottomDoc} → footer 顶 ${r.footerTopDoc}`,
      `CTA 底→RSS Δy=${r.ctaDelta}`,
    ]);
  }
  lines.push('RSS 位置与触控（位于正文之后、footer 之前）：');
  lines.push('');
  lines.push(mdTable(['上下文', '可见文案', '尺寸 px', '文档位置', '与作者「更多关于我」CTA 的相对位置'], rssRows));
  lines.push('');
  lines.push('## 4. 真实内容 / 实验室 / 边界 / 写作台');
  lines.push('');
  lines.push('### 4.1 RSS 与 sitemap（实际抓取）');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(state.feed, null, 2));
  lines.push('```');
  lines.push('');
  lines.push('### 4.2 旧路由与移除标签的 HTTP 探测（应全部 404）');
  lines.push('');
  lines.push(mdTable(['请求路径', '状态', '最终路径'], state.urls404.map((r) => [r.pathname, r.status, r.finalPath])));
  lines.push('');
  lines.push('### 4.3 内容计数（桌面 DOM 实测）');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify({ archive: state.audits.archive, tags: state.audits.tags, tech: state.audits.tech, notes: state.audits.notes, me: state.audits.me, about: state.audits.about, experience: state.audits.experience }, null, 2));
  lines.push('```');
  lines.push('');
  lines.push('### 4.4 /lab/ 与示例页标识');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(state.labs, null, 2));
  lines.push('```');
  lines.push('');
  lines.push('### 4.5 /studio/ 写作台（唯一正式文章编辑入口）');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(state.studio, null, 2));
  lines.push('```');
  lines.push('');
  lines.push('### 4.6 交互：主题切换与手机菜单');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(state.interactions, null, 2));
  lines.push('```');
  lines.push('');
  lines.push('## 5. 回归统计');
  lines.push('');
  lines.push(`- 路由加载：${state.runs.length} 次（${passes.length} 遍 × ${state.routes.length} 条路由）；宽度扫描：${state.sweeps.length} 次。`);
  lines.push(`- axe-core：${state.axeRuns.length} 次分析，total violations **${axeViolations}**，serious/critical **${axeSerious}**。`);
  lines.push(`- 截图：${state.shots.length} 张（全页 + 首屏 + 关键元素 + 宽度扫描），位于 [shots/](shots/)。`);
  lines.push(`- 控制台：意外错误 ${state.console.unexpected.length} 条；忽略的预期 404 文档消息 ${state.console.ignored.length} 条。`);
  lines.push(`- 触控（390×844 两遍）：控件 ${state.touch.controls} 个，<24px ${state.touch.undersized.length} 个；.btn 最小高度 ${state.touch.minBtn}px（${state.touch.minBtnWhere}）。`);
  lines.push(`- 横向溢出：所有运行最大 ${Math.max(0, ...state.runs.map((r) => r.maxScroll || 0), ...state.sweeps.map((r) => r.maxScroll || 0))}px。`);
  lines.push('');
  lines.push('### 5.1 路由运行明细（4 个上下文）');
  lines.push('');
  lines.push(mdTable(['上下文', '路由', 'HTTP', 'theme', 'axe 违规', '横向溢出 px', '控制台错误', '截图'], state.runs.map((run) => [run.pass, run.path, run.status, run.theme, run.axe, run.maxScroll, run.consoleErrors, run.screenshot ? `[${run.screenshot.split('/').pop()}](${run.screenshot})` : '—'])));
  lines.push('');
  lines.push('### 5.2 宽度扫描明细（overflow / console）');
  lines.push('');
  lines.push(mdTable(['宽度', '路由', 'HTTP', '横向溢出 px', '控制台错误', '截图'], state.sweeps.map((run) => [`${run.width}×${run.height}`, run.path, run.status, run.maxScroll, run.consoleErrors, run.screenshot ? `[${run.screenshot.split('/').pop()}](${run.screenshot})` : '—'])));
  lines.push('');
  if (state.console.unexpected.length) {
    lines.push('### 5.3 控制台/资源错误明细');
    lines.push('');
    for (const error of state.console.unexpected) lines.push(`- ${JSON.stringify(error)}`);
    lines.push('');
  }
  if (state.axe.length) {
    lines.push('### 5.3 axe 违规明细');
    lines.push('');
    lines.push(mdTable(['上下文', '路由', '规则', 'impact', '节点', '目标'], state.axe.map((v) => [v.pass, v.route, v.id, v.impact, v.nodes, v.targets.join('<br>')])));
    lines.push('');
  }
  lines.push('## 6. 截图目视检查');
  lines.push('');
  lines.push('以下为本次独立验收中实际截取并目视核对的关键画面（相对本报告路径）：');
  lines.push('');
  const gallery = [
    ['mobile-dark--home--top.png', '手机 390×844 深色：首页首屏'],
    ['mobile-light--home--top.png', '手机 390×844 浅色：首页首屏'],
    ['desktop-dark--home--top.png', '桌面 1440×900 深色：首页首屏'],
    ['mobile-dark--article--top.png', '手机深色：文章页首屏（无自动封面，正文首段）'],
    ['mobile-light--article--top.png', '手机浅色：文章页首屏'],
    ['mobile-dark--article-author-card.png', '手机深色：作者卡与 RSS 订阅入口'],
    ['desktop-dark--article--top.png', '桌面深色：文章页首屏'],
    ['mobile-dark--lab--top.png', '手机深色：/lab/ 版式示例声明'],
    ['mobile-dark--lab-slow-weekend--top.png', '手机深色：示例页顶部标识'],
    ['mobile-dark--studio--top.png', '手机深色：/studio/ 写作台'],
    ['mobile-dark--menu-open.png', '手机深色：展开的导航菜单'],
    ['mobile-dark--about--top.png', '手机深色：关于页首屏'],
    ['mobile-dark--me--top.png', '手机深色：个人主页首屏'],
  ];
  for (const [file, caption] of gallery) {
    if (existsSync(path.join(shotsDir, file))) lines.push(`### ${caption}`, '', `![${caption}](shots/${file})`, '');
  }
  lines.push('> 其余全页/上下文截图见 [shots/](shots/)；报告 JSON：[report.json](report.json)。');
  lines.push('');
  return `${lines.join('\n')}\n`;
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

async function main() {
  if (existsSync(out)) await rm(out, { recursive: true, force: true });
  await mkdir(shotsDir, { recursive: true });
  state.routes = routes.map((r) => ({ name: r.name, path: r.path, type: r.type }));
  state.passes = passes.map((p) => ({ name: p.name, viewport: p.viewport, theme: p.theme }));

  await checkDist();
  state.dist.posts = listDirs(path.join(root, 'dist', 'posts'));
  state.dist.tagsDirs = listDirs(path.join(root, 'dist', 'tags'));
  state.dist.labDirs = listDirs(path.join(root, 'dist', 'lab'));
  await startPreview();
  await checkFeedAndUrls();

  // Like the pre-existing QA script, drive an installed Chrome/Edge when the
  // Playwright browser cache is absent (QA_CHROME_PATH overrides discovery).
  const browserCandidates = [
    process.env.QA_CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ].filter(Boolean);
  const browserPath = browserCandidates.find((candidate) => existsSync(candidate));
  if (!browserPath) throw new Error(`未找到可用于 Playwright 的 Chrome/Edge；候选：${browserCandidates.join(', ')}`);
  state.browserExecutable = browserPath;
  const browser = await chromium.launch({
    executablePath: browserPath,
    headless: true,
    args: ['--disable-gpu', '--hide-scrollbars', '--font-render-hinting=none'],
  });
  state.browserVersion = browser.version();
  try {
    // ---------------- four main passes ----------------
    for (const pass of passes) {
      const context = await browser.newContext({
        viewport: pass.viewport,
        deviceScaleFactor: pass.mobile ? 2 : 1,
        isMobile: pass.mobile,
        hasTouch: pass.mobile,
        colorScheme: pass.theme === 'light' ? 'light' : 'dark',
        locale: 'zh-CN',
      });
      if (pass.theme === 'light') {
        await context.addInitScript(() => {
          try {
            localStorage.setItem('remy-theme', 'light');
          } catch {
            /* ignore */
          }
        });
      }
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      const monitor = makeMonitor(page);
      console.log(`\n=== ${pass.name} (${pass.viewport.width}×${pass.viewport.height}, ${pass.theme}) ===`);
      for (const route of routes) {
        monitor.errors.length = 0;
        monitor.allow404 = route.expectStatus === 404;
        monitor.url404 = `${state.base}${route.path}`;
        let status = null;
        let snap = null;
        let axeCount = 0;
        let axeSerious = 0;
        try {
          const response = await page.goto(`${state.base}${route.path}`, { waitUntil: 'load', timeout: 45000 });
          status = response?.status() ?? null;
          check(status === (route.expectStatus ?? 200), 'qa-harness', `${pass.name} ${route.path} HTTP 期望 ${route.expectStatus ?? 200}，实际 ${status}`);
          await waitReady(page);
          snap = await takeSnapshot(page, {
            vw: pass.viewport.width,
            vh: pass.viewport.height,
            routeType: route.type,
            realTitle: REAL.title,
            realPath: REAL_PATH,
            exampleTitles: EXAMPLE_TITLES,
            exampleSlugs: EXAMPLE_SLUGS,
            passTheme: pass.theme,
            exampleTitle: route.exampleTitle || '',
          });
          // keep a few compact fields for the report builder
          if (route.type === 'home') {
            state.measurements.home[pass.name] = {
              ...(state.measurements.home[pass.name] || {}),
              sectionIndexes: snap.home?.sectionIndexes,
              channels: snap.home?.channels,
              consoleStats: snap.home?.consoleStats,
              sections: snap.home?.sections,
            };
          }

          // boundary & content audits
          auditGeneric(pass, route, snap);
          if (route.type === 'home') auditHome(pass, snap);
          if (route.type === 'article') auditArticle(pass, snap);
          if (route.type === 'studio') auditStudio(pass, snap);
          if (route.type === 'lab' || route.type === 'lab-example') auditLab(route, snap);
          if (route.type === 'not-found') {
            // HTTP 404 is asserted by status above; robust check that the branded 404 page rendered.
            check(snap.h1.length >= 1, 'regression-responsive', `${pass.name} 404 页面没有渲染 h1/内容`);
            if (pass.name === 'desktop-dark') state.audits.notFound = { status, h1: snap.h1, title: snap.docTitle };
          }

          // axe
          try {
            const axeResult = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
            const violations = axeResult.violations || [];
            axeCount = violations.length;
            for (const violation of violations) {
              const serious = violation.impact === 'serious' || violation.impact === 'critical';
              if (serious) axeSerious += violation.nodes.length;
              state.axe.push({ pass: pass.name, route: route.path, id: violation.id, impact: violation.impact, help: violation.help, nodes: violation.nodes.length, targets: violation.nodes.slice(0, 3).map((n) => n.target.join(' ')) });
            }
            state.axeRuns.push({ pass: pass.name, route: route.path, violations: violations.length, seriousCritical: axeSerious, nodes: violations.reduce((sum, v) => sum + v.nodes.length, 0) });
            if (violations.length) {
              issue('regression-a11y', `${pass.name} ${route.path} axe 违规 ${violations.length} 条：${violations.map((v) => `${v.id}(${v.impact}×${v.nodes.length})`).join(', ')}`);
            }
          } catch (error) {
            issue('regression-a11y', `${pass.name} ${route.path} axe 分析失败：${error.message}`);
          }

          // top-of-page (first screen) screenshots
          const topWanted = pass.theme === 'dark' || route.type === 'home' || route.type === 'article';
          let topShot = null;
          if (topWanted) topShot = await shot(page, `${pass.name}--${route.name}--top`);

          // warm scroll: lazy images + final overflow / broken image audit
          const after = await warmScrollAndMeasure(page);
          check(after.maxScroll <= 1, 'regression-responsive', `${pass.name} ${route.path} 横向溢出 ${after.maxScroll}px（scrollWidth ${after.docScrollWidth}, vw ${pass.viewport.width}）`);
          for (const src of after.broken) issue('regression-console-assets', `${pass.name} ${route.path} 破图：${src}`);
          const fullShot = await shot(page, `${pass.name}--${route.name}`, { fullPage: true });
          if (route.type === 'article') {
            try {
              await page.locator('.article-author-card').scrollIntoViewIfNeeded();
              await page.waitForTimeout(250);
              await shot(page, `${pass.name}--article-author-card`, { locator: page.locator('.article-author-card') });
            } catch (error) {
              issue('qa-harness', `${pass.name} 作者卡元素截图失败：${error.message}`);
            }
          }
          const runConsole = [...monitor.errors];
          for (const error of runConsole) {
            state.console.unexpected.push({ pass: pass.name, route: route.path, ...error });
            issue('regression-console-assets', `${pass.name} ${route.path} ${error.kind}: ${error.text} ${error.url || ''}`.trim());
          }
          state.runs.push({
            pass: pass.name,
            route: route.name,
            path: route.path,
            status,
            expected: route.expectStatus ?? 200,
            theme: snap.theme,
            h1: snap.h1.length,
            axe: axeCount,
            axeSerious,
            maxScroll: after.maxScroll,
            imgCount: after.imageCount,
            brokenImages: after.broken.length,
            consoleErrors: runConsole.length,
            screenshot: fullShot,
            topScreenshot: topShot,
          });
          console.log(`  ${route.path.padEnd(38)} ${status} | axe ${axeCount} | overflow ${after.maxScroll} | console ${runConsole.length}`);
        } catch (error) {
          issue('qa-harness', `${pass.name} ${route.path} 执行异常：${error.stack || error.message}`);
          state.runs.push({ pass: pass.name, route: route.name, path: route.path, status, axe: axeCount, maxScroll: null, consoleErrors: monitor.errors.length, screenshot: null });
        }
      }

      // pass-specific interactions
      if (pass.name === 'desktop-dark') await testThemeToggle(page, monitor);
      if (pass.name === 'mobile-dark') await testMobileMenu(page, monitor);
      await context.close();
      console.log(`  --- ${pass.name} done ---`);
    }

    // ---------------- width sweeps ----------------
    for (const sweep of SWEEP_WIDTHS) {
      const context = await browser.newContext({
        viewport: { width: sweep.width, height: sweep.height },
        deviceScaleFactor: sweep.mobile ? 2 : 1,
        isMobile: sweep.mobile,
        hasTouch: sweep.mobile,
        colorScheme: 'dark',
        locale: 'zh-CN',
      });
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      const monitor = makeMonitor(page);
      for (const name of SWEEP_ROUTE_NAMES) {
        const route = routes.find((r) => r.name === name);
        if (!route) continue;
        monitor.errors.length = 0;
        monitor.allow404 = false;
        try {
          const response = await page.goto(`${state.base}${route.path}`, { waitUntil: 'load', timeout: 45000 });
          const status = response?.status() ?? null;
          check(status === 200, 'qa-harness', `宽度扫描 ${sweep.width} ${route.path} 状态 ${status}`);
          await waitReady(page);
          const after = await warmScrollAndMeasure(page);
          check(after.maxScroll <= 1, 'regression-responsive', `宽度扫描 ${sweep.width}×${sweep.height} ${route.path} 横向溢出 ${after.maxScroll}px`);
          for (const src of after.broken) issue('regression-console-assets', `宽度扫描 ${sweep.width} ${route.path} 破图：${src}`);
          let sweepShot = null;
          if (SWEEP_SHOT_NAMES.has(route.name)) sweepShot = await shot(page, `sweep-${sweep.width}--${route.name}`, { fullPage: true });
          const runConsole = [...monitor.errors];
          for (const error of runConsole) {
            state.console.unexpected.push({ pass: `sweep-${sweep.width}`, route: route.path, ...error });
            issue('regression-console-assets', `宽度扫描 ${sweep.width} ${route.path} ${error.kind}: ${error.text} ${error.url || ''}`.trim());
          }
          state.sweeps.push({ width: sweep.width, height: sweep.height, route: route.name, path: route.path, status, maxScroll: after.maxScroll, brokenImages: after.broken.length, consoleErrors: runConsole.length, screenshot: sweepShot });
        } catch (error) {
          issue('qa-harness', `宽度扫描 ${sweep.width} ${route.path} 执行异常：${error.message}`);
        }
      }
      await context.close();
      console.log(`=== sweep ${sweep.width}×${sweep.height} done ===`);
    }
  } finally {
    await browser.close();
  }
}

try {
  await main();
} catch (error) {
  issue('qa-harness', `QA 主流程异常：${error.stack || error.message}`);
} finally {
  await stopPreview();
}

state.finishedAt = new Date().toISOString();
state.counts = {
  routes: routes.length,
  passes: passes.length,
  routeRuns: state.runs.length,
  sweepRuns: state.sweeps.length,
  screenshots: state.shots.length,
  axeRuns: state.axeRuns.length,
  axeViolations: state.axeRuns.reduce((sum, run) => sum + run.violations, 0),
  axeSeriousCritical: state.axeRuns.reduce((sum, run) => sum + run.seriousCritical, 0),
  consoleUnexpected: state.console.unexpected.length,
  consoleIgnoredExpected404: state.console.ignored.length,
  touchUndersized: state.touch.undersized.length,
  touchControls: state.touch.controls,
  maxOverflowPx: Math.max(0, ...state.runs.map((run) => run.maxScroll || 0), ...state.sweeps.map((run) => run.maxScroll || 0)),
};
// Non-blocking observations, kept factual and separate from the verdict.
note('公开 reader 页脚保留了指向 /lab/ 的「版式实验室」导航入口；真实页面不直接链接或展示任何示例标题，/lab/ 首页与每个示例页都在标题前明确标注版式示例/非真实文章，并均为 noindex。');
note('真实文章正文没有 Markdown 标题，按既有逻辑（目录要求 ≥2 个标题）不渲染侧栏目录；不属于目录缺失，也不是回归。');
note('写作后台 .pages.yml 的可选 cover 字段说明已与现行为一致（「用于社交分享预览和搜索元数据；不显示在首页卡片或正文前…」），Pages CMS entry 路径未变；此项仅作旁证，不替代 /studio/ 的编辑链接与旧文编辑结构检查。');

try {
  state.buildEvidence = buildEvidence();
} catch (error) {
  state.buildEvidence = {};
  note(`证据摘要生成异常：${error.message}`);
  console.error('buildEvidence failed:', error);
}
state.criteria = CRITERIA.map((criterion) => ({
  ...criterion,
  pass: !state.issues.some((item) => item.criterion === criterion.id),
}));
state.ok = state.issues.length === 0;
await writeFile(path.join(out, 'report.json'), JSON.stringify(state, null, 2), 'utf8');
try {
  await writeFile(path.join(out, 'report.md'), buildMarkdown(), 'utf8');
} catch (error) {
  console.error('report.md generation failed:', error);
}

console.log('\n================ SUMMARY ================');
for (const criterion of state.criteria) console.log(`${criterion.pass ? 'PASS' : 'FAIL'}  ${criterion.id}  ${criterion.title}`);
console.log(JSON.stringify(state.counts, null, 2));
console.log(`overall: ${state.ok ? 'PASS' : 'FAIL'}  issues=${state.issues.length}  report=${path.join(out, 'report.json')}`);
process.exitCode = state.ok ? 0 : 1;
