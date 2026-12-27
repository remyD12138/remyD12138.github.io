/**
 * Remy · Signal Log — avatar artwork generator
 * ------------------------------------------------------------------
 * Original procedural vector art, drawn for Remy's "Signal Log" identity:
 * ink night background, lime signal, cyan orbit, warm paper.
 *
 *   node avatar/build-avatar.mjs            regenerate everything
 *   node avatar/build-avatar.mjs --avatars  regenerate only avatars
 *
 * Dependencies: sharp (already in this repo) and Node.js >= 22.
 * Outputs: svg/ masters, png/ exports (32–1024), preview/ sheets.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const glyphs = JSON.parse(await readFile(path.join(here, 'src', 'glyphs.json'), 'utf8'));
const avatarOnly = process.argv.includes('--avatars');

/* ───────────────────────── palette ───────────────────────── */
const C = {
  ink: '#071018',
  inkDeep: '#050A0E',
  lemon: '#C8FF4D',
  lemonLight: '#E4FF8F',
  lemonPale: '#F0FFC2',
  cyan: '#5CE1E6',
  paper: '#F4F1EA',
  creamTop: '#FBF6E8',
  creamMid: '#F0EADA',
  creamLow: '#D5CAB2',
};

const SIZES = [1024, 512, 256, 128, 64, 32];
const OUT = {
  svg: path.join(here, 'svg'),
  png: path.join(here, 'png'),
  preview: path.join(here, 'preview'),
};

/* ═══════════════════════════════════════════════════════════
   01 · SIGNAL KEEPER — a warm paper-radio that keeps the signal
   ═══════════════════════════════════════════════════════════ */
function keeperDefs(id) {
  return `
  <defs>
    <radialGradient id="${id}bg" cx="50%" cy="42%" r="78%">
      <stop offset="0" stop-color="#10282E"/>
      <stop offset=".5" stop-color="#0A181F"/>
      <stop offset="1" stop-color="#04090D"/>
    </radialGradient>
    <radialGradient id="${id}lightBg" cx="50%" cy="40%" r="82%">
      <stop offset="0" stop-color="#FCFAF3"/>
      <stop offset=".55" stop-color="#F3EEE2"/>
      <stop offset="1" stop-color="#E9E1D1"/>
    </radialGradient>
    <pattern id="${id}gridLime" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M64 0H0V64" fill="none" stroke="${C.lemon}" stroke-opacity=".055" stroke-width="1.2"/>
    </pattern>
    <pattern id="${id}gridInk" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M64 0H0V64" fill="none" stroke="#14191D" stroke-opacity=".075" stroke-width="1.2"/>
    </pattern>
    <linearGradient id="${id}cream" x1="0" y1="0" x2=".75" y2="1">
      <stop offset="0" stop-color="${C.creamTop}"/>
      <stop offset=".52" stop-color="${C.creamMid}"/>
      <stop offset="1" stop-color="${C.creamLow}"/>
    </linearGradient>
    <linearGradient id="${id}creamEdge" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#C4B493"/>
      <stop offset="1" stop-color="#938366"/>
    </linearGradient>
    <linearGradient id="${id}screen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#12242C"/>
      <stop offset="1" stop-color="#050B0F"/>
    </linearGradient>
    <linearGradient id="${id}lime" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#F4FFD6"/>
      <stop offset=".45" stop-color="${C.lemonLight}"/>
      <stop offset="1" stop-color="${C.lemon}"/>
    </linearGradient>
    <radialGradient id="${id}orb" cx="38%" cy="32%" r="75%">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset=".35" stop-color="#F2FFD0"/>
      <stop offset="1" stop-color="${C.lemon}"/>
    </radialGradient>
    <linearGradient id="${id}jacket" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#15343E"/>
      <stop offset="1" stop-color="#091920"/>
    </linearGradient>
    <pattern id="${id}scan" width="8" height="8" patternUnits="userSpaceOnUse">
      <rect width="8" height="2" fill="#FFFFFF" fill-opacity=".035"/>
    </pattern>
    <filter id="${id}glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="18"/>
    </filter>
    <filter id="${id}glowSoft" x="-100%" y="-110%" width="300%" height="320%">
      <feGaussianBlur stdDeviation="34"/>
    </filter>
    <filter id="${id}lift" x="-30%" y="-30%" width="160%" height="180%">
      <feDropShadow dx="0" dy="30" stdDeviation="26" flood-color="#000000" flood-opacity=".55"/>
    </filter>
    <filter id="${id}liftLight" x="-30%" y="-30%" width="160%" height="180%">
      <feDropShadow dx="0" dy="22" stdDeviation="20" flood-color="#2D2814" flood-opacity=".30"/>
    </filter>
  </defs>`;
}

function keeperSvg({ theme = 'dark', shape = 'rounded', title = 'Remy · 守台员 / Signal Keeper' } = {}) {
  const id = 'k';
  const dark = theme === 'dark';
  const clipAttr = shape === 'circle' ? 'circle' : shape === 'square' ? 'square' : 'rounded';

  const ringOps = dark ? [0.34, 0.22, 0.17, 0.12, 0.09] : [0.46, 0.34, 0.25, 0.18, 0.12];
  const ringColor = dark ? C.lemon : '#557A16';
  const orbitColor = dark ? C.cyan : '#0B8B94';
  const speckA = dark ? C.lemon : '#6B8A20';
  const speckB = dark ? C.cyan : '#0B8B94';
  const lift = dark ? `url(#${id}lift)` : `url(#${id}liftLight)`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" role="img" aria-labelledby="title desc">
  <title id="title">${title}</title>
  <desc id="desc">A cream paper-radio character with glowing lime eyes, a smile, cyan cheeks and a transmitting antenna, drawn in ink, lime and cyan for Remy's Signal Log.</desc>
  ${keeperDefs(id)}
  <defs>
    <clipPath id="${id}rounded"><rect x="0" y="0" width="1024" height="1024" rx="216"/></clipPath>
    <clipPath id="${id}circle"><circle cx="512" cy="512" r="512"/></clipPath>
    <clipPath id="${id}square"><rect x="0" y="0" width="1024" height="1024"/></clipPath>
    <clipPath id="${id}screenClip"><rect x="300" y="410" width="424" height="272" rx="102"/></clipPath>
  </defs>
  <g clip-path="url(#${id}${clipAttr})">
    <!-- backdrop -->
    <rect width="1024" height="1024" fill="url(#${id}${dark ? 'bg' : 'lightBg'})"/>
    <rect width="1024" height="1024" fill="url(#${id}${dark ? 'gridLime' : 'gridInk'})"/>

    <!-- broadcast field radiating from the antenna tip -->
    <g fill="none" stroke="${ringColor}">
      <circle cx="512" cy="196" r="96" stroke-opacity="${ringOps[0]}" stroke-width="2.5"/>
      <circle cx="512" cy="196" r="182" stroke-opacity="${ringOps[1]}" stroke-width="2.5" stroke-dasharray="3 13"/>
      <circle cx="512" cy="196" r="282" stroke-opacity="${ringOps[2]}" stroke-width="2.5"/>
      <circle cx="512" cy="196" r="398" stroke-opacity="${ringOps[3]}" stroke-width="2.5" stroke-dasharray="3 15"/>
      <circle cx="512" cy="196" r="532" stroke-opacity="${ringOps[4]}" stroke-width="2.5"/>
    </g>
    <circle cx="512" cy="196" r="282" fill="none" stroke="${orbitColor}" stroke-opacity="${dark ? 0.55 : 0.7}" stroke-width="9" stroke-linecap="round" stroke-dasharray="2 180" stroke-dashoffset="-26" transform="rotate(-38 512 196)"/>
    <circle cx="512" cy="196" r="398" fill="none" stroke="${orbitColor}" stroke-opacity="${dark ? 0.72 : 0.82}" stroke-width="12" stroke-linecap="round" stroke-dasharray="1 310" stroke-dashoffset="-120" transform="rotate(31 512 196)"/>
    <circle cx="720" cy="299" r="7" fill="${orbitColor}" opacity=".9"/>
    <g opacity="${dark ? 0.62 : 0.68}">
      <g fill="${speckA}">
        <circle cx="162" cy="212" r="3.4"/><circle cx="854" cy="136" r="3"/><circle cx="128" cy="712" r="2.6"/>
        <circle cx="888" cy="806" r="3.2"/><circle cx="250" cy="124" r="2.2"/><circle cx="800" cy="920" r="2.4"/>
      </g>
      <g fill="${speckB}">
        <circle cx="206" cy="330" r="3"/><circle cx="838" cy="380" r="2.8"/><circle cx="116" cy="560" r="2.8"/>
      </g>
    </g>

    <!-- warm aura behind the keeper -->
    <ellipse cx="512" cy="600" rx="365" ry="330" fill="${dark ? C.lemon : '#D9F27F'}" opacity="${dark ? 0.085 : 0.30}" filter="url(#${id}glowSoft)"/>

    <!-- broadcast arcs -->
    <g fill="none" stroke="${dark ? C.lemon : '#4C760C'}" stroke-linecap="round">
      <path d="M 438 146 A 90 90 0 0 0 438 250" stroke-width="12" stroke-opacity="${dark ? 0.92 : 0.95}"/>
      <path d="M 586 146 A 90 90 0 0 1 586 250" stroke-width="12" stroke-opacity="${dark ? 0.92 : 0.95}"/>
      <path d="M 398 116 A 138 138 0 0 0 398 280" stroke-width="10" stroke-opacity="${dark ? 0.5 : 0.48}"/>
      <path d="M 626 116 A 138 138 0 0 1 626 280" stroke-width="10" stroke-opacity="${dark ? 0.5 : 0.48}"/>
    </g>

    <!-- torso: neck, jacket, collar, signal badge -->
    <rect x="470" y="770" width="84" height="76" rx="26" fill="#122B34"/>
    <path d="M 300 1024 C 300 878 384 812 512 812 C 640 812 724 878 724 1024 Z" fill="url(#${id}jacket)"/>
    <path d="M 322 1024 C 322 900 394 824 512 824 C 630 824 702 900 702 1024" fill="none" stroke="${C.lemon}" stroke-opacity="${dark ? 0.28 : 0.45}" stroke-width="3"/>
    <rect x="440" y="800" width="144" height="50" rx="25" fill="#08161C" stroke="${C.lemon}" stroke-opacity=".55" stroke-width="3"/>
    <circle cx="512" cy="825" r="8" fill="${C.lemon}"/>
    <g>
      <rect x="350" y="902" width="108" height="68" rx="22" fill="${C.lemon}"/>
      <g fill="${C.ink}">
        <rect x="372" y="932" width="8" height="16" rx="4"/>
        <rect x="387" y="922" width="8" height="36" rx="4"/>
        <rect x="402" y="914" width="8" height="52" rx="4"/>
        <rect x="417" y="926" width="8" height="28" rx="4"/>
        <rect x="432" y="936" width="8" height="10" rx="4"/>
      </g>
    </g>

    <!-- antenna -->
    <line x1="512" y1="356" x2="512" y2="200" stroke="${dark ? '#E9E1CE' : '#13262E'}" stroke-width="15" stroke-linecap="round"/>
    <line x1="507" y1="350" x2="507" y2="214" stroke="${dark ? '#FFFDF6' : '#5E7B85'}" stroke-width="4" stroke-linecap="round" opacity="${dark ? 0.7 : 0.7}"/>

    <!-- side knobs / headphones -->
    <g filter="${lift}">
      <rect x="160" y="488" width="130" height="186" rx="58" fill="url(#${id}cream)"${dark ? '' : ' stroke="#102229" stroke-width="5"'}/>
      <rect x="734" y="488" width="130" height="186" rx="58" fill="url(#${id}cream)"${dark ? '' : ' stroke="#102229" stroke-width="5"'}/>
    </g>
    ${dark ? `<rect x="162" y="490" width="126" height="182" rx="56" fill="none" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="3"/>
    <rect x="736" y="490" width="126" height="182" rx="56" fill="none" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="3"/>` : ''}
    <path d="M 200 668 Q 180 652 186 610" fill="none" stroke="${dark ? '#B6A88C' : '#A79777'}" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>
    <path d="M 824 668 Q 844 652 838 610" fill="none" stroke="${dark ? '#B6A88C' : '#A79777'}" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>
    <circle cx="225" cy="581" r="34" fill="${C.ink}"/>
    <circle cx="799" cy="581" r="34" fill="${C.ink}"/>
    <circle cx="225" cy="581" r="15" fill="${C.lemon}"/>
    <circle cx="799" cy="581" r="15" fill="${C.cyan}"/>
    <circle cx="225" cy="581" r="34" fill="none" stroke="${C.lemon}" stroke-opacity="${dark ? 0.38 : 0.55}" stroke-width="2.5"/>
    <circle cx="799" cy="581" r="34" fill="none" stroke="${C.cyan}" stroke-opacity="${dark ? 0.4 : 0.6}" stroke-width="2.5"/>

    <!-- head: chunky cream transceiver -->
    <g filter="${lift}">
      <rect x="236" y="358" width="552" height="448" rx="136" fill="url(#${id}creamEdge)"${dark ? '' : ' stroke="#102229" stroke-width="5"'}/>
      <rect x="236" y="346" width="552" height="446" rx="136" fill="url(#${id}cream)"${dark ? '' : ' stroke="#102229" stroke-width="5"'}/>
    </g>
    <rect x="238" y="348" width="548" height="442" rx="134" fill="none" stroke="#FFFFFF" stroke-opacity="${dark ? 0.55 : 0.48}" stroke-width="3.5"/>
    <path d="M 288 404 C 304 370 338 358 384 358 H 500" fill="none" stroke="#FFFFFF" stroke-opacity="${dark ? 0.62 : 0.72}" stroke-width="7" stroke-linecap="round"/>

    <!-- face screen -->
    <rect x="294" y="404" width="436" height="284" rx="109" fill="none" stroke="${dark ? '#B5A88C' : '#9C8C6D'}" stroke-opacity=".8" stroke-width="4"/>
    <rect x="300" y="410" width="424" height="272" rx="102" fill="url(#${id}screen)"/>
    <g clip-path="url(#${id}screenClip)">
      <rect x="300" y="410" width="424" height="272" fill="url(#${id}scan)"/>
      <ellipse cx="512" cy="672" rx="205" ry="70" fill="${C.lemon}" opacity=".09" filter="url(#${id}glow)"/>
      <path d="M 300 510 L 724 402 L 724 452 L 300 566 Z" fill="#FFFFFF" opacity=".045"/>
    </g>
    <rect x="300" y="410" width="424" height="272" rx="102" fill="none" stroke="#FFFFFF" stroke-opacity=".12" stroke-width="3"/>

    <!-- eyes: glowing signal pills -->
    <g filter="url(#${id}glow)" opacity=".9">
      <rect x="388" y="490" width="64" height="106" rx="32" fill="${C.lemon}"/>
      <rect x="572" y="490" width="64" height="106" rx="32" fill="${C.lemon}"/>
    </g>
    <rect x="388" y="490" width="64" height="106" rx="32" fill="url(#${id}lime)"/>
    <rect x="572" y="490" width="64" height="106" rx="32" fill="url(#${id}lime)"/>
    <rect x="400" y="504" width="15" height="30" rx="7.5" fill="#FFFFFF" opacity=".72"/>
    <rect x="584" y="504" width="15" height="30" rx="7.5" fill="#FFFFFF" opacity=".72"/>

    <!-- smile: a little carrier wave -->
    <path d="M 468 620 Q 512 660 556 620" fill="none" stroke="${C.lemon}" stroke-width="16" stroke-linecap="round" filter="url(#${id}glow)" opacity=".75"/>
    <path d="M 468 620 Q 512 660 556 620" fill="none" stroke="url(#${id}lime)" stroke-width="16" stroke-linecap="round"/>

    <!-- cyan cheeks -->
    <g filter="url(#${id}glow)" opacity=".7">
      <circle cx="352" cy="592" r="12" fill="${C.cyan}"/>
      <circle cx="672" cy="592" r="12" fill="${C.cyan}"/>
    </g>
    <circle cx="352" cy="592" r="10" fill="${C.cyan}"/>
    <circle cx="672" cy="592" r="10" fill="${C.cyan}"/>

    <!-- antenna orb -->
    <circle cx="512" cy="196" r="78" fill="${C.lemon}" opacity="${dark ? 0.5 : 0.4}" filter="url(#${id}glowSoft)"/>
    <circle cx="512" cy="196" r="38" fill="${C.lemon}" opacity=".85" filter="url(#${id}glow)"/>
    <circle cx="512" cy="196" r="29" fill="url(#${id}orb)"${dark ? '' : ' stroke="#64861A" stroke-width="3"'}/>
    <circle cx="503" cy="186" r="7" fill="#FFFFFF" opacity=".9"/>
    ${dark ? `<circle cx="512" cy="196" r="29" fill="none" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="2.5"/>` : ''}
  </g>
  ${shape === 'rounded' ? `<rect x="1.5" y="1.5" width="1021" height="1021" rx="214.5" fill="none" stroke="${dark ? C.lemon : '#14191D'}" stroke-opacity="${dark ? 0.18 : 0.16}" stroke-width="3"/>` : ''}
</svg>`;
}

/* ═══════════════════════════════════════════════════════════
   02 · SIGNAL SIGIL — the "R." wordmark as a transmitter
   ═══════════════════════════════════════════════════════════ */
function sigilSvg({ palette = 'dark', shape = 'rounded', title = 'Remy · 信号徽记 / Signal Sigil' } = {}) {
  const id = 's';
  const bright = palette === 'lime';
  const clipAttr = shape === 'circle' ? 'circle' : shape === 'square' ? 'square' : 'rounded';
  const ringColor = bright ? '#0A1510' : C.lemon;
  const ringOps = bright ? [0.42, 0.24, 0.18, 0.12, 0.08] : [0.62, 0.4, 0.26, 0.18, 0.11];
  const orbitColor = bright ? '#075E66' : C.cyan;
  const labelFill = bright ? '#0A1510' : C.lemon;
  const labelOp = bright ? 0.84 : 0.94;
  const liftFlood = bright ? '#3A5400' : '#000000';
  const liftOp = bright ? 0.3 : 0.6;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" role="img" aria-labelledby="title desc">
  <title id="title">${title}</title>
  <desc id="desc">A bold "R." monogram: Signal Log's lime square period acts as a transmitter, radiating concentric rings across the tile.</desc>
  <defs>
    <radialGradient id="${id}bg" cx="50%" cy="46%" r="78%">
      <stop offset="0" stop-color="#10282E"/>
      <stop offset=".52" stop-color="#0A1920"/>
      <stop offset="1" stop-color="#04090D"/>
    </radialGradient>
    <radialGradient id="${id}limeBg" cx="42%" cy="34%" r="86%">
      <stop offset="0" stop-color="#E6FF9C"/>
      <stop offset=".5" stop-color="#CDFF5B"/>
      <stop offset="1" stop-color="#B2EB30"/>
    </radialGradient>
    <pattern id="${id}gridLime" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M64 0H0V64" fill="none" stroke="${C.lemon}" stroke-opacity=".06" stroke-width="1.2"/>
    </pattern>
    <pattern id="${id}gridInk" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M64 0H0V64" fill="none" stroke="#0A1510" stroke-opacity=".075" stroke-width="1.2"/>
    </pattern>
    <radialGradient id="${id}dot" cx="35%" cy="30%" r="80%">
      <stop offset="0" stop-color="#F6FFDC"/>
      <stop offset=".4" stop-color="#DCFF72"/>
      <stop offset="1" stop-color="${C.lemon}"/>
    </radialGradient>
    <linearGradient id="${id}inkDot" x1="0" y1="0" x2=".8" y2="1">
      <stop offset="0" stop-color="#15261F"/>
      <stop offset="1" stop-color="#07100C"/>
    </linearGradient>
    <clipPath id="${id}rounded"><rect width="1024" height="1024" rx="216"/></clipPath>
    <clipPath id="${id}circle"><circle cx="512" cy="512" r="512"/></clipPath>
    <clipPath id="${id}square"><rect width="1024" height="1024"/></clipPath>
    <filter id="${id}dotGlow" x="-160%" y="-160%" width="420%" height="420%">
      <feGaussianBlur stdDeviation="28"/>
    </filter>
    <filter id="${id}lift" x="-30%" y="-30%" width="160%" height="180%">
      <feDropShadow dx="0" dy="24" stdDeviation="24" flood-color="${liftFlood}" flood-opacity="${liftOp}"/>
    </filter>
  </defs>
  <g clip-path="url(#${id}${clipAttr})">
    <rect width="1024" height="1024" fill="url(#${id}${bright ? 'limeBg' : 'bg'})"/>
    <rect width="1024" height="1024" fill="url(#${id}${bright ? 'gridInk' : 'gridLime'})"/>

    <!-- rings radiate from the square period at (723, 690) -->
    <g fill="none" stroke="${ringColor}">
      <circle cx="723" cy="690" r="150" stroke-opacity="${ringOps[0]}" stroke-width="6"/>
      <circle cx="723" cy="690" r="252" stroke-opacity="${ringOps[1]}" stroke-width="3.5"/>
      <circle cx="723" cy="690" r="372" stroke-opacity="${ringOps[2]}" stroke-width="3.5" stroke-dasharray="4 16"/>
      <circle cx="723" cy="690" r="506" stroke-opacity="${ringOps[3]}" stroke-width="3.5"/>
      <circle cx="723" cy="690" r="664" stroke-opacity="${ringOps[4]}" stroke-width="3.5"/>
    </g>

    <!-- cyan carrier dot riding the second ring -->
    <g>
      <circle cx="868" cy="484" r="24" fill="${orbitColor}" opacity=".16"/>
      <circle cx="868" cy="484" r="12" fill="${orbitColor}"/>
      <circle cx="868" cy="484" r="25" fill="none" stroke="${orbitColor}" stroke-opacity=".55" stroke-width="3"/>
    </g>

    <!-- signal source label, outlined JetBrains Mono -->
    <g fill="${labelFill}" opacity="${labelOp}">${glyphs.labelGroup}</g>

    <!-- R. — Space Grotesk 700 outlined -->
    <g filter="url(#${id}lift)" fill="${bright ? '#08130E' : C.paper}">
      <g transform="translate(198.16 744) scale(0.74 -0.74)"><path d="${glyphs.sigilR}"/></g>
    </g>

    <!-- the transmitting period -->
    ${bright ? '' : `<circle cx="723" cy="690" r="62" fill="${C.lemon}" opacity=".55" filter="url(#${id}dotGlow)"/>`}
    <g filter="url(#${id}lift)">
      <rect x="669" y="636" width="108" height="108" rx="24" fill="${bright ? `url(#${id}inkDot)` : `url(#${id}dot)`}"/>
    </g>
    ${bright ? '' : `<circle cx="698" cy="662" r="12" fill="#FFFFFF" opacity=".38"/>`}
  </g>
  ${shape === 'rounded' ? `<rect x="1.5" y="1.5" width="1021" height="1021" rx="214.5" fill="none" stroke="${bright ? '#0A1510' : C.lemon}" stroke-opacity="${bright ? 0.2 : 0.18}" stroke-width="3"/>` : ''}
</svg>`;
}

/* ═══════════════════════════════════════════════════════════
   RENDER — masters + size ladder
   ═══════════════════════════════════════════════════════════ */
const VARIANTS = [
  {
    name: 'keeper-dark',
    svg: keeperSvg({ theme: 'dark' }),
    sizes: SIZES,
  },
  {
    name: 'keeper-dark-circle',
    svg: keeperSvg({ theme: 'dark', shape: 'circle' }),
    sizes: SIZES,
  },
  {
    name: 'keeper-light',
    svg: keeperSvg({ theme: 'light' }),
    sizes: SIZES,
  },
  {
    name: 'sigil-dark',
    svg: sigilSvg({ palette: 'dark' }),
    sizes: SIZES,
  },
  {
    name: 'sigil-lime',
    svg: sigilSvg({ palette: 'lime' }),
    sizes: SIZES,
  },
];
const SVG_FILES = new Set(['keeper-dark', 'keeper-dark-circle', 'keeper-light', 'sigil-dark', 'sigil-lime']);
const EXTRA = [
  { name: 'keeper-dark-square', svg: keeperSvg({ theme: 'dark', shape: 'square' }), sizes: [1024] },
  { name: 'sigil-lime-square', svg: sigilSvg({ palette: 'lime', shape: 'square' }), sizes: [1024] },
];

async function renderVariants() {
  await mkdir(OUT.svg, { recursive: true });
  await mkdir(OUT.png, { recursive: true });

  for (const v of [...VARIANTS, ...EXTRA]) {
    await sharp(Buffer.from(v.svg), { density: 192 })
      .resize(1024, 1024)
      .png({ compressionLevel: 9, adaptiveFiltering: true, effort: 8 })
      .toBuffer()
      .then(async (master) => {
        if (SVG_FILES.has(v.name)) {
          await writeFile(path.join(OUT.svg, `${v.name}.svg`), v.svg, 'utf8');
        }
        for (const size of v.sizes) {
          const file = path.join(OUT.png, `${v.name}-${size}.png`);
          if (size === 1024) {
            await writeFile(file, master);
          } else {
            await sharp(master).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(file);
          }
        }
        console.log(`  ✓ ${v.name} — ${v.sizes.join(', ')}`);
      });
  }
}

/* ═══════════════════════════════════════════════════════════
   PREVIEW SHEETS — shareable catalogue of the avatar set
   ═══════════════════════════════════════════════════════════ */
const SANS = "'Segoe UI', 'Microsoft YaHei', 'PingFang SC', sans-serif";
const MONO = "Consolas, 'Courier New', monospace";
const P = {
  bg: '#070A0F',
  paper: '#F4F1EA',
  lemon: '#C8FF4D',
  cyan: '#5CE1E6',
  textSoft: '#A4B3BC',
  monoDim: '#7F929C',
  monoFaint: '#61727C',
};

const dataUriCache = new Map();
async function pngUri(name, size) {
  const key = `${name}-${size}`;
  if (dataUriCache.has(key)) return dataUriCache.get(key);
  let buf;
  if (SIZES.includes(size)) {
    buf = await readFile(path.join(OUT.png, `${name}-${size}.png`));
  } else {
    const master = await readFile(path.join(OUT.png, `${name}-1024.png`));
    buf = await sharp(master).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();
  }
  const uri = `data:image/png;base64,${buf.toString('base64')}`;
  dataUriCache.set(key, uri);
  return uri;
}

const previewDefs = (id) => `
  <defs>
    <pattern id="${id}grid" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M64 0H0V64" fill="none" stroke="${P.paper}" stroke-opacity=".035" stroke-width="1.2"/>
    </pattern>
    <filter id="${id}blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter>
    <linearGradient id="${id}card" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#101C24"/>
      <stop offset="1" stop-color="#080F15"/>
    </linearGradient>
  </defs>`;

const previewBase = (id, w, h, glow = P.lemon) => `
  ${previewDefs(id)}
  <rect width="${w}" height="${h}" fill="${P.bg}"/>
  <rect width="${w}" height="${h}" fill="url(#${id}grid)"/>
  <ellipse cx="230" cy="40" rx="620" ry="330" fill="${glow}" opacity=".07" filter="url(#${id}blur)"/>
  <ellipse cx="1420" cy="80" rx="460" ry="300" fill="${P.cyan}" opacity=".045" filter="url(#${id}blur)"/>`;

const previewHeader = (eyebrow, right) => `
  <rect x="72" y="62" width="38" height="5" fill="${P.lemon}"/>
  <text x="126" y="82" font-family="${MONO}" font-size="22" letter-spacing="5" fill="${P.lemon}">${eyebrow}</text>
  <text x="1528" y="82" text-anchor="end" font-family="${MONO}" font-size="20" letter-spacing="3" fill="${P.monoDim}">${right}</text>`;

async function overviewSheet() {
  const keeper = await pngUri('keeper-dark', 512);
  const sigil = await pngUri('sigil-lime', 512);
  const swatches = [
    ['#071018', 'INK', '070A0F'],
    ['#C8FF4D', 'LIME', 'C8FF4D'],
    ['#5CE1E6', 'CYAN', '5CE1E6'],
    ['#F4F1EA', 'PAPER', 'F4F1EA'],
  ];
  const swatchSvg = swatches.map(([fill, name, hex], i) => {
    const x = 72 + i * 232;
    const stroke = i === 0 ? ' stroke="#F4F1EA" stroke-opacity=".28" stroke-width="1.5"' : '';
    return `<rect x="${x}" y="1066" width="24" height="24" rx="7" fill="${fill}"${stroke}/>
      <text x="${x + 36}" y="1084" font-family="${MONO}" font-size="18" letter-spacing="1.5" fill="#9FB0B9">${name} <tspan fill="#61727C">#${hex}</tspan></text>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1120" viewBox="0 0 1600 1120">
    ${previewBase('ov', 1600, 1120)}
    ${previewHeader('REMY · SIGNAL LOG / AVATAR STUDIES', 'CH / 000 · EST. 2026')}
    <text x="68" y="190" font-family="${SANS}" font-weight="700" font-size="72" letter-spacing="1" fill="${P.paper}">两张面孔，同一个<tspan fill="${P.lemon}">信号源。</tspan></text>
    <text x="72" y="246" font-family="${SANS}" font-size="26" fill="${P.textSoft}">主推「守台员」；若你更偏爱极简、利落的图形，也有「信号徽记」可选。</text>

    <g>
      <rect x="72" y="292" width="712" height="700" rx="34" fill="url(#ovcard)" stroke="#F4F1EA" stroke-opacity=".09" stroke-width="1.5"/>
      <text x="112" y="344" font-family="${MONO}" font-size="20" letter-spacing="4" fill="${P.lemon}">01 / PRIMARY</text>
      <image href="${keeper}" x="172" y="354" width="512" height="512"/>
      <text x="112" y="922" font-family="${SANS}" font-weight="700" font-size="38" fill="${P.paper}">守台员 <tspan font-family="${MONO}" font-weight="400" font-size="21" letter-spacing="3.5" fill="${P.lemon}">SIGNAL KEEPER</tspan></text>
      <text x="112" y="962" font-family="${SANS}" font-size="23" fill="${P.textSoft}">一台奶油纸感收音机，替你把闪念发射出去。</text>
    </g>

    <g>
      <rect x="816" y="292" width="712" height="700" rx="34" fill="url(#ovcard)" stroke="#F4F1EA" stroke-opacity=".09" stroke-width="1.5"/>
      <text x="856" y="344" font-family="${MONO}" font-size="20" letter-spacing="4" fill="${P.lemon}">02 / ALTERNATE</text>
      <image href="${sigil}" x="916" y="354" width="512" height="512"/>
      <text x="856" y="922" font-family="${SANS}" font-weight="700" font-size="38" fill="${P.paper}">信号徽记 <tspan font-family="${MONO}" font-weight="400" font-size="21" letter-spacing="3.5" fill="${P.lemon}">SIGNAL SIGIL</tspan></text>
      <text x="856" y="962" font-family="${SANS}" font-size="23" fill="${P.textSoft}">把句号变成发射源：R. 字标 × 向外扩散的雷达波纹。</text>
    </g>

    <line x1="72" y1="1044" x2="1528" y2="1044" stroke="${P.paper}" stroke-opacity=".09" stroke-width="1.5"/>
    ${swatchSvg}
    <text x="1528" y="1084" text-anchor="end" font-family="${MONO}" font-size="18" letter-spacing="2" fill="${P.monoFaint}">ORIGINAL VECTOR ARTWORK · 2026</text>
  </svg>`;
  return svg;
}

async function keeperSheet() {
  const keeperDark = await pngUri('keeper-dark', 512);
  const keeperLight = await pngUri('keeper-light', 512);
  const ladder = [128, 96, 64, 48, 32, 24];
  const gap = 34;
  const total = ladder.reduce((a, b) => a + b, 0) + gap * (ladder.length - 1);
  let x = Math.round(800 - total / 2) + 120;
  const rowY = 1108;
  let circles = '';
  let labels = '';
  for (const s of ladder) {
    const uri = await pngUri('keeper-dark-circle', s);
    circles += `<image href="${uri}" x="${x}" y="${rowY - s / 2}" width="${s}" height="${s}"/>`;
    labels += `<text x="${x + s / 2}" y="${1188}" text-anchor="middle" font-family="${MONO}" font-size="17" fill="${P.monoDim}">${s}</text>`;
    x += s + gap;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1220" viewBox="0 0 1600 1220">
    ${previewBase('kp', 1600, 1220)}
    ${previewHeader('01 / SIGNAL KEEPER', 'PRIMARY AVATAR · DARK / LIGHT')}
    <text x="68" y="190" font-family="${SANS}" font-weight="700" font-size="72" letter-spacing="1" fill="${P.paper}">守台员，<tspan fill="${P.lemon}">值机中。</tspan></text>
    <text x="72" y="246" font-family="${SANS}" font-size="26" fill="${P.textSoft}">奶油色收音机与一对发光信号眼。深墨底为主，浅纸底适配站点的浅色主题。</text>

    <g>
      <rect x="72" y="280" width="712" height="600" rx="34" fill="url(#kpkard)" stroke="#F4F1EA" stroke-opacity=".09" stroke-width="1.5"/>
      <image href="${keeperDark}" x="172" y="344" width="512" height="512"/>
      <rect x="102" y="292" width="166" height="36" rx="18" fill="#12212A" stroke="${P.lemon}" stroke-opacity=".4" stroke-width="1.5"/>
      <text x="185" y="317" text-anchor="middle" font-family="${MONO}" font-size="17" letter-spacing="1.5" fill="${P.lemon}">DARK · 深墨</text>
    </g>
    <text x="72" y="930" font-family="${SANS}" font-weight="700" font-size="34" fill="${P.paper}">守台员 · 深墨版</text>
    <text x="72" y="968" font-family="${SANS}" font-size="22" fill="${P.textSoft}">用于深色界面、GitHub 与社交平台；圆角透明底，可直接上传。</text>

    <g>
      <rect x="816" y="280" width="712" height="600" rx="34" fill="#EDE6D8" stroke="#14191D" stroke-opacity=".12" stroke-width="1.5"/>
      <image href="${keeperLight}" x="916" y="344" width="512" height="512"/>
      <rect x="846" y="292" width="166" height="36" rx="18" fill="#FBF8F1" stroke="#14191D" stroke-opacity=".16" stroke-width="1.5"/>
      <text x="929" y="317" text-anchor="middle" font-family="${MONO}" font-size="17" letter-spacing="1.5" fill="#3F5D00">LIGHT · 浅纸</text>
    </g>
    <text x="816" y="930" font-family="${SANS}" font-weight="700" font-size="34" fill="${P.paper}">守台员 · 浅纸版</text>
    <text x="816" y="968" font-family="${SANS}" font-size="22" fill="${P.textSoft}">用于浅色页面与纸质风排版；深墨描边，自带一点贴纸感。</text>

    <line x1="72" y1="1014" x2="1528" y2="1014" stroke="${P.paper}" stroke-opacity=".09" stroke-width="1.5"/>
    <text x="72" y="1052" font-family="${MONO}" font-size="20" letter-spacing="3.5" fill="${P.lemon}">SIZE LADDER / 圆形裁切</text>
    <text x="72" y="1084" font-family="${SANS}" font-size="21" fill="${P.monoDim}">缩到 24 px，表情还在。</text>
    <text x="1528" y="1052" text-anchor="end" font-family="${MONO}" font-size="18" letter-spacing="2" fill="${P.monoFaint}">ACTUAL PIXEL SIZES · CIRCLE MASK</text>
    ${circles}
    ${labels}
  </svg>`;
  return svg;
}

async function sigilSheet() {
  const sigilDark = await pngUri('sigil-dark', 512);
  const sigilLime = await pngUri('sigil-lime', 512);
  const ladder = [128, 96, 64, 48, 32, 24];
  const gap = 34;
  const total = ladder.reduce((a, b) => a + b, 0) + gap * (ladder.length - 1);
  let x = Math.round(800 - total / 2) + 120;
  const rowY = 1108;
  let tiles = '';
  let labels = '';
  for (const s of ladder) {
    const uri = await pngUri('sigil-lime', s);
    tiles += `<image href="${uri}" x="${x}" y="${rowY - s / 2}" width="${s}" height="${s}"/>`;
    labels += `<text x="${x + s / 2}" y="${1188}" text-anchor="middle" font-family="${MONO}" font-size="17" fill="${P.monoDim}">${s}</text>`;
    x += s + gap;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1220" viewBox="0 0 1600 1220">
    ${previewBase('sg', 1600, 1220)}
    ${previewHeader('02 / SIGNAL SIGIL', 'ALTERNATE AVATAR · INK / LIME')}
    <text x="68" y="190" font-family="${SANS}" font-weight="700" font-size="72" letter-spacing="1" fill="${P.paper}">把句号，变成<tspan fill="${P.lemon}">发射源。</tspan></text>
    <text x="72" y="246" font-family="${SANS}" font-size="26" fill="${P.textSoft}">粗体 R 与一枚会发光的句号；波纹从句号向外扩散，像一条正在发送的信号。</text>

    <g>
      <rect x="72" y="280" width="712" height="600" rx="34" fill="url(#sgkard)" stroke="#F4F1EA" stroke-opacity=".09" stroke-width="1.5"/>
      <image href="${sigilDark}" x="172" y="344" width="512" height="512"/>
      <rect x="102" y="292" width="166" height="36" rx="18" fill="#12212A" stroke="${P.lemon}" stroke-opacity=".4" stroke-width="1.5"/>
      <text x="185" y="317" text-anchor="middle" font-family="${MONO}" font-size="17" letter-spacing="1.5" fill="${P.lemon}">INK · 深墨</text>
    </g>
    <text x="72" y="930" font-family="${SANS}" font-weight="700" font-size="34" fill="${P.paper}">信号徽记 · 深墨版</text>
    <text x="72" y="968" font-family="${SANS}" font-size="22" fill="${P.textSoft}">低调、编辑感强，适合深色界面与个人品牌落款。</text>

    <g>
      <rect x="816" y="280" width="712" height="600" rx="34" fill="#101A21" stroke="#F4F1EA" stroke-opacity=".09" stroke-width="1.5"/>
      <image href="${sigilLime}" x="916" y="344" width="512" height="512"/>
      <rect x="846" y="292" width="166" height="36" rx="18" fill="#071018" stroke="${P.lemon}" stroke-opacity=".45" stroke-width="1.5"/>
      <text x="929" y="317" text-anchor="middle" font-family="${MONO}" font-size="17" letter-spacing="1.5" fill="${P.lemon}">LIME · 荧光</text>
    </g>
    <text x="816" y="930" font-family="${SANS}" font-weight="700" font-size="34" fill="${P.paper}">信号徽记 · 荧光线</text>
    <text x="816" y="968" font-family="${SANS}" font-size="22" fill="${P.textSoft}">高对比、一眼可见，适合社交平台、文章封面与收藏夹图标。</text>

    <line x1="72" y1="1014" x2="1528" y2="1014" stroke="${P.paper}" stroke-opacity=".09" stroke-width="1.5"/>
    <text x="72" y="1052" font-family="${MONO}" font-size="20" letter-spacing="3.5" fill="${P.lemon}">SIZE LADDER / 亮色版</text>
    <text x="72" y="1084" font-family="${SANS}" font-size="21" fill="${P.monoDim}">小尺寸下，R. 仍然醒目。</text>
    <text x="1528" y="1052" text-anchor="end" font-family="${MONO}" font-size="18" letter-spacing="2" fill="${P.monoFaint}">ACTUAL PIXEL SIZES · ROUNDED MASTER</text>
    ${tiles}
    ${labels}
  </svg>`;
  return svg;
}

async function renderPreviews() {
  await mkdir(OUT.preview, { recursive: true });
  const sheets = [
    ['00-overview.png', await overviewSheet(), 1600, 1120],
    ['01-keeper.png', await keeperSheet(), 1600, 1220],
    ['02-sigil.png', await sigilSheet(), 1600, 1220],
  ];
  for (const [name, svg, w, h] of sheets) {
    await sharp(Buffer.from(svg)).resize(w, h).png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(path.join(OUT.preview, name));
    console.log(`  ✓ preview/${name}`);
  }
}

await renderVariants();
console.log('avatars rendered');
if (!avatarOnly) {
  await renderPreviews();
  console.log('previews rendered');
}
