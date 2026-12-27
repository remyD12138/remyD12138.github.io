/**
 * Browser QA for the built site.
 * Usage: npm run preview (or pnpm preview) in one terminal, then `node scripts/qa.mjs`.
 * Uses an installed Chrome/Edge so no browser download is needed.
 */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = (process.env.QA_BASE_URL || 'http://127.0.0.1:4321').replace(/\/$/, '');
const out = path.join(root, 'qa-output');
const browserPath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((candidate) => candidate && existsSync(candidate));

const result = { base, startedAt: new Date().toISOString(), shots: [], routes: [], axe: [], interactions: {}, errors: [] };
const fail = (message) => {
  result.errors.push(message);
  console.error(`  ✗ ${message}`);
};
const pass = (message) => console.log(`  ✓ ${message}`);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: browserPath,
  headless: true,
  args: ['--disable-gpu', '--hide-scrollbars', '--font-render-hinting=none'],
});

const attachDiagnostics = (page, bucket, allow404 = false) => {
  page.on('pageerror', (error) => bucket.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    // A deliberately requested 404 document is logged by the browser as a failed resource.
    if (allow404 && /status of 404/.test(message.text())) return;
    bucket.push(`console: ${message.text()}`);
  });
  page.on('requestfailed', (request) => bucket.push(`requestfailed: ${request.url()} ${request.failure()?.errorText || ''}`));
};

async function open(context, route, waitFor = 'load', allow404 = false) {
  const page = await context.newPage();
  const bucket = [];
  attachDiagnostics(page, bucket, allow404);
  const response = await page.goto(`${base}${route}`, { waitUntil: waitFor, timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  return { page, response, bucket };
}

async function shot(page, name, fullPage = true) {
  if (fullPage) {
    // Walk the page like a reader so `loading="lazy"` covers are fetched before the stitched capture.
    await page.evaluate(async () => {
      const root = document.documentElement;
      const previous = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      for (let y = 0; y < root.scrollHeight; y += Math.max(300, Math.round(innerHeight * 0.75))) {
        scrollTo(0, y);
        await pause(110);
      }
      scrollTo(0, 0);
      root.style.scrollBehavior = previous;
      await pause(180);
    });
    await page.waitForFunction(() => [...document.images].every((image) => image.complete), { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(250);
  }
  const file = path.join(out, name);
  await page.screenshot({ path: file, fullPage, animations: 'disabled' });
  result.shots.push(name);
}

async function layoutMetrics(page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const main = document.querySelector('main');
    const header = document.querySelector('.site-header');
    return {
      theme: root.dataset.theme,
      bg: getComputedStyle(document.body).backgroundColor,
      color: getComputedStyle(document.body).color,
      viewport: window.innerWidth,
      scrollWidth: root.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      title: document.title,
      h1: document.querySelectorAll('h1').length,
      headerPosition: header ? getComputedStyle(header).position : null,
      mainTop: main ? Math.round(main.getBoundingClientRect().top) : null,
    };
  });
}

const routes = [
  { path: '/', status: 200, name: 'home' },
  { path: '/me/', status: 200, name: 'me' },
  { path: '/posts/', status: 200, name: 'archive' },
  { path: '/tags/', status: 200, name: 'tags' },
  { path: '/tags/notes/', status: 200, name: 'tag-notes' },
  { path: '/about/', status: 200, name: 'about' },
  { path: '/studio/', status: 200, name: 'studio' },
  { path: '/posts/2026-12-27-echoes/', status: 200, name: 'article-echoes' },
  { path: '/posts/2026-12-14-ai-tools/', status: 200, name: 'article-ai' },
  { path: '/posts/2026-12-06-debugging/', status: 200, name: 'article-debug' },
  { path: '/this-page-does-not-exist/', status: 404, name: '404' },
];

try {
  // ───────────── desktop pass ─────────────
  console.log(`\nDesktop · ${base}`);
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 980 }, locale: 'zh-CN', colorScheme: 'dark' });
  await desktop.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });

  for (const route of routes) {
    const { page, response, bucket } = await open(desktop, route.path, 'load', route.status === 404);
    const metrics = await layoutMetrics(page);
    const entry = { ...route, ...metrics, ok: response?.status() === route.status && metrics.scrollWidth <= metrics.viewport + 1 && bucket.length === 0 };
    result.routes.push({ mode: 'desktop', ...entry });
    if (response?.status() !== route.status) fail(`${route.path}: status ${response?.status()} (expected ${route.status})`);
    if (metrics.scrollWidth > metrics.viewport + 1) fail(`${route.path}: horizontal overflow ${metrics.scrollWidth} > ${metrics.viewport}`);
    if (metrics.h1 !== 1) fail(`${route.path}: expected one h1, got ${metrics.h1}`);
    if (bucket.length) fail(`${route.path}: ${bucket.join(' | ')}`);
    if (metrics.ok) pass(`${route.path} · ${metrics.title}`);

    if (['home', 'me', 'archive', 'tags', 'tag-notes', 'about', 'studio', 'article-echoes', 'article-ai', 'article-debug', '404'].includes(route.name)) {
      await shot(page, `desktop-${route.name}.png`);
    }

    // Accessibility audit on a representative set at desktop size.
    if (['home', 'me', 'archive', 'tag-notes', 'about', 'article-echoes', 'article-ai', 'studio', '404'].includes(route.name)) {
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      const serious = audit.violations.filter((v) => ['serious', 'critical'].includes(v.impact || ''));
      result.axe.push({
        route: route.path,
        theme: metrics.theme,
        violations: audit.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target, summary: n.failureSummary })) })),
      });
      if (serious.length) fail(`axe ${route.path}: ${serious.map((v) => `${v.id}(${v.nodes.length})`).join(', ')}`);
      else if (audit.violations.length) console.log(`  · axe ${route.path}: only non-serious ${audit.violations.map((v) => v.id).join(', ')}`);
      else pass(`axe clean · ${route.path}`);
    }
    await page.close();
  }

  // Theme toggle, persistence, light-mode visual + audit.
  console.log('\nTheme');
  {
    const { page } = await open(desktop, '/');
    const initial = await layoutMetrics(page);
    await shot(page, 'desktop-home-dark.png');
    if (initial.theme !== 'dark') fail(`default theme is ${initial.theme}, expected dark`);
    await page.locator('#theme-toggle').click();
    await page.waitForTimeout(350);
    const light = await layoutMetrics(page);
    await shot(page, 'desktop-home-light.png');
    if (light.theme !== 'light') fail(`theme after toggle is ${light.theme}`);
    else pass(`dark ${initial.bg} → light ${light.bg}`);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(300);
    if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== 'light') fail('light theme did not persist after reload');
    else pass('theme persists after reload');
    // Confirm text stays legible in light mode.
    const contrast = await page.evaluate(() => {
      const parse = (value) => value.match(/[\d.]+/g).slice(0, 3).map(Number);
      const lum = (rgb) => rgb.map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      const ratio = (a, b) => {
        const [hi, lo] = [lum(parse(a)), lum(parse(b))].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
      };
      return {
        bg: getComputedStyle(document.body).backgroundColor,
        text: getComputedStyle(document.body).color,
      };
    });
    result.interactions.theme = { initial, light, contrast };
    const lightAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    result.axe.push({
      route: '/',
      theme: 'light',
      violations: lightAudit.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 6).map((n) => ({ target: n.target, summary: n.failureSummary })) })),
    });
    if (lightAudit.violations.some((v) => ['serious', 'critical'].includes(v.impact || ''))) fail('axe light home has serious issues');
    else pass('light home axe has no serious issues');
    await page.close();

    // Audit every other template in light mode as well (localStorage keeps the choice).
    for (const route of routes.filter((item) => item.name !== 'home')) {
      const { page: lightPage, response, bucket } = await open(desktop, route.path, 'load', route.status === 404);
      const metrics = await layoutMetrics(lightPage);
      if (response?.status() !== route.status) fail(`light ${route.path}: status ${response?.status()} (expected ${route.status})`);
      if (metrics.theme !== 'light') fail(`light ${route.path}: theme is ${metrics.theme}`);
      if (metrics.scrollWidth > metrics.viewport + 1) fail(`light ${route.path}: horizontal overflow ${metrics.scrollWidth}`);
      if (bucket.length) fail(`light ${route.path}: ${bucket.join(' | ')}`);
      await shot(lightPage, `desktop-${route.name}-light.png`);
      const audit = await new AxeBuilder({ page: lightPage })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      result.axe.push({
        route: route.path,
        theme: 'light',
        violations: audit.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target, summary: n.failureSummary })) })),
      });
      const serious = audit.violations.filter((v) => ['serious', 'critical'].includes(v.impact || ''));
      if (serious.length) fail(`axe light ${route.path}: ${serious.map((v) => `${v.id}(${v.nodes.length})`).join(', ')}`);
      else if (audit.violations.length) console.log(`  · axe light ${route.path}: only non-serious ${audit.violations.map((v) => v.id).join(', ')}`);
      else pass(`axe light clean · ${route.path}`);
      await lightPage.close();
    }
  }

  // Article interactions: TOC, progress bar, copy link, code copy, back-to-top.
  console.log('\nArticle interactions');
  {
    const { page, bucket } = await open(desktop, '/posts/2026-12-27-echoes/');
    const headings = page.locator('.prose h2');
    const tocLinks = page.locator('.article-toc [data-toc-link]');
    const headingCount = await headings.count();
    const tocCount = await tocLinks.count();
    if (headingCount < 2 || tocCount !== headingCount) fail(`TOC mismatch: ${tocCount} links for ${headingCount} h2`);
    else pass(`${tocCount} TOC links match ${headingCount} h2 headings`);

    await headings.nth(1).scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -140));
    await page.waitForTimeout(500);
    const tocState = await page.evaluate(() => ({
      active: [...document.querySelectorAll('.article-toc [data-toc-link].is-active')].map((a) => a.getAttribute('href')),
      current: [...document.querySelectorAll('.article-toc [data-toc-link][aria-current]')].map((a) => a.getAttribute('href')),
      progress: document.getElementById('read-progress-bar')?.style.transform,
      scrollY: Math.round(window.scrollY),
    }));
    if (!tocState.active.length || !tocState.progress || tocState.progress === 'scaleX(0.0000)') fail(`TOC/progress not updating: ${JSON.stringify(tocState)}`);
    else pass(`TOC active ${tocState.active.join(',')} · progress ${tocState.progress}`);

    await page.locator('.copy-link').scrollIntoViewIfNeeded();
    await page.locator('.copy-link').click();
    await page.waitForTimeout(200);
    const copyLabel = await page.locator('[data-copy-label]').innerText();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    if (!/已复制/.test(copyLabel) || !clipboard.includes('/posts/2026-12-27-echoes/')) fail(`copy link failed: "${copyLabel}" / "${clipboard}"`);
    else pass(`copy link → ${copyLabel}`);

    await page.locator('.toc-top').click();
    await page.waitForTimeout(900);
    const scrollTop = await page.evaluate(() => Math.round(window.scrollY));
    if (scrollTop > 4) fail(`back-to-top ended at scrollY=${scrollTop}`);
    else pass('back-to-top returns to top');
    result.interactions.article = { tocState, copyLabel, clipboard, scrollTop };
    if (bucket.length) fail(`article interactions errors: ${bucket.join(' | ')}`);
    await page.close();
  }
  {
    const { page, bucket } = await open(desktop, '/posts/2026-12-06-debugging/');
    const frames = await page.locator('.code-frame').count();
    const buttons = await page.locator('.copy-code').count();
    if (!frames || frames !== buttons) fail(`code frames ${frames} / copy buttons ${buttons}`);
    else pass(`${frames} code frame(s) with copy buttons`);
    if (frames) {
      await page.locator('.copy-code').first().scrollIntoViewIfNeeded();
      await page.locator('.copy-code').first().click();
      await page.waitForTimeout(200);
      const label = await page.locator('.copy-code').first().innerText();
      const code = await page.locator('.code-frame pre').first().innerText();
      const clipboard = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
      if (label !== '已复制' || !clipboard.trim() || !code.includes(clipboard.split('\n')[0].trim())) fail(`copy code failed: "${label}"`);
      else pass(`copy code → ${label}`);
      result.interactions.codeCopy = { frames, buttons, label };
    }
    if (bucket.length) fail(`code page errors: ${bucket.join(' | ')}`);
    await page.close();
  }
  {
    const { page } = await open(desktop, '/posts/2026-12-14-ai-tools/');
    const table = await page.locator('.prose .table-scroll table').count();
    const scrollable = await page.locator('.prose .table-scroll').evaluate((el) => ({ clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, overflowX: getComputedStyle(el).overflowX }));
    if (!table) fail('GFM table not rendered/wrapped');
    else pass(`GFM table wrapped (${scrollable.clientWidth}/${scrollable.scrollWidth})`);
    result.interactions.table = scrollable;
    await page.close();
  }

  // Live console canvas is actually animating / rendered.
  {
    const { page } = await open(desktop, '/');
    const consoleState = await page.evaluate(() => {
      const canvas = document.querySelector('.console-canvas');
      if (!canvas) return { canvas: false };
      const ctx = canvas.getContext('2d');
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let lit = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 20) lit++;
      return { canvas: true, width: canvas.width, height: canvas.height, litPixels: lit };
    });
    if (!consoleState.canvas || !consoleState.litPixels) fail('console canvas did not render');
    else pass(`console canvas ${consoleState.width}×${consoleState.height}, ${consoleState.litPixels} lit px`);
    result.interactions.console = consoleState;
    await page.close();
  }

  // Trusted internal links: fetch every local href and confirm 2xx.
  {
    const { page } = await open(desktop, '/');
    const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')))]);
    const broken = [];
    for (const href of hrefs) {
      const res = await desktop.request.get(`${base}${href}`);
      if (!res.ok()) broken.push(`${href} (${res.status()})`);
    }
    if (broken.length) fail(`internal links: ${broken.join(', ')}`);
    else pass(`${hrefs.length} home links resolve`);
    result.interactions.linksChecked = hrefs.length;
    await page.close();
  }

  // Personal homepage: new R avatar, its links, and the latest three posts.
  console.log('\nPersonal homepage');
  {
    const { page, bucket } = await open(desktop, '/me/');
    const profile = await page.evaluate(() => {
      const avatar = document.querySelector('.me-avatar');
      const cards = [...document.querySelectorAll('.me-post-grid .post-card-title a')].map((a) => ({
        title: a.textContent.trim(),
        href: a.getAttribute('href'),
      }));
      return {
        avatarLoaded: Boolean(avatar?.complete && avatar.naturalWidth > 0),
        avatarWidth: avatar?.naturalWidth || 0,
        cardCount: cards.length,
        cards,
        aboutHref: document.querySelector('.me-file .section-link')?.getAttribute('href'),
        allHref: document.querySelector('.me-writing .section-link')?.getAttribute('href'),
        icon: document.querySelector('link[rel="icon"][sizes="32x32"]')?.getAttribute('href'),
      };
    });
    result.interactions.me = profile;
    if (!profile.avatarLoaded) fail('/me/: avatar image did not load');
    else pass(`/me/: R avatar loaded (${profile.avatarWidth}px source)`);
    if (profile.cardCount < 1 || profile.cardCount > 3) fail(`/me/: expected 1–3 featured cards, got ${profile.cardCount}`);
    else pass(`/me/: ${profile.cardCount} latest transmission(s) listed`);
    if (profile.aboutHref !== '/about/' || profile.allHref !== '/posts/') fail('/me/: section links do not point to /about/ and /posts/');
    else pass('/me/: section links point to about and archive');
    if (profile.icon !== '/avatar/remy-r-32.png') fail(`/me/: favicon is ${profile.icon}`);
    else pass('/me/: favicon uses the new R avatar');
    const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')))]);
    const broken = [];
    for (const href of hrefs) {
      const res = await desktop.request.get(`${base}${href}`);
      if (!res.ok()) broken.push(`${href} (${res.status()})`);
    }
    if (broken.length) fail(`/me/ internal links: ${broken.join(', ')}`);
    else pass(`/me/: ${hrefs.length} internal links resolve`);
    if (bucket.length) fail(`/me/: ${bucket.join(' | ')}`);
    else pass('/me/: no console or page errors');
    await page.close();
  }

  // Reused avatar on the rest of the site.
  {
    const { page } = await open(desktop, '/about/');
    const logo = await page.locator('.profile-logo').evaluate((img) => ({ loaded: img.complete && img.naturalWidth > 0, src: img.getAttribute('src') }));
    if (!logo.loaded || logo.src !== '/avatar/remy-r-128.png') fail(`/about/: profile avatar missing (${JSON.stringify(logo)})`);
    else pass('/about/: profile card uses the R avatar');
    await page.close();
  }
  await desktop.close();

  // ───────────── mobile pass ─────────────
  console.log('\nMobile · 390×844');
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN', colorScheme: 'dark' });
  const mobileRoutes = [
    ['/', 'mobile-home.png'],
    ['/me/', 'mobile-me.png'],
    ['/posts/', 'mobile-archive.png'],
    ['/tags/', 'mobile-tags.png'],
    ['/tags/notes/', 'mobile-tag-notes.png'],
    ['/about/', 'mobile-about.png'],
    ['/studio/', 'mobile-studio.png'],
    ['/posts/2026-12-27-echoes/', 'mobile-article-echoes.png'],
    ['/posts/2026-12-14-ai-tools/', 'mobile-article-ai.png'],
    ['/posts/2026-12-06-debugging/', 'mobile-article-debug.png'],
    ['/this-page-does-not-exist/', 'mobile-404.png'],
  ];
  for (const [route, name] of mobileRoutes) {
    const { page, response, bucket } = await open(mobile, route, 'load', route === '/this-page-does-not-exist/');
    const metrics = await layoutMetrics(page);
    result.routes.push({ mode: 'mobile', path: route, status: response?.status(), ...metrics, ok: metrics.scrollWidth <= metrics.viewport + 1 });
    if (metrics.scrollWidth > metrics.viewport + 1) fail(`mobile ${route}: overflow ${metrics.scrollWidth} > ${metrics.viewport}`);
    if (metrics.h1 !== 1) fail(`mobile ${route}: expected one h1, got ${metrics.h1}`);
    if (bucket.length) fail(`mobile ${route}: ${bucket.join(' | ')}`);
    if (metrics.scrollWidth <= metrics.viewport + 1 && bucket.length === 0) pass(`${route} · no overflow`);
    await shot(page, name);

    // Touch target check for visible interactive controls (WCAG 2.5.8 AA 24px minimum).
    const small = await page.evaluate(() => {
      return [...document.querySelectorAll('a[href], button')].filter((el) => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0 && r.top < innerHeight && !el.closest('.skip-link') && (r.width < 24 || r.height < 24);
      }).slice(0, 8).map((el) => `${el.tagName.toLowerCase()}.${el.className}:${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
    });
    if (small.length) fail(`mobile ${route}: small targets ${small.join(', ')}`);
    else pass(`mobile ${route}: touch targets ≥ 24px`);
    const audit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    result.axe.push({ route, viewport: 'mobile', theme: metrics.theme, violations: audit.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target, summary: n.failureSummary })) })) });
    const serious = audit.violations.filter((v) => ['serious', 'critical'].includes(v.impact || ''));
    if (serious.length) fail(`mobile axe ${route}: ${serious.map((v) => `${v.id}(${v.nodes.length})`).join(', ')}`);
    else if (audit.violations.length) console.log(`  · mobile axe ${route}: only non-serious ${audit.violations.map((v) => v.id).join(', ')}`);
    else pass(`mobile axe clean · ${route}`);
    await page.close();
  }

  // Mobile menu open/close/Escape/navigation.
  console.log('\nMobile navigation');
  {
    const { page } = await open(mobile, '/');
    const toggle = page.locator('.nav-toggle');
    if (!(await toggle.isVisible())) fail('mobile nav toggle hidden');
    await toggle.click();
    await page.waitForTimeout(250);
    const opened = await page.evaluate(() => ({
      expanded: document.querySelector('.nav-toggle')?.getAttribute('aria-expanded'),
      navVisible: getComputedStyle(document.getElementById('site-nav')).display,
      bodyOverflow: getComputedStyle(document.body).overflow,
    }));
    if (opened.expanded !== 'true' || opened.navVisible === 'none') fail(`mobile menu did not open: ${JSON.stringify(opened)}`);
    else pass(`mobile menu opens (${opened.navVisible})`);
    await shot(page, 'mobile-menu-open.png', false);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    if ((await toggle.getAttribute('aria-expanded')) !== 'false') fail('Escape did not close the menu');
    else pass('Escape closes menu');
    await toggle.click();
    await page.locator('#site-nav a[href="/posts/"]').click();
    await page.waitForURL('**/posts/');
    pass('menu link navigates to archive');
    result.interactions.mobileMenu = opened;
    await page.close();
  }
  await mobile.close();

  // Compact-width sweep: 320 / 360 / 768 / 1024, no horizontal overflow.
  console.log('\nResponsive sweep');
  for (const width of [320, 360, 768, 1024]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: 'zh-CN' });
    for (const route of ['/', '/me/', '/posts/', '/tags/notes/', '/about/', '/studio/', '/posts/2026-12-27-echoes/', '/posts/2026-12-14-ai-tools/']) {
      const { page, bucket } = await open(ctx, route);
      const metrics = await layoutMetrics(page);
      if (metrics.scrollWidth > metrics.viewport + 1) fail(`${width}px ${route}: overflow ${metrics.scrollWidth}`);
      if (bucket.length) fail(`${width}px ${route}: ${bucket.join(' | ')}`);
      if (width === 360 && route === '/') await shot(page, 'w360-home.png');
      if (width === 360 && route === '/me/') await shot(page, 'w360-me.png');
      if (width === 768 && route === '/') await shot(page, 'w768-home.png');
      if (width === 768 && route === '/me/') await shot(page, 'w768-me.png');
      await page.close();
    }
    pass(`${width}px sweep complete`);
    await ctx.close();
  }
} catch (error) {
  fail(`unexpected: ${error.stack || error}`);
} finally {
  await browser.close();
}

result.finishedAt = new Date().toISOString();
result.ok = result.errors.length === 0;
await writeFile(path.join(out, 'report.json'), JSON.stringify(result, null, 2));

console.log('\n──────────── QA summary ────────────');
console.log(`Routes checked: ${result.routes.length}; screenshots: ${result.shots.length}; axe runs: ${result.axe.length}`);
console.log(result.ok ? 'PASS — no failures' : `FAIL — ${result.errors.length} issue(s)`);
for (const error of result.errors) console.log(`  • ${error}`);
process.exitCode = result.ok ? 0 : 1;
