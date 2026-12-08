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
const W = 1080, H = 1350, PAD = 88, MAXW = W - 2 * PAD;
const AVATAR = readFileSync(resolve(ROOT, 'assets', 'brand', 'pepa-avatar.png')).toString('base64');

/** Zalomí text s *zvýrazněním* do řádků; vrací [[{t, emph}], …]. */
// české jednopísmenné předložky a spojky nezůstávají na konci řádku
const glue = ws => ws.reduce((a, w) => { const last = a.at(-1); if (last && /^[vkszouaiVKSZOUAI]$/.test(last.t) && !last.glued) { last.t += '\u00A0' + w.t; last.emph = last.emph || w.emph; last.glued = true; } else a.push({ ...w }); return a; }, []);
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

export function cardSvg(c) {
  const parts = [];
  let y = PAD;
  // štítek
  const kicker = (c.kicker || 'Zprávy z radnice').toUpperCase();
  const kw = measure(kicker, 30, 800) + kicker.length * 1.5 + 52;
  parts.push(`<rect x="${PAD}" y="${y}" width="${kw}" height="58" rx="29" fill="${C.amber}"/>`);
  parts.push(`<text x="${PAD + 24}" y="${y + 40}" font-family="Inter" font-weight="800" font-size="30" letter-spacing="1.5" fill="${C.night}">${esc(kicker)}</text>`);
  y += 58;
  const top = y, body = [];
  const head = parts.splice(0);

  // titulek: zmenšuj, dokud se nevejde na 4 řádky
  let ts = 84, tl;
  for (; ts >= 56; ts -= 4) { tl = wrap(c.title, ts, 900, MAXW); if (tl.length <= 4) break; }
  const tlh = Math.round(ts * 1.12);
  parts.push(textLines(tl, PAD, y + ts, ts, 900, tlh, C.white, C.amber));
  y += tl.length * tlh + 56;

  // velké číslo
  if (c.number) {
    const ns = c.number.value.length > 7 ? 150 : 190;
    parts.push(`<text x="${PAD - 6}" y="${y + ns * 0.8}" font-family="Inter" font-weight="900" font-size="${ns}" fill="${C.amber}">${esc(c.number.value)}</text>`);
    y += ns * 0.8 + 20;
    const ll = wrap(c.number.label, 40, 700, MAXW);
    parts.push(textLines(ll, PAD, y + 40, 40, 700, 52, C.amberSoft, C.amber));
    y += ll.length * 52 + 48;
  }

  // text nebo seznam
  if (c.body) {
    const bl = wrap(c.body, 40, 700, MAXW);
    parts.push(textLines(bl, PAD, y + 40, 40, 700, 56, '#E8F0EA', C.amber));
    y += bl.length * 56 + 30;
  }
  if (c.list) {
    for (const item of c.list) {
      const [head, ...rest] = item.split(' | ');
      parts.push(`<rect x="${PAD}" y="${y + 6}" width="10" height="${rest.length ? 92 : 46}" rx="5" fill="${C.amber}"/>`);
      parts.push(`<text x="${PAD + 34}" y="${y + 44}" font-family="Inter" font-weight="900" font-size="42" fill="${C.white}">${esc(head)}</text>`);
      if (rest.length) parts.push(`<text x="${PAD + 34}" y="${y + 92}" font-family="Inter" font-weight="700" font-size="34" fill="#CFE0D4">${esc(rest.join(' | '))}</text>`);
      y += rest.length ? 128 : 76;
    }
  }
  if (y > H - 250) throw new Error(`karta „${c.title}“ přetéká (${Math.round(y)} px > ${H - 250}) — zkrať text`);
  // obsah svisle na střed mezi štítkem a patičkou (nejméně 64 px pod štítkem)
  const shift = Math.max(64, (H - 250 - y) / 2 + 32);
  const content = parts.splice(0);
  parts.push(...head, `<g transform="translate(0 ${Math.round(shift)})">`, ...content, '</g>');

  // patička
  const fy = H - 178;
  parts.push(`<line x1="${PAD}" y1="${fy}" x2="${W - PAD}" y2="${fy}" stroke="${C.amber}" stroke-opacity="0.5" stroke-width="2"/>`);
  parts.push(`<image x="${PAD}" y="${fy + 26}" width="104" height="104" href="data:image/png;base64,${AVATAR}" clip-path="url(#av)"/>`);
  parts.push(`<text x="${PAD + 128}" y="${fy + 70}" font-family="Inter" font-weight="900" font-size="34" fill="${C.white}">Mariánky – víte, co se děje</text>`);
  parts.push(`<text x="${PAD + 128}" y="${fy + 114}" font-family="Inter" font-weight="700" font-size="28" fill="${C.amber}">zpravy.lepsiml.cz</text>`);
  const src = wrap(c.source, 22, 700, MAXW);
  parts.push(textLines(src.slice(0, 1), PAD, fy - 22, 22, 700, 28, '#9DB8A8', '#9DB8A8'));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><clipPath id="av"><circle cx="${PAD + 52}" cy="${fy + 78}" r="52"/></clipPath>
<radialGradient id="glow" cx="0.85" cy="0.1" r="0.7"><stop offset="0" stop-color="#1C5A44"/><stop offset="1" stop-color="${C.night}"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<circle cx="${W - 40}" cy="40" r="170" fill="${C.amber}" fill-opacity="0.07"/>
${parts.join('\n')}
</svg>`;
}

export function renderCard(slug) {
  const c = JSON.parse(readFileSync(resolve(SRC, `${slug}.json`), 'utf8'));
  if (!c.title || !c.source) throw new Error(`${slug}: karta potřebuje title a source`);
  const png = new Resvg(cardSvg(c), { font: RESVG_FONT }).render().asPng();
  mkdirSync(OUT, { recursive: true });
  const out = resolve(OUT, `${slug}.png`);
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
