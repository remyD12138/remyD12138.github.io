# Remy · 信号日志

> 把想法，发射出去。

Remy 的个人博客，也是一座小小的 **Signal Log（信号日志）**：先把此刻真实的想法写下来、发射出去，再在回应里校准。

它不想做成档案馆或作品集。这里更在意的是一篇文章读起来有没有「人在说话」：手写的中文排版、像收音机刻度一样的日期与编号、一张会呼吸的信号控制台，以及一点点深夜电台的气质。

> **当前状态**：站点已上线 **<https://remyd12138.github.io/>**，源码位于公开仓库 [`remyD12138/remyD12138.github.io`](https://github.com/remyD12138/remyD12138.github.io)，`main` 每次推送都会由 [deploy.yml](.github/workflows/deploy.yml) 自动构建并发布。博主已完成 [Pages CMS 写作面板](https://app.pagescms.org/github/remyD12138/remyD12138.github.io) 的 GitHub 授权，写作面板已能正常打开。**自动发布链路已实测通过**：临时文章从 GitHub 提交触发 Actions 构建部署后可在首页、文章页和 RSS 中看到；验证后测试文章已删除并重新部署（见[发布验证记录](#发布验证记录)）。

![Remy 线上首页，桌面端完整长截图](docs/demo/live-home.png)

![Remy 个人主页，桌面端深色主题长截图](docs/demo/personal-home.png)

![Remy 职业经历页，桌面端深色主题长截图](docs/demo/experience.png)

浅色主题效果见 [docs/demo/personal-home-light.png](docs/demo/personal-home-light.png) 与 [docs/demo/experience-light.png](docs/demo/experience-light.png)；移动端长截图见 [docs/demo/experience-mobile.png](docs/demo/experience-mobile.png)。

## 设计理念

- **Signal Log · 先发射，再校准**：首页标语是「把想法，发射出去。」文章编号叫 `TRANSMISSION`，归档叫「所有信号」，标签叫「频道」，RSS 叫「订阅信号」。命名不是装饰，而是想提醒写作的人：不必等想法完全成形。
- **默认深色，可切浅色**：深墨色底配荧光黄绿与青色的信号色，像深夜的终端；浅色是暖纸色，适合白天。主题在首屏绘制前由内联脚本读取 `localStorage` 决定，不会闪一下白屏；切换按钮在页头，选择会记住。
- **手写而不是套模板**：没有 UI 框架，样式全部手写。标题用 Space Grotesk，中文回落到系统字体，等宽数字与标签用 JetBrains Mono；字体经 Fontsource 自托管，不请求第三方。
- **把简历做成可读的档案，而不是一张附件**：职业经历页沿用 Signal Log 的终端仪表风格，用结果读数、时间线和工作台卡片讲清楚做过什么，既有醒目的数据，也保留能说明判断过程的细节；手机上按单列自然阅读。
- **克制的隐私**：没有追踪脚本、没有广告、没有评论区，不主动加载第三方资源。
- **为读者服务，也保留作者自己的工作台**：读者进入首页、归档和文章页时，看到的是最新文章、真实计数和阅读入口；写作与修订入口收回到作者自己的 Pages CMS 与直达的 `/studio/`，不再占据公开界面。博主写作不需要写 Markdown——在 Pages CMS 的可视化编辑器里写好保存，剩下的交给 GitHub Actions；发布之后也能随时回来继续修改。

## 功能

- **首页**：压缩后的非对称标语 Hero，主按钮直接开始读最新文章；Canvas 实时信号控制台 `signal://remy/live` 带 SVG 回退，文章数、主题频道数与最近更新日期都来自正式文章；最新信号大卡片展示标题、摘要与「阅读全文」入口，手机首屏即可看到。仅当正式文章超过 1 篇时才出现「最近的思考」，其后是频道网格、简介与「现在」。还没有正式文章时只显示读者向的归档空状态，以及认识 Remy 和去版式示例的入口；首页没有任何作者工具。
- **个人主页 `/me/`**：把站点的「信号源」人格化成一张原创 R 头像卡——深墨控制台面板里，荧光黄绿的 R 徽记在雷达环与网格上轻微浮动；旁边是「你好，我是 Remy.」、站点数据、简介与「现在」，下方依次是「关于这个人」、三张可点击的职业角色卡与最近三篇信号。桌面为左右分栏，平板与手机改为居中堆叠；深、浅主题都保留这张高对比的招牌卡。
- **职业经历 `/experience/`**：把两版简历整理成公开档案页——首屏主张 + `profile://source` 档案卡、四项结果读数（97% 综合按时出货率、库存天数改善 20 天、99.74% PPAP 准时批准率、预计每年节省约 100 小时）、三段角色的倒序时间线（每条都包含带量化结果的要点、使用工具与荣誉）、教育背景、三类能力栈与联系入口。顶栏「经历」直达，`/me/` 的角色卡会跳到对应角色锚点；同时输出 `ProfilePage` JSON-LD 并加入 sitemap。只发布适合公开的版本：不含手机号、私人邮箱，也不托管简历 PDF 原件。
- **文章页**：阅读进度条、自动目录（正文有 2 个以上二/三级标题时出现，带滚动高亮）、代码块一键复制、GFM 表格横向滚动、底部读者向的作者卡与高对比 RSS 订阅条（页脚也有订阅 CTA）、上一篇 / 下一篇（只有一篇时给回归档的入口）、标签、复制文章链接。正文前不再显示大封面或海报，也没有写作台、Pages CMS 或「编辑本文」入口；`cover` 字段仅用于分享元数据（Open Graph / Twitter / JSON-LD），不填时回退到 `/og-default.png`。
- **内容发现**：归档页按年分组；标签聚合页与各频道页；RSS、sitemap、robots.txt、Open Graph / Twitter Card 与 JSON-LD。真实内容入口只读取正式文章集合。
- **图文**：正文支持插图；`cover` 可按需填写或上传，仅作为分享预览元数据，不在首页卡片或文章正文前展示。封面和示意图由脚本生成，均为原创图形；版式示例的封面和样张图只用于 `/lab/`，不属于正式文章，也不会出现在首页、归档、频道或订阅中。全站页头、页脚、个人主页、关于页与文章作者位统一使用新的 R 徽记头像。
- **版式实验室 `/lab/`**：独立展示 5 份版式示例（`echoes`、`why-blog`、`ai-tools`、`debugging`、`slow-weekend`），供读者看文章可以有哪些版式。页面在标题前明确标注「版式示例，非 Remy 的真实文章或经历」，全部 `noindex, nofollow`；它们是样张，不计入真实文章数，不进入首页、归档、标签计数、RSS、sitemap 与 `/studio/`，页脚有站内入口。
- **关于页**：自我介绍、现在关注、站点说明、联系方式（邮箱留空则不显示）。
- **个性化**：深 / 浅主题切换并持久化；页头与移动端导航。
- **写作与二次编辑（作者工具已收回）**：写作在 Pages CMS 可视化编辑器完成（见 [docs/WRITING.md](docs/WRITING.md)）。站内 `/studio/` 保留为作者直达的二次编辑台：可以列出全部已发布旧文、逐篇直达编辑，也可以新建文章；它不再出现在页头、页脚、文章页或其他公开入口。公开首页、归档、文章页只服务于阅读，不显示写作台链接或「编辑本文」按钮。`/studio/` 仍为 `noindex`，本身不保存内容。
- **无框架依赖**：客户端 JS 只有主题切换、导航、Canvas 控制台、目录/进度条、复制等少量原生脚本。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 框架 | [Astro](https://astro.build/) 7.5.3（`package.json` 声明 `^7.5.3`，锁文件解析为 7.5.3） |
| 语言 | TypeScript（`astro/tsconfigs/strict`） |
| 内容 | Astro Content Collections（glob loader）+ Markdown；`posts`（正式文章）与 `examples`（仅供 `/lab/` 的版式示例）两个隔离的集合 |
| Markdown 增强 | `unified`、`rehype-slug`、自定义 `rehype-blog`（表格滚动容器、图片懒加载、外链新窗口），Shiki 代码高亮（`github-dark-default`） |
| 样式与交互 | 手写 CSS + 原生 JavaScript，无 UI 框架 |
| 字体 | `@fontsource-variable/space-grotesk`、`@fontsource-variable/jetbrains-mono`（自托管） |
| 订阅与 SEO | `@astrojs/rss`，自写 sitemap / robots，JSON-LD |
| 图形资源 | `sharp` + `scripts/generate-assets.mjs` 程序化生成封面、示意图与 OG 图；`avatar/build-avatar.mjs` 生成 R 徽记头像，选用版本导出到 `public/avatar/` |
| 质量保障 | Playwright + axe-core（`scripts/qa.mjs`，桌面 / 移动 / 多宽度 / 无障碍 / 主题 / 交互） |
| 包管理 | pnpm 11.28.5（`packageManager` 字段），Node.js `>=22.23.4` |
| 写作与发布 | Pages CMS（GitHub App，可视化富文本，已授权）+ GitHub Actions + GitHub Pages（已上线） |

## 快速开始

环境要求：**Node.js ≥ 22.23.4**、**pnpm 11.28.5**（可用 `corepack enable` 与 `corepack prepare pnpm@11.28.5 --activate` 对齐版本）。

```bash
pnpm install        # 安装依赖
pnpm dev            # 启动本地开发服务器，默认 http://localhost:4321
pnpm build          # 生产构建，输出到 dist/
pnpm preview        # 本地预览已构建的站点，默认 http://localhost:4321
pnpm check          # Astro + TypeScript 类型/模板检查（astro check）
pnpm test:e2e       # 运行端到端 QA（scripts/qa.mjs），需要先有 preview 在 4321 端口
```

### 关于 `pnpm test:e2e`

`test:e2e` 不会自己启动服务器，也不会下载浏览器。正确顺序：

1. 终端 A：`pnpm build && pnpm preview`（默认 `http://localhost:4321`）；
2. 终端 B：`pnpm test:e2e`。

[scripts/qa.mjs](scripts/qa.mjs) 默认访问 `http://127.0.0.1:4321`，可用环境变量 `QA_BASE_URL` 覆盖（例如 PowerShell 里先执行 `$env:QA_BASE_URL = "http://localhost:4321"` 再 `pnpm test:e2e`）。它通过 `CHROME_PATH` 或系统已安装的 Chrome / Edge 启动 Playwright，因此本机需装有其一。脚本每次会重建 `qa-output/`，把截图与 `report.json` 写在其中；有失败时以非零状态退出。QA 对真实内容的隔离有明确断言：公开页面、归档、标签计数、RSS、sitemap 与 `/studio/` 只能出现正式文章；`/lab/` 与 5 份版式示例只能作为明确标注的样张存在，旧示例地址应返回 404。脚本也写死了正式文章的标题、路由、计数与部分界面文案，调整这些内容时请同步维护 `scripts/qa.mjs`；不要为了通过检查把示例混回 `src/content/posts/`。

其他脚本：`pnpm assets` 重新生成封面、示意图、OG 图与通用图标并写入 `public/`（仅维护视觉资产时使用，不会覆盖 `public/avatar/`）；其中 `cover-*.png`、`inline-signal.png` 是 `/lab/` 版式示例的样张素材，不属于正式文章。头像源文件与生成方式见 [avatar/README.md](avatar/README.md)。

## 目录结构

```text
remy_plog/
├── .github/workflows/deploy.yml # GitHub Actions：pnpm 构建并发布到 GitHub Pages
├── .pages.yml                  # Pages CMS 配置：正式文章集合（posts）、站点资料、媒体库、字段
├── astro.config.mjs            # Astro 配置：site、trailingSlash、unified/rehype、Shiki
├── avatar/                     # 原创头像资产库与生成脚本；本站在用版本已导出到 public/avatar/
├── package.json / pnpm-lock.yaml
├── tsconfig.json
├── public/                     # 原样发布的静态资源
│   ├── avatar/                 # R 徽记头像与站点图标：32 / 64 / 128 / 180 / 256 / 512 / 1024 px
│   ├── favicon.svg / apple-touch-icon.png / og-default.png # 通用素材（前两个不再被页面引用）
│   └── uploads/                # Pages CMS 上传目录 + 版式示例的封面与正文示意图
├── scripts/
│   ├── generate-assets.mjs     # 程序化生成所有位图素材（pnpm assets）
│   └── qa.mjs                  # 端到端 QA（pnpm test:e2e）
├── src/
│   ├── components/             # Header、Footer、CoverImage、PostCard、SignalConsole 等
│   ├── content.config.ts       # posts（正式文章）与 examples（版式示例）两个集合的 schema
│   ├── content/posts/          # 正式文章：Markdown + frontmatter（公开真实内容的唯一来源）
│   ├── content/examples/       # 5 份版式示例：只供 /lab/ 渲染，不进公开真实内容入口
│   ├── data/site.json          # 站点资料：名称、简介、关于、邮箱等
│   ├── data/career.ts          # 经历页与 /me/ 角色预览共用数据：可选公开的简历内容
│   ├── layouts/BaseLayout.astro
│   ├── lib/
│   │   ├── site.ts             # 读取并导出站点资料
│   │   ├── examples.ts         # 版式示例：排序、/lab/<id>/ 地址、主题与阅读估算
│   │   ├── posts.ts            # 正式文章：排序、URL、日期、阅读时长、标签
│   │   └── rehype-blog.mjs     # Markdown 渲染增强
│   ├── pages/                  # 文件路由：首页、个人主页 me、经历 experience、文章、归档、标签、关于、版式实验室 lab、作者直达的 studio、
│   │                           # rss.xml、sitemap.xml、robots.txt、404
│   └── styles/
│       ├── global.css          # 手写样式与主题变量
│       └── lab.css             # 版式实验室独立样式（与真实文章版式隔离）
└── docs/
    └── WRITING.md              # 给博主的写作指南
```

`qa-output/`、`dist/`、`.astro/` 等为本地生成物，已在 `.gitignore` 中忽略。

## 内容模型

站点有两个彼此隔离的 Astro Content Collection，均由 [src/content.config.ts](src/content.config.ts) 校验：

- **posts（正式文章）**：`src/content/posts/*.md`，是首页、归档、标签、RSS、sitemap、文章页和 `/studio/` 的唯一真实内容来源。当前只有 1 篇正式文章 `2026-12-27-cross-org-data-review.md`《数据库在别人的网络域里，批注连上传都传不进去》：从跨组织数据评审的批注上传断点讲起，说明把共享存储移到跨域可达的 SharePoint List 后，如何沿 Excel → VBA → Power Automate → SharePoint List → Unified Report 的链路保存并在数据刷新时带回最新批注。它的标签为 `tech`、`notes`，所以频道页只有这两个频道。
- **examples（版式示例）**：`src/content/examples/*.md`，只由 `/lab/` 索引和 5 个 `/lab/<id>/` 详情页读取（见 [src/lib/examples.ts](src/lib/examples.ts)），用于展示不同的文章版式；它们不是 Remy 的真实文章或经历，也不参与任何真实内容入口、计数、订阅或站点地图。

### 正式文章（posts）

文章是 `src/content/posts/` 下的 Markdown 文件（`.md`，集合未启用 MDX），是 `posts` 集合的唯一来源。frontmatter 支持五个字段：

| 字段 | 类型 | 是否必填 | 说明 |
| --- | --- | --- | --- |
| `title` | string（去首尾空白，非空） | 必填 | 文章标题；为空会导致校验失败 |
| `description` | string | 可选，默认 `""` | 卡片、文章导语、meta 描述与 RSS 中使用的摘要；为空时自动截取正文开头 |
| `date` | 日期（`z.coerce.date()`） | 必填 | 同时决定排序与显示日期；必须能解析为合法日期 |
| `cover` | string | 可选 | 分享封面图的公开路径，例如 `/uploads/my-cover.png`（正式文章按需填写或上传）；仅用于 Open Graph / Twitter / JSON-LD，不填时使用 `/og-default.png`。卡片与正文前不展示封面 |
| `tags` | string[] | 可选，默认 `[]` | 标签列表，每个标签一个词 |

最小文章 frontmatter 示例：

```yaml
---
title: "一篇文章的标题"
description: "一段可选的摘要。"
date: 2026-12-27T20:50:00+08:00
tags: [tech, notes]
---
```

要点：

- **没有草稿字段**：schema 中没有 `draft`，[src/lib/posts.ts](src/lib/posts.ts) 的 `getPublishedPosts()` 返回集合中的全部文章，按 `date` 降序。写 `draft: true` 不会隐藏文章；未来日期也不会被过滤，保存并部署后同样会公开。
- **排序与显示时区**：一律按 `Asia/Shanghai` 计算（包括归档按年分组）。
- **网址由文件名决定**：文章 URL 为 `/posts/<集合内 id>/`，即文件名去掉 `.md`。注意 `trailingSlash: 'always'` 与 `build.format: 'directory'`，规范地址以 `/` 结尾。文件名约定为 `YYYY-MM-DD-短名.md`（唯一正式文章是 `2026-12-27-cross-org-data-review.md`，其地址保持 `/posts/2026-12-27-cross-org-data-review/`）。
- **Pages CMS 新建的文件名规则**：`.pages.yml` 中模板为 `{year}-{month}-{day}-{hour}{minute}{second}.md`，生成的是创建时刻的时间戳文件名；这同样合法，只是一个由创建时间决定的网址。之后改标题不会改网址；手动重命名会让旧链接失效。
- **内部图片引用**：正文里写 `/uploads/<文件名>`（不要写 `public/uploads/...`，也不要写本机路径）。

### 版式示例（examples）

`src/content/examples/` 下有 5 份样张，与 `posts` 使用不同的 schema、不写入 `date`、也永远不会被 `getPublishedPosts()` 返回：

| 文件 | `order` | 展示内容 |
| --- | --- | --- |
| `echoes.md` | 1 | 封面、正文插图与引用 |
| `why-blog.md` | 2 | 纯文字长文排版 |
| `ai-tools.md` | 3 | GFM 表格 |
| `debugging.md` | 4 | 代码块 |
| `slow-weekend.md` | 5 | 列表与引用 |

它们的 frontmatter 包含 `title`、`description`、`kind: layout-demo`、`order`、`navLabel`、`format`、`summary`、`tone`、`cover`、`tags` 等展示字段；`kind` 固定为 `layout-demo`，`order` 为 1–5。样张的 `cover` 指向 `/uploads/cover-*.png`（`echoes` 另有正文插图 `/uploads/inline-signal.png`），这些素材只属于版式示例；样张里的标签、阅读时长、关键词等也都是演示数据，不进入站点频道或任何真实计数。

`/lab/` 的索引与每个详情页都会在标题之前明确标注「版式示例，非 Remy 的真实文章或经历」，正文结束处另有样张结束说明；所有实验室页面均为 `noindex, nofollow`，不加入 sitemap，也不出现在 RSS 或任何公开列表。5 份样张原先作为文章发布的地址（如 `/posts/2026-12-27-echoes/`）已不再生成并返回 404；`/lab/` 是公开页面，`noindex` 不是访问控制。

## 写作入口

1. **Pages CMS（推荐，正式文章）**：打开 <https://app.pagescms.org/github/remyD12138/remyd12138.github.io>，用 GitHub 登录（新设备可能需要重新登录；GitHub App 只应访问这一个博客仓库）。在左侧「文章」集合里新建或编辑条目：正文是 `rich-text` 可视化编辑器（`.pages.yml` 设置了 `switcher: false`，不显示源码切换），保存即 commit 到 GitHub；图片通过媒体库上传到 `public/uploads/` 并以 `/uploads/...` 引用。字段、排版、排查详见 [docs/WRITING.md](docs/WRITING.md)。`.pages.yml` 的 posts 集合只指向 `src/content/posts/`，因此可视化写作只会产出正式文章，不会动到版式示例。
2. **站内 `/studio/` 二次编辑台（作者直达）**：这个地址保留给维护者，不再从任何公开页面链接过去。打开 `/studio/`，既可以点「新建一篇文章」进入 Pages CMS，也可以在「旧文修订」列表里找到已发布文章，点「编辑」直达原条目的表单；旁边的「原文」回博客看线上页面。页面同时保留三步流程、保存前提醒和写作面板入口。它本身不保存内容，真正的编辑器在 Pages CMS。
3. **本地 Markdown**：直接用任意编辑器改 `src/content/posts/*.md`，`pnpm dev` 预览。适合批量改动或想离开浏览器写作的时候。版式示例在 `src/content/examples/`，只影响 `/lab/`，不是文章；新增或修改正式文章时不要改到 examples，反之亦然。

## 部署到 GitHub Pages

站点已由 GitHub Actions 构建并发布到 **<https://remyd12138.github.io/>**。工作流 [.github/workflows/deploy.yml](.github/workflows/deploy.yml) 已随源码推送到公开仓库 `remyD12138/remyD12138.github.io` 的 `main` 分支，GitHub Pages 的 Source 已设为 **GitHub Actions**。2026-12-27 首次部署成功：首页、归档、标签、关于、写作台、5 篇文章（当时这 5 篇都是版式示例；现在它们已迁到 `/lab/`，正式文章只有 1 篇）、RSS 与 sitemap 均返回 200，不存在的地址返回真正的 404 页面。下面是这套流程的维护说明。

### 1. 创建仓库并推送

- 推荐在 GitHub 账户 `remyD12138` 下新建**公开**仓库 `remyD12138.github.io`（这样站点位于域根，与本项目所有以 `/` 开头的站内链接、图片、`/studio/`、`/rss.xml` 等路径一致）。
- 在本地把项目推到这个仓库的 `main` 分支（务必包含 `pnpm-lock.yaml`：工作流用 pnpm 缓存与 `--frozen-lockfile` 安装依赖）。
- 若改用自定义域名或其他部署方式，必须保证站点由**域根**提供：`astro.config.mjs` 未设置 `base`，页面中大量链接是根绝对路径。若部署在 `/<repo>/` 子路径下，需要同步改 `base` 与这些链接，不能只改配置。

### 2. 已内置的工作流：`.github/workflows/deploy.yml`

工作流名为 `Deploy Remy to GitHub Pages`，没有使用 `withastro/action` 封装，而是直接组合 GitHub 官方的 Pages Action 与 pnpm/Node 环境，步骤全部在仓库的 [.github/workflows/deploy.yml](.github/workflows/deploy.yml) 里：

- **触发**：推送到 `main` 或手动 `workflow_dispatch`；`concurrency.group: pages` 且 `cancel-in-progress: false`，连续保存时正在进行的部署会先完成，后续运行依次排队，不会中途取消正在发布的版本。
- **权限**：`contents: read`、`pages: write`、`id-token: write`。
- **build 任务**：`actions/checkout@v7` → `pnpm/action-setup@v6`（pnpm 11.28.5）→ `actions/setup-node@v7`（Node 24，启用 pnpm 缓存）→ `actions/configure-pages@v6` → `pnpm install --frozen-lockfile` → `pnpm build` → `actions/upload-pages-artifact@v5` 上传 `./dist`。
- **deploy 任务**：依赖 build 成功，在 `github-pages` 环境中用 `actions/deploy-pages@v5` 发布，`page_url` 即部署地址。

因此要让部署成功：推送时带上 `.github/workflows/deploy.yml` 与 `pnpm-lock.yaml`；不要单独手改锁文件，否则 `--frozen-lockfile` 会失败。若以后升级 pnpm 或 Node，需要同步更新工作流与 `package.json` 的 `engines` / `packageManager`。Actions 产物不需要 `.nojekyll`（Pages 的 Actions 部署不经过 Jekyll）。

### 3. 在 GitHub 上开启 Pages

- 进入仓库 **Settings → Pages**，把 **Source** 设为 **GitHub Actions**。
- 首次推送到 `main`（或在 **Actions** 页手动运行 `Deploy Remy to GitHub Pages`），等待 build 与 deploy 两个任务成功，站点即可在 `https://remyd12138.github.io/` 访问。
- 之后每次推送 `main`（包括 Pages CMS 的保存）都会自动重新构建与发布；失败时可以在 Actions 里重跑。
- 如果之后换用自定义域名：在 `public/CNAME` 写入域名，把 `astro.config.mjs` 的 `site` 改为新地址，并保持不设 `base`；同时检查散落在页面里的硬编码域名（见[配置要点](#配置要点)）。

### 部署前检查清单

- [x] 本地构建、类型检查与端到端 QA 通过（预览在本机 `127.0.0.1:4321` 运行，Playwright 全量检查无失败）。
- [x] 推送内容包含 `.github/workflows/deploy.yml` 与 `pnpm-lock.yaml`；仓库为公开，Pages Source 为 GitHub Actions，工作流最小权限正确。
- [x] 工作流 build 与 deploy 成功，线上页面、静态资源、RSS、sitemap 与 404 行为已验证。
- [x] 公开历史中没有提交根目录的私人简历 PDF、密钥或 `.env`（见下节）。
- [x] 博主登录 Pages CMS 并授权 GitHub App 访问此仓库；修复 `.pages.yml` 的 `view.sort` 结构后，写作面板已能正常打开。
- [x] 用一篇 Pages CMS 同格式的临时文章验证「GitHub 提交 → Actions 构建部署 → 线上可见 → 删除后下线」；测试文章与删除记录保留在 Git 历史，不影响线上内容。
- [ ] 界面级确认：在已登录博主 GitHub 会话的浏览器里打开 Pages CMS，实际点击一次 **Save**（GitHub OAuth 登录需要博主本人的现有会话，自动化环境未持有该会话，因此这一步没有代为点击）。

### 发布验证记录

验证时间：2026-12-27（Asia/Shanghai），目标是公开仓库的 `main` 分支。

| 阶段 | 操作 | 证据 |
| --- | --- | --- |
| 写入 | 通过 GitHub Contents API 创建 `src/content/posts/2026-12-27180224.md`，标题「发布链路测试」，包含 `.pages.yml` 定义的 `title / description / date / tags / body` 字段 | commit `84191a8`；工作流 [run 52091987718](https://github.com/remyD12138/remyD12138.github.io/actions/runs/52091987718) 的 build 与 deploy 均 `success` |
| 线上确认 | 构建完成后访问文章页、首页和 RSS；文章页返回 `200` 且包含标题与正文，首页与 RSS 均包含这篇新文章 | <https://remyd12138.github.io/posts/2026-12-27180224/>（测试期间在线，现已按计划下线） |
| 清理 | 通过 GitHub Contents API 删除临时文章 | commit `4e4b124`；工作流 [run 52092182953](https://github.com/remyD12138/remyD12138.github.io/actions/runs/52092182953) 的 build 与 deploy 均 `success` |
| 清理后确认 | 文章页返回 `404`，首页与 RSS 不再包含测试文章；远端文章目录恢复为当时的 5 篇示例文章（其后这些版式示例已迁出到 `/lab/`，`src/content/posts/` 现只有 1 篇正式文章） | 首页与 RSS `200`，线上无残留临时内容 |

**验证边界**：测试文章的内容按 Pages CMS 的字段格式写入，并已用 Pages CMS 官方 3.9.0 schema 验证 `.pages.yml`；实际在 Pages CMS 网页里点击 **Save** 的界面级步骤没有由自动化代替执行，因为它依赖博主浏览器里已登录的 GitHub 会话。

## 配置要点

- **站点地址**：`astro.config.mjs` 的 `site: 'https://remyd12138.github.io'`（无尾部斜杠）；同时 `trailingSlash: 'always'`、`build.format: 'directory'`。另有 6 处硬编码了同一地址作为 fallback 或 JSON-LD/robots/RSS 的绝对 URL：`src/layouts/BaseLayout.astro`、`src/pages/index.astro`、`src/pages/robots.txt.ts`、`src/pages/rss.xml.ts`、`src/pages/sitemap.xml.ts`、`src/pages/posts/[id].astro`。换域名时只改 `astro.config.mjs` 不够，需要一并搜索替换。
- **站点文案与资料**：`src/data/site.json`（`name`、`title`、`tagline`、`description`、`intro`、`about`、`github`、`email`、`now`、`siteNote`），由 `src/lib/site.ts` 读取导出；`email` 留空时关于页与页脚不显示邮箱。Pages CMS 的「站点资料」可改其中大部分字段，但 `name` 与 `title` 不在表单里，靠 `settings.content.merge: true` 在保存时保留——若关掉 merge，在 CMS 里保存站点资料会丢掉这两个键。
- **经历与主页职业预览**：`src/data/career.ts` 是 `/experience/` 与 `/me/` 三张角色卡的唯一内容来源，含 `career`、`impactMetrics`、`roles`、`education`、`skillGroups`。修改经历时同时检查角色 `id`（用于 `/experience/#role-<id>` 锚点）与各角色 `tags` 数量，然后重新构建并推送即可；这部分不在 Pages CMS 的可视化表单里。切勿把简历 PDF、手机号或私人邮箱加入该文件。
- **Pages CMS**：`.pages.yml`。作者工作台 `/studio/` 里的工作区、新建和编辑地址集中在 `src/lib/posts.ts` 的 `pagesCmsLinks`、`postEditUrl`（`app.pagescms.org/github/remyD12138/remyd12138.github.io/...`）；`postEditUrl` 现在只被作者直达的 `/studio/` 使用，公开文章页不再渲染编辑链接。GitHub 用户名或仓库名变更时要同步改 `.pages.yml` 顶部注释、这两个导出与本文档。编辑旧文时保存的是同一个源文件，所以文章网址不变。
- **媒体库**：`media.input: public/uploads`（文件实际存放处）、`media.output: /uploads`（写进内容的公开路径）、`rename: random`（上传即随机文件名）、允许 `jpg / jpeg / png / webp / gif`，`maxsize: 5242880`（5 MB）。换目录时两处要成对修改，并同步迁移已有文件。
- **版式实验室 `/lab/`**：索引在 `src/pages/lab/index.astro`，详情页在 `src/pages/lab/[slug].astro`，内容来自 `src/content/examples/` 的 5 份样张，样式在独立的 `src/styles/lab.css`，列表元数据与 `/lab/<id>/` 地址由 `src/lib/examples.ts` 提供。两处页面都在标题之前统一渲染「版式示例，非 Remy 的真实文章或经历」的声明，每张卡片与样张页有「版式示例 · 非真实文章」徽标，正文结束处有样张结束说明，并通过 `BaseLayout` 的 `noindex` 输出 `noindex, nofollow`。实验室页面不得接入 `getPublishedPosts()`、标签收集、RSS、sitemap 或 `studio.astro`。
- **Markdown 渲染**：`astro.config.mjs` 中 `markdown.processor` 使用自建 `unified` 配置，注册 `rehype-slug`（标题锚点）与 `rehype-blog`（[src/lib/rehype-blog.mjs](src/lib/rehype-blog.mjs)：表格包 `.table-scroll`、图片懒加载、外链新窗口）。Shiki 主题为 `github-dark-default`。
- **主题**：默认 `data-theme="dark"`，`localStorage` 键 `remy-theme`，可选 `light`；`BaseLayout.astro` 的首屏内联脚本负责无闪烁恢复，`theme-color` 随之在 `#070A0F`（深）与 `#F3EFE6`（浅）之间切换。
- **头像与站点图标**：页面全部引用 `public/avatar/remy-r-*.png`：`BaseLayout.astro` 用 32 / 64 px 作 favicon、180 px 作 Apple Touch Icon；页头与页脚品牌标、主页卡片和文章作者位用 128 / 512 / 1024 px。头像是深墨底上荧光黄绿的 R 徽记，在两种主题下保持同一张图；个人主页的卡片容器与 CSS 光晕另写在 `src/styles/global.css` 的「personal homepage · /me/」段落。
- **质量脚本**：`pnpm test:e2e` 默认 base 为 `http://127.0.0.1:4321`，依赖本机 Chrome/Edge；`qa-output/` 自动重建。脚本断言真实内容只来自 `posts`（首页、归档、标签/频道、RSS、sitemap、`/studio/`），`/lab/` 与 5 份版式示例都有「版式示例」标注并带 `noindex`，旧示例与已移除标签的地址返回 404，公开读者页面不出现写作台、Pages CMS 或编辑入口。修改正式文章、实验室路由或作者工具时需同步维护脚本预期。

## 隐私与安全

- **保存即公开**：Pages CMS 保存会把内容 commit 到 GitHub 仓库。若仓库是公开的，文章、修订历史、删除过的内容都可能被看到；不要把密钥、密码、Token、个人证件、住址、未公开的他人信息写进正文、摘要、图片或 frontmatter。误发后仅删除文章不够——Git 历史仍在，需要重写历史并轮换相关凭据。
- **前端可见的一切都不是秘密**：`PUBLIC_` 环境变量与打包进站点的内容都是公开的。本项目当前不需要任何密钥即可构建。
- **简历数据的公开边界**：仓库根目录的简历 PDF 被 `.gitignore` 忽略，不应提交或放进 `public/`。`/experience/` 是安全公开版，只展示工作经历、成果、教育、技能与 GitHub 入口，不含手机号和私人邮箱；这些数据一旦推送就会进入公开仓库及其历史，编辑 `src/data/career.ts` 前先确认每一项都可以公开。将来若加入更多个人信息，请先删除再重新部署，不要只依赖页面不展示。
- **账号与权限**：Pages CMS 通过 GitHub App 获得授权，只授予所需仓库，不要勾选「所有仓库」；离开电脑时退出登录。GitHub Actions 权限按官方工作流最小化声明（`contents: read`、`pages: write`、`id-token: write`），不要在 workflow 里打印敏感信息。
- **本站自身**：无追踪、无广告、无第三方字体或脚本请求；`/studio/` 页面带 `noindex` 且不含任何凭据，只是入口说明。`/lab/` 索引与 5 个样张页同样带 `noindex, nofollow`，但它们是公开页面——`noindex` 只是搜索引擎收录提示，不是访问控制，不要在样张或说明里写私密信息。公开邮箱默认留空，填写后即公开。
- **本地文件**：`.gitignore` 已忽略 `node_modules/`、`dist/`、`.astro/`、`.env` 等生成物和根目录的简历 PDF；提交前仍建议 `git status` 核对，不要误提交 `.env`、私人笔记、带 EXIF 的原始照片。
- **依赖与链接**：保持锁文件提交；正文里的外链建议确认来源可信。`rehype-blog` 会为 `http(s)` 外链加 `target="_blank"` 与 `rel="noopener noreferrer"`。

## 致谢与许可

- 感谢 [Astro](https://astro.build/)、[Pages CMS](https://pagescms.org/)、[Playwright](https://playwright.dev/)、[sharp](https://sharp.pixelplumbing.com/) 以及 [Fontsource](https://fontsource.org/) 提供的开源工具与字体（Space Grotesk、JetBrains Mono 依各自 SIL Open Font License 授权）。
- 版式示例、站点文案与全部图形素材为本项目原创；`scripts/generate-assets.mjs` 程序化绘制 SVG 再用 sharp 渲染。
- **许可**：仓库目前没有 `LICENSE` 文件，`package.json` 也未声明许可证。在添加明确许可前，默认保留所有权利；如果希望他人复用，请由作者补上许可证文件后再在此说明。
