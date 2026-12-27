/**
 * Generates every raster asset used by the site.
 * All artwork is original, drawn procedurally as SVG and rendered with sharp.
 * Run with: pnpm assets
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const uploads = path.join(root, 'public', 'uploads');
const publicDir = path.join(root, 'public');
await mkdir(uploads, { recursive: true });

const SANS = "'Bahnschrift', 'Segoe UI', 'Arial', sans-serif";
const MONO = "'Cascadia Mono', 'Consolas', 'Courier New', monospace";
const CJK = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif";

const grid = (id, size, color, opacity = 0.06) => `
  <pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">
    <path d="M ${size} 0 L 0 0 0 ${size}" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1"/>
  </pattern>`;

const frame = (inset = 26, color = '#FFFFFF', opacity = 0.16) => {
  const c = 22;
  const x = inset;
  const y = inset;
  const w = 1200 - inset * 2;
  const h = 630 - inset * 2;
  return `<g fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.5">
    <path d="M ${x} ${y + c} V ${y} H ${x + c}"/>
    <path d="M ${x + w - c} ${y} H ${x + w} V ${y + c}"/>
    <path d="M ${x + w} ${y + h - c} V ${y + h} H ${x + w - c}"/>
    <path d="M ${x + c} ${y + h} H ${x} V ${y + h - c}"/>
  </g>`;
};

const save = async (name, svg, options = {}) => {
  const file = path.join(options.dir ?? uploads, name);
  await sharp(Buffer.from(svg))
    .png({ compressionLevel: 9, adaptiveFiltering: true, effort: 8 })
    .toFile(file);
  console.log('  ✓', path.relative(root, file));
};

/* ───────────────────────── 01 · Echoes ───────────────────────── */
const echoes = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    ${grid('g', 44, '#C8FF4D', 0.07)}
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#050A0E"/><stop offset="1" stop-color="#0A1922"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#5CE1E6" stop-opacity=".5"/>
      <stop offset=".55" stop-color="#2B8C95" stop-opacity=".18"/>
      <stop offset="1" stop-color="#0A1922" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="core" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#F3FFD0"/><stop offset=".55" stop-color="#C8FF4D"/>
      <stop offset="1" stop-color="#C8FF4D" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#g)"/>
  <rect x="0" y="0" width="700" height="630" fill="url(#bg)" opacity=".28"/>
  <circle cx="995" cy="160" r="370" fill="url(#halo)"/>
  ${[72, 148, 232, 322, 420].map((r, i) => `<circle cx="995" cy="160" r="${r}" fill="none" stroke="${i === 0 ? '#C8FF4D' : '#9CEBED'}" stroke-opacity="${0.9 - i * 0.16}" stroke-width="${i === 0 ? 2 : 1.2}" ${i > 2 ? 'stroke-dasharray="3 9"' : ''}/>`).join('')}
  <path d="M 995 160 L 595 545 L 1120 560" fill="none" stroke="#C8FF4D" stroke-opacity=".22" stroke-width="1"/>
  <path d="M 995 160 L 750 70" fill="none" stroke="#5CE1E6" stroke-opacity=".5" stroke-width="1.2" stroke-dasharray="2 8"/>
  <circle cx="995" cy="160" r="34" fill="url(#core)"/>
  <circle cx="995" cy="160" r="9" fill="#070C10"/>
  <circle cx="995" cy="160" r="3.5" fill="#C8FF4D"/>
  <g stroke="#C8FF4D" stroke-opacity=".55" stroke-width="1.2">
    <path d="M 595 545 h 12 M 601 539 v 12"/><path d="M 750 70 h 10 M 755 65 v 10"/>
    <path d="M 1120 560 h 10 M 1125 555 v 10"/>
  </g>
  <circle cx="595" cy="545" r="4.5" fill="#C8FF4D"/>
  <circle cx="750" cy="70" r="4.5" fill="#5CE1E6"/>
  <rect x="72" y="78" width="30" height="3" fill="#C8FF4D"/>
  <text x="116" y="87" font-family="${MONO}" font-size="19" letter-spacing="4.5" fill="#C8FF4D">REMY / SIGNAL LOG</text>
  <text x="66" y="326" font-family="${SANS}" font-size="158" font-weight="700" letter-spacing="-7" fill="#F4F1EA">ECHOES</text>
  <text x="72" y="386" font-family="${CJK}" font-size="31" font-weight="600" fill="#DDE6EA">给尚未成形的想法，留一个频道。</text>
  <line x1="72" y1="464" x2="520" y2="464" stroke="#FFFFFF" stroke-opacity=".18"/>
  <text x="72" y="512" font-family="${MONO}" font-size="18" letter-spacing="3" fill="#8FA3AE">IDEAS, BEFORE THEY ARE READY.</text>
  <text x="72" y="548" font-family="${MONO}" font-size="18" letter-spacing="3" fill="#5C707C">TRANSMISSION 001 — DEC 2026</text>
  ${frame(26)}
</svg>`;

/* ───────────────────────── 02 · Journal ───────────────────────── */
const journal = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    ${grid('g', 40, '#1A1916', 0.075)}
    <pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
      <line x1="0" y1="0" x2="0" y2="14" stroke="#F1E9DA" stroke-width="6"/>
    </pattern>
    <clipPath id="clip"><rect x="0" y="0" width="1200" height="630"/></clipPath>
  </defs>
  <rect width="1200" height="630" fill="#F0E8D8"/>
  <rect width="1200" height="630" fill="url(#g)"/>
  <g clip-path="url(#clip)">
    <circle cx="960" cy="250" r="224" fill="#FF8A4C"/>
    <circle cx="960" cy="250" r="224" fill="url(#hatch)" opacity=".45"/>
    <circle cx="960" cy="250" r="150" fill="none" stroke="#161A16" stroke-width="1.5" stroke-dasharray="4 8"/>
    <path d="M 960 26 A 224 224 0 0 1 1184 250" fill="none" stroke="#161A16" stroke-width="14"/>
    <rect x="814" y="442" width="330" height="112" fill="#14312F" transform="rotate(-8 814 442)"/>
    <text x="852" y="498" transform="rotate(-8 814 442)" font-family="${MONO}" font-size="23" letter-spacing="3" fill="#F0E8D8">WRITE IN PUBLIC</text>
    <text x="852" y="532" transform="rotate(-8 814 442)" font-family="${MONO}" font-size="16" letter-spacing="2.5" fill="#89D7CE">VOL. 02 — NOTES ON WRITING</text>
    <circle cx="1190" cy="120" r="100" fill="#14312F"/>
  </g>
  <text x="70" y="94" font-family="${MONO}" font-size="19" letter-spacing="4.5" fill="#14312F">REMY / SIGNAL LOG</text>
  <text x="322" y="94" font-family="${MONO}" font-size="19" letter-spacing="4.5" fill="#14312F" opacity=".58">—  VOL. 02</text>
  <line x1="70" y1="126" x2="1130" y2="126" stroke="#14312F" stroke-opacity=".55" stroke-width="1.5"/>
  <text x="60" y="322" font-family="${SANS}" font-size="158" font-weight="700" letter-spacing="-6" fill="#14312F">Offline</text>
  <text x="60" y="466" font-family="${SANS}" font-size="158" font-weight="700" letter-spacing="-6" fill="none" stroke="#14312F" stroke-width="2.5">Journal</text>
  <text x="72" y="544" font-family="${CJK}" font-size="28" font-weight="600" fill="#3B3A32">为什么在 2026 年，还想重新写一个博客</text>
  <text x="72" y="590" font-family="${MONO}" font-size="17" letter-spacing="3" fill="#6A6558">A SMALL, SLOW, COMPLETELY OWNED CORNER</text>
  ${frame(26, '#14312F', 0.4)}
</svg>`;

/* ───────────────────────── 03 · Human × Tools ───────────────────────── */
const dots = [];
for (let row = 0; row < 11; row++) {
  for (let col = 0; col < 18; col++) {
    const cx = 726 + col * 26;
    const cy = 126 + row * 28;
    const dist = Math.hypot(cx - 940, cy - 310) / 360;
    const r = Math.max(1.1, (1 - Math.min(dist, 1)) * 4.2 * (0.55 + 0.45 * Math.sin(col * 0.7 + row * 0.55)));
    const opacity = Math.max(0.16, 0.82 - dist * 0.55);
    dots.push(`<circle cx="${cx}" cy="${cy}" r="${r.toFixed(2)}" fill="${row % 4 === 0 ? '#5CE1E6' : '#C8FF4D'}" opacity="${opacity.toFixed(2)}"/>`);
  }
}
const ai = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    ${grid('g', 50, '#FFFFFF', 0.035)}
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#071018"/><stop offset=".55" stop-color="#0A1520"/><stop offset="1" stop-color="#10231F"/>
    </linearGradient>
    <radialGradient id="flame" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#C8FF4D" stop-opacity=".36"/>
      <stop offset=".5" stop-color="#4CAF82" stop-opacity=".14"/>
      <stop offset="1" stop-color="#071018" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="cold" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#5CE1E6" stop-opacity=".23"/>
      <stop offset="1" stop-color="#071018" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#g)"/>
  <circle cx="960" cy="340" r="380" fill="url(#flame)"/>
  <circle cx="560" cy="630" r="300" fill="url(#cold)"/>
  <g>${dots.join('')}</g>
  <circle cx="988" cy="304" r="5" fill="#F4F1EA"/>
  <circle cx="988" cy="304" r="16" fill="none" stroke="#F4F1EA" stroke-opacity=".45"/>
  <rect x="64" y="72" width="34" height="4" fill="#C8FF4D"/>
  <text x="112" y="82" font-family="${MONO}" font-size="19" letter-spacing="4.5" fill="#C8FF4D">FIELD NOTES / AI × HUMAN</text>
  <text x="62" y="294" font-family="${SANS}" font-size="134" font-weight="700" letter-spacing="-5" fill="#F4F1EA">HUMAN</text>
  <text x="570" y="282" font-family="${MONO}" font-size="52" fill="#C8FF4D">×</text>
  <text x="136" y="432" font-family="${SANS}" font-size="134" font-weight="700" letter-spacing="-5" fill="none" stroke="#F4F1EA" stroke-width="2">TOOLS</text>
  <text x="68" y="518" font-family="${CJK}" font-size="29" font-weight="600" fill="#D8E4E6">工具越来越聪明，注意力该放在哪里？</text>
  <line x1="68" y1="554" x2="520" y2="554" stroke="#FFFFFF" stroke-opacity=".16"/>
  <text x="68" y="591" font-family="${MONO}" font-size="17" letter-spacing="3" fill="#7F99A1">ATTENTION IS THE NEW RARE RESOURCE</text>
  ${frame(26)}
</svg>`;

/* ───────────────────────── 04 · Debug log ───────────────────────── */
const codeLines = [
  ['#5C707C', 108, 0],
  ['#5CE1E6', 150, 24],
  ['#F4F1EA', 78, 48],
  ['#C8FF4D', 170, 72],
  ['#5C707C', 52, 24],
  ['#F4F1EA', 114, 48],
  ['#5CE1E6', 92, 48],
  ['#FF8A4C', 330, 24],
  ['#5C707C', 120, 24],
  ['#C8FF4D', 146, 48],
  ['#F4F1EA', 66, 0],
  ['#5C707C', 86, 24],
];
const debug = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    ${grid('g', 44, '#FFFFFF', 0.045)}
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#090B0E"/><stop offset="1" stop-color="#11151A"/>
    </linearGradient>
    <linearGradient id="limefade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#C8FF4D"/><stop offset="1" stop-color="#C8FF4D" stop-opacity=".1"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#C8FF4D" stop-opacity=".14"/><stop offset="1" stop-color="#090B0E" stop-opacity="0"/>
    </radialGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="24"/></filter>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#g)"/>
  <circle cx="270" cy="390" r="290" fill="url(#glow)"/>
  <rect x="132" y="72" width="26" height="4" fill="#C8FF4D"/>
  <text x="172" y="80" font-family="${MONO}" font-size="19" letter-spacing="4.5" fill="#C8FF4D">DEBUG LOG / 06 DEC 2026</text>
  <text x="64" y="268" font-family="${MONO}" font-size="132" font-weight="700" letter-spacing="-6" fill="#F4F1EA">01:00</text>
  <text x="72" y="324" font-family="${MONO}" font-size="23" letter-spacing="5" fill="#5CE1E6">AM · LOCAL TIME</text>
  <text x="72" y="408" font-family="${CJK}" font-size="36" font-weight="700" fill="#F4F1EA">凌晨一点的 bug，</text>
  <text x="72" y="460" font-family="${CJK}" font-size="36" font-weight="700" fill="#F4F1EA">和第二天的我。</text>
  <rect x="72" y="506" width="388" height="2" fill="url(#limefade)"/>
  <text x="72" y="552" font-family="${MONO}" font-size="17" letter-spacing="3" fill="#83939C">OBSERVE FIRST. THEN EDIT.</text>
  <rect x="538" y="101" width="588" height="428" rx="18" fill="#0B1117" stroke="#FFFFFF" stroke-opacity=".16" stroke-width="1.5"/>
  <rect x="538" y="101" width="588" height="54" rx="18" fill="#111A22"/>
  <rect x="538" y="137" width="588" height="18" fill="#111A22"/>
  <line x1="538" y1="155" x2="1126" y2="155" stroke="#FFFFFF" stroke-opacity=".1"/>
  <circle cx="570" cy="128" r="6" fill="#FF8A4C"/><circle cx="592" cy="128" r="6" fill="#F5C451"/><circle cx="614" cy="128" r="6" fill="#C8FF4D"/>
  <text x="1098" y="134" text-anchor="end" font-family="${MONO}" font-size="16" letter-spacing="2" fill="#6F818C">submit.js</text>
  ${codeLines.map(([color, width, indent], i) => {
    const y = 188 + i * 27;
    const x = 556 + indent;
    const line = i === 7
      ? `<rect x="550" y="${y - 18}" width="564" height="30" rx="4" fill="#FF8A4C" fill-opacity=".12"/><circle cx="568" cy="${y - 3}" r="4" fill="#FF8A4C"/>`
      : '';
    return `${line}<rect x="${x}" y="${y - 9}" width="${width}" height="8" rx="4" fill="${color}" fill-opacity="${i === 7 ? 0.95 : 0.52}"/>`;
  }).join('')}
  <rect x="1008" y="482" width="10" height="18" rx="2" fill="#C8FF4D"/>
  ${frame(26)}
</svg>`;

/* ───────────────────────── 05 · Slow weekend ───────────────────────── */
const waves = Array.from({ length: 8 }, (_, i) => {
  const y = 438 + i * 23;
  return `<path d="M ${-20 + (i % 2) * 30} ${y} C 220 ${y - 18}, 400 ${y + 20}, 620 ${y} S 1000 ${y - 16}, 1240 ${y + 4}" fill="none" stroke="#14312F" stroke-opacity="${(0.5 - i * 0.05).toFixed(2)}" stroke-width="1.6"/>`;
}).join('');
const weekend = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    ${grid('g', 40, '#14312F', 0.055)}
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#F3EAD7"/><stop offset="1" stop-color="#E8DCC3"/>
    </linearGradient>
    <clipPath id="sunclip"><rect x="0" y="0" width="1200" height="410"/></clipPath>
    <pattern id="stripes" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="16" height="16" fill="#F2703F"/><rect width="7" height="16" fill="#F3EAD7" fill-opacity=".3"/>
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#g)"/>
  <g clip-path="url(#sunclip)">
    <circle cx="908" cy="330" r="206" fill="url(#stripes)"/>
    <circle cx="908" cy="330" r="206" fill="none" stroke="#14312F" stroke-width="2"/>
    <g stroke="#F3EAD7" stroke-opacity=".55" stroke-width="2">
      ${Array.from({ length: 12 }, (_, i) => `<line x1="684" y1="${250 + i * 16}" x2="1220" y2="${250 + i * 16}"/>`).join('')}
    </g>
    <path d="M 620 60 Q 710 114 760 190" fill="none" stroke="#14312F" stroke-width="1.5" stroke-dasharray="2 8"/>
    <circle cx="624" cy="64" r="5" fill="#14312F"/>
  </g>
  <rect x="0" y="410" width="1200" height="220" fill="#EBDDC5"/>
  <line x1="0" y1="410" x2="1200" y2="410" stroke="#14312F" stroke-width="2"/>
  ${waves}
  <text x="70" y="88" font-family="${MONO}" font-size="19" letter-spacing="4.5" fill="#14312F">SLOW WEEKEND / VOL. 05</text>
  <text x="62" y="274" font-family="${SANS}" font-size="170" font-weight="700" letter-spacing="-7" fill="#14312F">SLOW</text>
  <text x="68" y="370" font-family="${SANS}" font-size="84" font-weight="700" letter-spacing="-2" fill="none" stroke="#14312F" stroke-width="2.2">WEEKEND</text>
  <rect x="74" y="530" width="362" height="52" rx="26" fill="#14312F"/>
  <text x="102" y="563" font-family="${MONO}" font-size="18" letter-spacing="3" fill="#F3EAD7">DO NOTHING CLUB · 2026</text>
  <g transform="rotate(9 1030 540)">
    <circle cx="1030" cy="540" r="58" fill="#6FC9C3" stroke="#14312F" stroke-width="2"/>
    <text x="1030" y="535" text-anchor="middle" font-family="${MONO}" font-size="16" font-weight="700" letter-spacing="2" fill="#14312F">OFFLINE</text>
    <text x="1030" y="558" text-anchor="middle" font-family="${MONO}" font-size="15" letter-spacing="2" fill="#14312F">IS FINE</text>
  </g>
  ${frame(26, '#14312F', 0.35)}
  <text x="70" y="600" font-family="${CJK}" font-size="0" fill="#14312F">把周末调成慢速</text>
</svg>`;

/* ───────────────────────── Inline diagram ───────────────────────── */
const inlineSignal = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="680" viewBox="0 0 1200 680">
  <defs>
    ${grid('g', 40, '#9CEBED', 0.055)}
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#071018"/><stop offset="1" stop-color="#0C1B22"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#C8FF4D" stop-opacity=".22"/>
      <stop offset="1" stop-color="#C8FF4D" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="core" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#FBFFE6"/><stop offset=".6" stop-color="#C8FF4D"/><stop offset="1" stop-color="#C8FF4D" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="680" fill="url(#bg)"/>
  <rect width="1200" height="680" fill="url(#g)"/>
  <line x1="0" y1="340" x2="1200" y2="340" stroke="#FFFFFF" stroke-opacity=".1"/>
  <line x1="600" y1="0" x2="600" y2="680" stroke="#FFFFFF" stroke-opacity=".1"/>
  <circle cx="820" cy="330" r="300" fill="url(#halo)"/>
  ${[118, 196, 276, 356].map((r, i) => `<circle cx="820" cy="330" r="${r}" fill="none" stroke="${i === 0 ? '#C8FF4D' : '#9CEBED'}" stroke-opacity="${0.9 - i * 0.19}" stroke-width="${i === 0 ? 2.2 : 1.3}" ${i % 2 ? 'stroke-dasharray="4 10"' : ''}/>`).join('')}
  <circle cx="820" cy="330" r="28" fill="url(#core)"/>
  <circle cx="820" cy="330" r="8" fill="#071018"/>
  <path d="M 820 330 L 1096 104" stroke="#C8FF4D" stroke-width="1.5" stroke-opacity=".8"/>
  <circle cx="1096" cy="104" r="5" fill="#C8FF4D"/>
  <path d="M 820 330 L 560 594" stroke="#5CE1E6" stroke-width="1.5" stroke-opacity=".8" stroke-dasharray="3 7"/>
  <circle cx="560" cy="594" r="5" fill="#5CE1E6"/>
  <path d="M 1096 104 Q 977 128 879 236" fill="none" stroke="#C8FF4D" stroke-width="1.5" stroke-opacity=".55"/>
  <g font-family="${MONO}" fill="#C8FF4D">
    <text x="72" y="104" font-size="18" letter-spacing="4">REMY SIGNAL STATION</text>
    <text x="72" y="132" font-size="14" letter-spacing="3" fill="#7F99A1">DIAGRAM 001 / ALWAYS RECEIVING</text>
  </g>
  <text x="72" y="250" font-family="${CJK}" font-size="58" font-weight="700" fill="#F4F1EA">接收。整理。</text>
  <text x="72" y="326" font-family="${CJK}" font-size="58" font-weight="700" fill="#C8FF4D">再发射。</text>
  <text x="74" y="386" font-family="${CJK}" font-size="23" fill="#A8B8C0">一个念头是一束短波，落在纸上，才有了坐标。</text>
  <g font-family="${MONO}" font-size="15" letter-spacing="2.5">
    <rect x="72" y="466" width="132" height="40" rx="20" fill="#C8FF4D"/>
    <text x="138" y="492" text-anchor="middle" fill="#071018" font-weight="700">TX · 发射</text>
    <rect x="220" y="466" width="132" height="40" rx="20" fill="none" stroke="#5CE1E6" stroke-opacity=".7"/>
    <text x="286" y="492" text-anchor="middle" fill="#5CE1E6">RX · 接收</text>
    <text x="72" y="572" fill="#7F99A1">FREQUENCY — CURIOSITY</text>
    <text x="72" y="602" fill="#7F99A1">STATUS — ALWAYS ON</text>
  </g>
  <g fill="#C8FF4D" opacity=".8">
    <rect x="824" y="622" width="4" height="10"/><rect x="834" y="612" width="4" height="20"/><rect x="844" y="604" width="4" height="28"/><rect x="854" y="616" width="4" height="16"/><rect x="864" y="624" width="4" height="8"/>
    <rect x="880" y="620" width="4" height="12" fill="#5CE1E6"/><rect x="890" y="608" width="4" height="24" fill="#5CE1E6"/><rect x="900" y="618" width="4" height="14" fill="#5CE1E6"/>
  </g>
  ${frame(26, '#9CEBED', 0.25)}
</svg>`;

/* ───────────────────────── OG image ───────────────────────── */
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    ${grid('g', 44, '#C8FF4D', 0.065)}
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#060B0F"/><stop offset="1" stop-color="#0B1B22"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#C8FF4D" stop-opacity=".26"/><stop offset="1" stop-color="#0B1B22" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="core" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#FBFFE6"/><stop offset=".6" stop-color="#C8FF4D"/><stop offset="1" stop-color="#C8FF4D" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#g)"/>
  <circle cx="1000" cy="150" r="330" fill="url(#halo)"/>
  ${[64, 134, 214, 300, 390].map((r, i) => `<circle cx="1000" cy="150" r="${r}" fill="none" stroke="${i === 0 ? '#C8FF4D' : '#9CEBED'}" stroke-opacity="${0.85 - i * 0.16}" stroke-width="${i === 0 ? 2.2 : 1.3}" ${i > 1 ? 'stroke-dasharray="3 9"' : ''}/>`).join('')}
  <circle cx="1000" cy="150" r="38" fill="url(#core)"/><circle cx="1000" cy="150" r="9" fill="#071018"/><circle cx="1000" cy="150" r="3.5" fill="#C8FF4D"/>
  <rect x="68" y="82" width="32" height="4" fill="#C8FF4D"/>
  <text x="114" y="91" font-family="${MONO}" font-size="19" letter-spacing="4.5" fill="#C8FF4D">PERSONAL SIGNAL LOG</text>
  <text x="60" y="306" font-family="${SANS}" font-size="182" font-weight="700" letter-spacing="-8" fill="#F4F1EA">Remy<tspan fill="#C8FF4D">.</tspan></text>
  <text x="72" y="398" font-family="${CJK}" font-size="54" font-weight="700" fill="#F4F1EA">把想法，发射出去。</text>
  <text x="74" y="450" font-family="${CJK}" font-size="24" fill="#9DB0BA">关于技术、创造与生活的个人信号站</text>
  <line x1="72" y1="510" x2="540" y2="510" stroke="#FFFFFF" stroke-opacity=".16"/>
  <text x="72" y="553" font-family="${MONO}" font-size="19" letter-spacing="3.5" fill="#8CA1AC">remyd12138.github.io</text>
  <text x="1128" y="553" text-anchor="end" font-family="${MONO}" font-size="19" letter-spacing="3.5" fill="#C8FF4D">EST. 2026</text>
  ${frame(26)}
</svg>`;

/* ───────────────────────── App icon ───────────────────────── */
const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B1920"/><stop offset="1" stop-color="#05090C"/></linearGradient>
  </defs>
  <rect width="180" height="180" rx="40" fill="url(#bg)"/>
  <g stroke="#C8FF4D" stroke-opacity=".15"><path d="M 0 45 H 180 M 0 90 H 180 M 0 135 H 180 M 45 0 V 180 M 90 0 V 180 M 135 0 V 180"/></g>
  <rect x="15" y="15" width="150" height="150" rx="30" fill="none" stroke="#C8FF4D" stroke-opacity=".4" stroke-width="2"/>
  <text x="42" y="128" font-family="${SANS}" font-size="106" font-weight="700" fill="#C8FF4D">R</text>
  <circle cx="138" cy="126" r="9" fill="#5CE1E6"/>
  <circle cx="138" cy="126" r="19" fill="none" stroke="#5CE1E6" stroke-opacity=".4" stroke-width="2"/>
</svg>`;

console.log('Rendering original artwork…');
await save('cover-echoes.png', echoes);
await save('cover-journal.png', journal);
await save('cover-ai.png', ai);
await save('cover-debug.png', debug);
await save('cover-weekend.png', weekend);
await save('inline-signal.png', inlineSignal);
await save('og-default.png', og, { dir: publicDir });
await save('apple-touch-icon.png', icon, { dir: publicDir });
console.log('Done.');
