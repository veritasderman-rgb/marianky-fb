#!/usr/bin/env node
// Grafické karty pro foto-příspěvky stránky „Mariánky – víte, co se děje“.
//
//   node scripts/card.js <slug>        → assets/social/cards/<slug>.png (1080×1350, 4:5)
//   node scripts/card.js --all         → všechny karty ze social/cards/
//
// Karta = social/cards/<slug>.json:
// {
//   "kicker": "Zprávy z radnice",            // žlutý štítek nahoře
//   "title": "Na kolonádě svítí *dětské* kresby", // *slovo* = žlutě
//   "number": { "value": "5", "label": "nových světelných dekorací" },  // volitelné
//   "body": "Krátký text, 1–3 věty.",          // volitelné
//   "list": ["17:45 Koledy u betlému", "…"],  // volitelné místo body (program akcí)
//   "source": "Zdroj: Zpravodaj města 12/2026" // povinné
// }
// Čísla na kartě musí stát v článku/zdroji jako v popisku (stejné červené linie jako u videí).

import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { RESVG_FONT, measure } from '../social/reels/lib/text.js';
import { escapeXml as esc } from '../social/reels/lib/anim.js';
import { C } from '../social/reels/lib/palette.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = resolve(ROOT, 'social', 'cards');
const OUT = resolve(ROOT, 'assets', 'social', 'cards');

// Barevné varianty brandu. Aktivní je v social/brand.json ({"theme": "<klíč>"}),
// pro náhled jde přepsat proměnnou MARIANKY_THEME.
export const THEMES = {
  zelena:   { name: 'Lázeňská zeleň (dosavadní)', bg: ['#1D5C46', '#0F3D2E', '#0A2E22'], ink: '#FFFFFF', accent: '#F2C230', onAccent: '#0F3D2E', soft: '#FFD98F', body: '#E3EDE6', muted: '#8FB09E', line: '#FFFFFF', stripe: '#FFFFFF', stripeOp: 0.025 },
  kolonada: { name: 'Kolonáda (krémová, inkoustová, měď)', bg: ['#FBF7EF', '#F4EEE3', '#ECE3D3'], ink: '#1E2A3A', accent: '#B5532F', onAccent: '#FFFFFF', soft: '#B5532F', body: '#3B4656', muted: '#8A8172', line: '#1E2A3A', stripe: '#1E2A3A', stripeOp: 0.03 },
  noc:      { name: 'Noční zprávy (námořnická modrá, zlatá)', bg: ['#22345A', '#16233F', '#0F192E'], ink: '#FFFFFF', accent: '#E8B04B', onAccent: '#16233F', soft: '#F3CF8A', body: '#DCE3EF', muted: '#8C9AB5', line: '#FFFFFF', stripe: '#FFFFFF', stripeOp: 0.025 },
  pramen:   { name: 'Pramen (bílá, petrolejová, korálová)', bg: ['#FFFFFF', '#F5F7F7', '#E9EFEF'], ink: '#0D3B40', accent: '#0E7C80', onAccent: '#FFFFFF', soft: '#E4573D', body: '#2F4A4D', muted: '#7C9093', line: '#0D3B40', stripe: '#0D3B40', stripeOp: 0.025, hi: '#E4573D' },
  lepsiml:  { name: 'Jako lepsiml.cz (krémová, černá, tyrkysová)', bg: ['#FFFFFF', '#FAF8F3', '#F1EDE3'], ink: '#111111', accent: '#00B2A8', onAccent: '#111111', soft: '#00807A', body: '#333333', muted: '#857F72', line: '#111111', stripe: '#111111', stripeOp: 0.025, hi: '#00918A' },
};
function activeTheme() {
  let key = process.env.MARIANKY_THEME;
  if (!key) { try { key = JSON.parse(readFileSync(resolve(ROOT, 'social', 'brand.json'), 'utf8')).theme; } catch { key = 'zelena'; } }
  const t = THEMES[key]; if (!t) throw new Error(`neznámé téma „${key}“ (${Object.keys(THEMES).join(', ')})`);
  return { ...t, hi: t.hi || t.accent };
}
export const T = activeTheme();
const W = 1080, H = 1350, PAD = 88, MAXW = W - 2 * PAD;
const AVATAR = readFileSync(resolve(ROOT, 'assets', 'brand', 'pepa-avatar.png')).toString('base64');

/** Zalomí text s *zvýrazněním* do řádků; vrací [[{t, emph}], …]. */
// české jednopísmenné předložky a spojky nezůstávají na konci řádku
const glue = ws => ws.reduce((a, w) => { const last = a.at(-1); if (last && (/^[vkszouaiVKSZOUAI]$/.test(last.t) || /^\d+$/.test(last.t)) && !last.glued) { last.t += '\u00A0' + w.t; last.emph = last.emph || w.emph; last.glued = true; } else a.push({ ...w }); return a; }, []);
function wrap(text, size, weight, maxW) {
  const words = [];
  let emph = false;
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    let t = raw, e = emph;
    if (t.startsWith('*')) { t = t.slice(1); e = true; }
    const ends = t.endsWith('*') || t.replace(/[.,!?:;]+$/, '').endsWith('*');
    t = t.replace(/\*/g, '');
    words.push({ t, emph: e });
    emph = e && !ends;
  }
  const lines = [];
  let cur = [];
  for (const w of glue(words)) {
    const test = [...cur, w].map(x => x.t).join(' ');
    if (cur.length && measure(test, size, weight) > maxW) { lines.push(cur); cur = [w]; } else cur.push(w);
  }
  if (cur.length) lines.push(cur);
  return lines;
}

function textLines(lines, x, y, size, weight, lh, fill, emphFill) {
  return lines.map((ln, i) => {
    const spans = ln.map((w, k) => `<tspan fill="${w.emph ? emphFill : fill}">${esc(w.t)}${k < ln.length - 1 ? ' ' : ''}</tspan>`).join('');
    return `<text x="${x}" y="${y + i * lh}" font-family="Inter" font-weight="${weight}" font-size="${size}" xml:space="preserve">${spans}</text>`;
  }).join('\n');
}

/** Hlavička: logo „ML!“ + název stránky vlevo, štítek tématu vpravo. */
export function brandHeader(x, y, w, kicker, scale = 1) {
  const k = (kicker || 'Zprávy z radnice').toUpperCase();
  const fs = 26 * scale, kw = measure(k, fs, 800) + k.length * 1.4 * scale + 44 * scale, kh = 52 * scale;
  const L = 84 * scale, LW = 118 * scale;
  return `<g>
<rect x="${x}" y="${y}" width="${LW}" height="${L}" rx="${18 * scale}" fill="${T.accent}"/>
<text x="${x + LW / 2}" y="${y + L * 0.69}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="${42 * scale}" letter-spacing="${-1 * scale}" fill="${T.onAccent}">ML!</text>
<text x="${x + LW + 22 * scale}" y="${y + 38 * scale}" font-family="Inter" font-weight="900" font-size="${32 * scale}" letter-spacing="${1 * scale}" fill="${T.ink}">MARIÁNKY</text>
<text x="${x + LW + 22 * scale}" y="${y + 72 * scale}" font-family="Inter" font-weight="700" font-size="${26 * scale}" fill="${T.hi}">víte, co se děje</text>
<rect x="${x + w - kw}" y="${y + (L - kh) / 2}" width="${kw}" height="${kh}" rx="${kh / 2}" fill="none" stroke="${T.hi}" stroke-width="${3 * scale}"/>
<text x="${x + w - kw / 2}" y="${y + L / 2 + fs * 0.36}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="${fs}" letter-spacing="${1.4 * scale}" fill="${T.hi}">${esc(k)}</text>
</g>`;
}

/** Spodní pás s výzvou ke sledování a odběru. */
export function ctaBand(W, H, bandH, avatar, scale = 1) {
  const y = H - bandH, pad = 88 * scale, r = 78 * scale, cx = W - pad - r + 10 * scale, z = 2.25 * r;
  return `<g>
<rect x="0" y="${y}" width="${W}" height="${bandH}" fill="${T.accent}"/>
<text x="${pad}" y="${y + bandH * 0.42}" font-family="Inter" font-weight="900" font-size="${40 * scale}" fill="${T.onAccent}">Sledujte nás, ať to víte první</text>
<text x="${pad}" y="${y + bandH * 0.42 + 46 * scale}" font-family="Inter" font-weight="700" font-size="${28 * scale}" fill="${T.onAccent}" fill-opacity="0.88">Novinky e-mailem: zpravy.lepsiml.cz/odber</text>
<clipPath id="avc"><circle cx="${cx}" cy="${y}" r="${r}"/></clipPath>
<circle cx="${cx}" cy="${y}" r="${r + 7 * scale}" fill="${T.accent}"/>
<circle cx="${cx}" cy="${y}" r="${r}" fill="#EEF1EC"/>
<image x="${cx - z / 2}" y="${y - z / 2}" width="${z}" height="${z}" href="data:image/png;base64,${avatar}" clip-path="url(#avc)"/>
</g>`;
}

/** Pozadí: barevný přechod a jemné šikmé proužky. */
export function brandBackground(W, H, id = 'bg') {
  return `<defs>
<radialGradient id="${id}g" cx="0.85" cy="0.08" r="0.95"><stop offset="0" stop-color="${T.bg[0]}"/><stop offset="0.55" stop-color="${T.bg[1]}"/><stop offset="1" stop-color="${T.bg[2]}"/></radialGradient>
<pattern id="${id}p" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="2" height="28" fill="${T.stripe}" fill-opacity="${T.stripeOp}"/></pattern>
</defs>
<rect width="${W}" height="${H}" fill="url(#${id}g)"/>
<rect width="${W}" height="${H}" fill="url(#${id}p)"/>`;
}

export function cardSvg(c) {
  const BAND = 190, TOP = PAD + 84 + 40, BOTTOM = H - BAND - 70;
  const parts = [];
  let y = 0;
  let ts = 88, tl;
  for (; ts >= 56; ts -= 4) { tl = wrap(c.title, ts, 900, MAXW); if (tl.length <= 4) break; }
  const tlh = Math.round(ts * 1.1);
  parts.push(`<rect x="${PAD}" y="${y}" width="72" height="8" rx="4" fill="${T.accent}"/>`);
  y += 40;
  parts.push(textLines(tl, PAD, y + ts * 0.9, ts, 900, tlh, T.ink, T.hi));
  y += tl.length * tlh + 40;
  if (c.number) {
    const ns = c.number.value.length > 6 ? 170 : 220;
    parts.push(`<text x="${PAD - 8}" y="${y + ns * 0.78}" font-family="Inter" font-weight="900" font-size="${ns}" letter-spacing="-4" fill="${T.accent}">${esc(c.number.value)}</text>`);
    y += ns * 0.78 + 26;
    const ll = wrap(c.number.label, 40, 700, MAXW);
    parts.push(textLines(ll, PAD, y + 40, 40, 700, 52, T.soft, T.accent));
    y += ll.length * 52 + 40;
  }
  if (c.body) {
    const bs = c.number || c.list ? 40 : 46, blh = Math.round(bs * 1.4);
    const bl = wrap(c.body, bs, 700, MAXW);
    parts.push(textLines(bl, PAD, y + bs, bs, 700, blh, T.body, T.hi));
    y += bl.length * blh + 34;
  }
  if (c.list) {
    for (const item of c.list) {
      const [head, ...rest] = item.split(' | ');
      parts.push(`<circle cx="${PAD + 12}" cy="${y + 30}" r="12" fill="${T.accent}"/>`);
      parts.push(`<text x="${PAD + 44}" y="${y + 44}" font-family="Inter" font-weight="900" font-size="42" fill="${T.ink}">${esc(head)}</text>`);
      if (rest.length) parts.push(`<text x="${PAD + 44}" y="${y + 92}" font-family="Inter" font-weight="700" font-size="34" fill="${T.body}">${esc(rest.join(' | '))}</text>`);
      y += rest.length ? 124 : 72;
    }
  }
  const avail = BOTTOM - TOP;
  if (y > avail) throw new Error(`karta „${c.title}“ přetéká (${Math.round(y)} px > ${avail}) — zkrať text`);
  const shift = TOP + Math.max(0, (avail - y) / 2 - 10);
  const src = wrap(c.source, 22, 700, MAXW);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
${brandBackground(W, H)}
${brandHeader(PAD, PAD - 24, MAXW, c.kicker)}
<line x1="${PAD}" y1="${PAD + 84}" x2="${W - PAD}" y2="${PAD + 84}" stroke="${T.line}" stroke-opacity="0.12" stroke-width="2"/>
<g transform="translate(0 ${Math.round(shift)})">${parts.join('\n')}</g>
${textLines(src.slice(0, 1), PAD, H - BAND - 34, 22, 700, 28, T.muted, T.muted)}
${ctaBand(W, H, BAND, AVATAR)}
</svg>`;
}

export function renderCard(slug, outDir = OUT) {
  const c = JSON.parse(readFileSync(resolve(SRC, `${slug}.json`), 'utf8'));
  if (!c.title || !c.source) throw new Error(`${slug}: karta potřebuje title a source`);
  const png = new Resvg(cardSvg(c), { font: RESVG_FONT }).render().asPng();
  mkdirSync(outDir, { recursive: true });
  const out = resolve(outDir, `${slug}.png`);
  writeFileSync(out, png);
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const slugs = process.argv.includes('--all')
    ? readdirSync(SRC).filter(f => f.endsWith('.json')).map(f => f.replace(/\.json$/, ''))
    : process.argv.slice(2).filter(a => !a.startsWith('--'));
  if (!slugs.length) { console.error('použití: node scripts/card.js <slug> | --all'); process.exit(1); }
  for (const s of slugs) console.log('✓', renderCard(s));
}
