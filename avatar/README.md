# Remy · 信号日志 — 头像设计

为 Remy 的「信号日志 / Signal Log」画的两张面孔。**深墨底、荧光黄绿、青色载波、暖纸色**——延续站点的雷达环、大号 `R.` 字标与「把想法发射出去」的语气。

![头像总览：守台员与信号徽记](preview/00-overview.png)

> 这套文件只住在 `avatar/` 里，不会改动站点源码；挑一张喜欢的，直接上传即可。

---

## 先选一张

| 使用场景 | 推荐文件 |
| --- | --- |
| 日常主头像（深色界面、GitHub、社交平台） | **`png/keeper-dark-1024.png`**，或 `-512` / `-256` |
| 平台强制圆形，或希望小尺寸更干净 | `png/keeper-dark-circle-512.png`（或 `-256` / `-128`） |
| 浅色页面、纸质风排版、浅色主题站点 | `png/keeper-light-1024.png` |
| 极简、低调、偏个人品牌 / 文字落款 | `png/sigil-dark-1024.png` |
| 高对比、一眼可见、适合做封面或收藏夹图标 | `png/sigil-lime-1024.png` |
| 需要无圆角的方形原图 | `png/keeper-dark-square-1024.png` 或 `png/sigil-lime-square-1024.png` |

想一次看全四张主图，打开 [`preview/00-overview.png`](preview/00-overview.png) 即可。

---

## 两张面孔

### 01 · 守台员 / Signal Keeper（主推）

一台奶油色、带纸感与旧式收音机气质的守台机器人：头顶天线球亮着，两侧耳罩各有一枚调频钮，深色玻璃脸屏里是一对竖长荧光眼和一抹笑。胸前的荧光徽章上一小段声波被夹在两枚竖条之间，像一句正在播出的问候。

- **深墨版**：深墨圆角底上铺一层极细的荧光网格，雷达环从天线顶向外扩散，青色与黄绿色的星点是经过的载波。奶油机头的暖色与深墨底形成强对比，缩小后依然醒目。适合深色界面与社交平台。
- **浅纸版**：暖纸底、墨色描边、橄榄绿波纹。同一台机器换上了纸上贴纸的质感，天线杆改为墨色，柔和的黄绿光晕留在纸面上。适合浅色页面。

![守台员深墨版与浅纸版](preview/01-keeper.png)

### 02 · 信号徽记 / Signal Sigil（备选）

把大号粗体 `R` 与它的句号拆开来看：**句号就是发射源**。荧光方形点向外推出一圈圈雷达波纹，一颗青色载波点骑在环上；左上角是一行小字 `SIGNAL SOURCE · CH / 000`，像设备面板上的频道标识。

- **深墨版**：深墨底上纸白 `R`，荧光句号带着柔光，低调但细节耐看。
- **荧光线**：整块荧光黄绿底，墨色 `R` 与墨色句号，配青绿色载波点；高对比、强识别，缩小后仍是一眼能认出的 `R.`。

![信号徽记深墨版与荧光线](preview/02-sigil.png)

---

## 文件清单

```text
avatar/
├── build-avatar.mjs        # 矢量绘制、栅格导出、预览板生成
├── src/glyphs.json         # Space Grotesk / JetBrains Mono 的字形轮廓数据
├── svg/                    # 5 个矢量母版
├── png/                    # 5 个系列 × 6 种尺寸 + 2 张方形原图
├── preview/                # 3 张说明用预览图
└── README.md
```

### 变体与尺寸

| 变体前缀 | 设计 | 外形 | 导出 |
| --- | --- | --- | --- |
| `keeper-dark` | 守台员 · 深墨版（主推） | 圆角方形，透明角 | SVG + 1024 / 512 / 256 / 128 / 64 / 32 PNG |
| `keeper-dark-circle` | 守台员 · 深墨版 | 圆形，透明圆外背景 | SVG + 1024 / 512 / 256 / 128 / 64 / 32 PNG |
| `keeper-light` | 守台员 · 浅纸版 | 圆角方形，透明角 | SVG + 1024 / 512 / 256 / 128 / 64 / 32 PNG |
| `sigil-dark` | 信号徽记 · 深墨版 | 圆角方形，透明角 | SVG + 1024 / 512 / 256 / 128 / 64 / 32 PNG |
| `sigil-lime` | 信号徽记 · 荧光线 | 圆角方形，透明角 | SVG + 1024 / 512 / 256 / 128 / 64 / 32 PNG |
| `keeper-dark-square` | 守台员 · 深墨版 | 直角方形，满版 | 仅 1024 PNG |
| `sigil-lime-square` | 信号徽记 · 荧光线 | 直角方形，满版 | 仅 1024 PNG |

PNG 文件名规则为 `<变体>-<像素>.png`，例如 `png/keeper-dark-512.png` 是 512 × 512。`svg/` 中包含：

```text
keeper-dark.svg  keeper-dark-circle.svg  keeper-light.svg  sigil-dark.svg  sigil-lime.svg
```

两张 `preview/01-keeper.png`、`preview/02-sigil.png` 里还展示了 `keeper-dark-circle` 的真实像素阶梯（128 / 96 / 64 / 48 / 32 / 24）以及亮色徽记缩小后的效果；这些尺寸的小图由母版渲染而来，正式导出提供 1024 至 32 的六档。

### 透明底与裁切

- 圆角 / 圆形变体的**轮廓外是透明**的，可以放在任何网页底色或平台上；轮廓内是画面自带的深墨或暖纸底，不是透明图层。
- 头像的构图本身已按圆形裁切考虑：`keeper-dark-circle-*` 可直接用于任何圆形头像槽位，不必再二次裁剪。
- `svg/` 母版为原始矢量（含 SVG 滤镜与裁剪路径），适合继续改色或缩放；社交平台上传建议直接用 PNG。

---

## 重新生成

环境：仓库已安装的依赖即可（`sharp`），Node.js ≥ 22。无需联网、无需安装字体；在仓库根目录运行：

```bash
# 完整重建：SVG 母版 + 全部 PNG + 三张预览板
node avatar/build-avatar.mjs

# 只重建头像（SVG 母版 + PNG），跳过预览板
node avatar/build-avatar.mjs --avatars
```

生成器只写入 `avatar/svg/`、`avatar/png/` 与 `avatar/preview/`。文案、配色与构图都集中在 `avatar/build-avatar.mjs` 顶部和两个绘制函数中：

- `keeperSvg({ theme: 'dark' | 'light', shape: 'rounded' | 'circle' | 'square', title })`
- `sigilSvg({ palette: 'dark' | 'lime', shape: 'rounded' | 'circle' | 'square', title })`

预览板里的中文与等宽文字使用系统字体（Segoe UI / 微软雅黑 / Consolas）排版；若换了没有这些字体的机器，预览板只影响说明图本身，头像成品不受影响。`--avatars` 可以跳过预览板。

---

## 色彩与字体

| 角色 | 色值 |
| --- | --- |
| 深墨 / Ink | `#071018`、`#070A0F`（页面底）、`#10282E`（守台员底色外缘） |
| 荧光黄绿 / Lime | `#C8FF4D`，高光 `#E4FF8F` |
| 青色载波 / Cyan | `#5CE1E6` |
| 暖纸 / Paper | `#F4F1EA`，奶油机头由 `#FBF6E8` 过渡到 `#D5CAB2` |
| 浅纸底 | `#FCFAF3` → `#E9E1D1` |

字体部分：`R.` 取自 **Space Grotesk 700** 的 `R` 字形，频道小字取自 **JetBrains Mono 600**，两者均以 SIL Open Font License 1.1 发布，并已在 `avatar/src/glyphs.json` 中转为轮廓路径（不随包分发字体文件）。其余造型、配色、插图与排版均为本次为 Remy 原创绘制。

生成日期：2026-12-27。
