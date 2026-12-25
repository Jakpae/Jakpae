// config.json을 읽어 카드(SVG, 라이트/다크)와 README.md를 만든다. 실행: npm run build
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const cfg = JSON.parse(readFileSync(join(here, 'config.json'), 'utf8'));
mkdirSync(join(here, 'cards'), { recursive: true });

const themes = {
  light: { card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', sub: '#7A5E5A', accent: '#D1121A', tile: '#F4E4DE' },
  dark:  { card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', sub: '#A98F8B', accent: '#FF3B42', tile: '#211214' },
};
const nm = p => readFileSync(join(root, 'node_modules', p));
const fonts = {
  K4: nm('pretendard/dist/public/static/Pretendard-Regular.otf'),
  K7: nm('pretendard/dist/public/static/Pretendard-Bold.otf'),
  MB: nm('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'),
  M: nm('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
};
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = (x, y, s, f, size, fill, extra = '') => `<text x="${x}" y="${y}" class="${f}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const r1 = n => Math.round(n * 10) / 10;

async function save(name, theme, w, h, title, body, css = '') {
  const t = themes[theme];
  const used = {};
  for (const m of body.matchAll(/<text[^>]*class="(\w+)"[^>]*>([^<]*)</g))
    used[m[1]] = (used[m[1]] || '') + m[2].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  let faces = '';
  for (const [f, chars] of Object.entries(used)) {
    const b = await subsetFont(fonts[f], chars, { targetFormat: 'woff2' });
    faces += `@font-face{font-family:${f};src:url(data:font/woff2;base64,${b.toString('base64')}) format("woff2")}.${f}{font-family:${f},${f[0] === 'M' ? 'monospace' : 'sans-serif'}}`;
  }
  writeFileSync(join(here, 'cards', `${name}-${theme}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>${esc(title)}</title><style>${faces}${css}</style><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="12" fill="${t.card}" stroke="${t.border}"/>${body}</svg>\n`);
}
const heading = (t, title, cmd) => `<rect x="28" y="27" width="11" height="11" rx="2.5" fill="${t.accent}"/>` + text(48, 38, title, 'MB', 16, t.text) + text(48 + title.length * 9.6 + 12, 38, cmd, 'M', 14, t.sub);

// 움직임: 열릴 때 한 번 나타나고 멈춘다. 맨 위 커밋 표시만 천천히 깜빡인다.
// 끝 상태가 항상 완성된 카드이고, '동작 줄이기'를 켠 사람에게는 움직이지 않는다.
const motion = `@keyframes in{from{opacity:0;transform:translateX(-10px)}}@keyframes pop{from{opacity:0;transform:scale(.6)}}@keyframes draw{from{stroke-dashoffset:1}}@keyframes pulse{50%{opacity:.35}}.i{animation:in .45s ease-out both}.p{animation:pop .45s cubic-bezier(.3,1.5,.6,1) both;transform-box:fill-box;transform-origin:center}.l{stroke-dasharray:1;animation:draw 1.9s linear .3s both}.h{animation:pulse 2.4s ease-in-out 2.6s infinite}@media (prefers-reduced-motion:reduce){.i,.p,.l,.h{animation:none}}`;
const anim = (cls, delay, inner) => `<g class="${cls}" style="animation-delay:${delay.toFixed(2)}s">${inner}</g>`;

async function about(theme) {
  const t = themes[theme], gap = 36, y0 = 76, n = cfg.about.length;
  let b = heading(t, 'about', 'git log --graph') + `<path class="l" pathLength="1" d="M34 ${y0}V${y0 + (n - 1) * gap}" stroke="${t.accent}" stroke-width="2"/>`;
  cfg.about.forEach((a, i) => {
    const y = y0 + i * gap, hash = createHash('sha1').update(a.msg).digest('hex').slice(0, 7);
    let g = `<rect x="28" y="${y - 6}" width="12" height="12" rx="3" fill="${t.card}"/><rect ${i ? '' : 'class="h" '}x="28" y="${y - 6}" width="12" height="12" rx="3" fill="${i ? t.accent : t.card}" stroke="${t.accent}" stroke-width="2"/>` + text(56, y + 5.5, hash, 'M', 15, t.sub);
    if (!i) g += text(132, y + 5.5, '(HEAD -> main)', 'M', 15, t.accent);
    g += text(i ? 132 : 268, y + 6, a.msg, 'K4', 17, t.text);
    if (a.date) g += text(812, y + 5.5, a.date, 'M', 14, t.sub, 'text-anchor="end"');
    b += anim('i', 0.2 + i * 0.45, g);
  });
  await save('about', theme, 840, y0 + (n - 1) * gap + 34, '소개', b, motion);
}

const bySlug = Object.fromEntries(Object.values(icons).filter(i => i?.slug).map(i => [i.slug, i]));
// simple-icons에 없는 도구: 플라스크, 라우터, 스위치 모양의 일반 기호
const lineIcon = {
  containerlab: 'M9 2.5h6M10 2.5v6.5L4.2 18.6A2 2 0 0 0 6 21.5h12a2 2 0 0 0 1.8-2.9L14 9V2.5M7 15.5h10',
  frrouting: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 10V5M10 7l2-2l2 2M12 14v5M10 17l2 2l2-2M5 12h5M8 10l2 2l-2 2M19 12h-5M16 10l-2 2l2 2',
  arista: 'M2 7h20v10H2zM5.5 13.5v-2M9 13.5v-2M12.5 13.5v-2M16 13.5v-2M19 11.5v2',
};
// 로고는 브랜드 색을 쓰되, 배경과 대비가 3:1보다 낮으면 흰색(다크)이나 검정(라이트)을 섞는다
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = c => c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
function logoColor(hex, bg, theme) {
  let c = rgb(hex); const to = theme === 'dark' ? 255 : 0;
  while (contrast(c, rgb(bg)) < 3) c = c.map(v => Math.round(v + (to - v) * .1 + Math.sign(to - v) * .5));
  return `rgb(${c.join(',')})`;
}
async function stack(theme) {
  const t = themes[theme], w = 122, space = 10.4;
  let b = heading(t, 'stack', 'ls ~/stack'), y = 64, k = 0;
  for (const s of cfg.stack) {
    b += text(28, y + 14, s.title, 'K7', 16, t.text); y += 28;
    s.items.forEach(([label, slug], i) => {
      const x = r1(28 + i * (w + space));
      let g = `<rect x="${x}" y="${y}" width="${w}" height="88" rx="10" fill="${t.tile}"/>`;
      const tr = `transform="translate(${r1(x + w / 2 - 16)} ${y + 15}) scale(1.333)"`;
      if (!bySlug[slug] && !lineIcon[slug]) throw new Error(`아이콘 없음: ${slug}`);
      g += bySlug[slug] ? `<path ${tr} fill="${logoColor('#' + bySlug[slug].hex, t.tile, theme)}" d="${bySlug[slug].path}"/>` : `<path ${tr} fill="none" stroke="${t.accent}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="${lineIcon[slug]}"/>`;
      g += text(r1(x + w / 2), y + 71, label, 'K4', 15, t.text, 'text-anchor="middle"');
      b += anim('p', 0.4 + k++ * 0.12, g);
    });
    y += 108;
  }
  await save('stack', theme, 840, y + 6, '기술 스택', b, motion);
}

async function project(p, i, theme) {
  const t = themes[theme];
  let b = `<rect x="24" y="27" width="11" height="11" rx="2.5" fill="${t.accent}"/>` + text(44, 39, p.repo, 'M', 18, t.text) + text(388, 38, p.status, 'K4', 14, t.accent, 'text-anchor="end"');
  p.desc.forEach((d, k) => b += anim('i', 0.5 + i * 0.3 + k * 0.25, text(24, 74 + k * 26, d, 'K4', 17, t.text)));
  let x = 24, k = 0;
  for (const g of p.tags) { const w = Math.round(g.length * 8.2 + 20); b += anim('p', 1.3 + i * 0.3 + k++ * 0.12, `<rect x="${x}" y="150" width="${w}" height="26" rx="6" fill="${t.tile}"/>` + text(x + w / 2, 167.5, g, 'M', 13.5, t.sub, 'text-anchor="middle"')); x += w + 8; }
  await save(`project-${i + 1}`, theme, 412, 198, p.repo, b, motion);
}

for (const th of ['light', 'dark']) {
  await about(th); await stack(th);
  for (const [i, p] of cfg.projects.entries()) await project(p, i, th);
}

const pic = (n, alt, w) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${n}-dark.svg"><img src="profile/cards/${n}-light.svg" width="${w}" alt="${esc(alt)}"></picture>`;
const readme = [
  pic('about', cfg.about.map(a => a.msg + (a.date ? ` (${a.date})` : '')).join(' / '), '100%'),
  pic('stack', cfg.stack.map(s => `${s.title}: ${s.items.map(i => i[0]).join(', ')}`).join(' / '), '100%'),
  cfg.projects.map((p, i) => `<a href="https://github.com/${cfg.username}/${p.repo}">${pic(`project-${i + 1}`, `${p.repo}: ${p.desc.join(' ')}`, '49%')}</a>`).join('\n'),
].map(s => `<p align="center">\n${s}\n</p>`).join('\n\n');
writeFileSync(join(root, 'README.md'), readme + '\n');
