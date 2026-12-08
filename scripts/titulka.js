/**
 * Titulní fotka a profilovka FB stránky „Mariánky – víte, co se děje“ ve značce ML!
 *
 *   node scripts/titulka.js
 *
 * Vyrobí do assets/brand/:
 *   fb-profilovka.png       1080 × 1080, ML! na tyrkysové (FB ji ořízne do kruhu)
 *   fb-titulka.png          1640 × 624, celoroční (Kolonáda na jaře)
 *   fb-titulka-zima.png     1640 × 624, zimní (Kolonáda s vánočním stromem)
 *
 * Bezpečná zóna titulky: na mobilu FB ukáže jen střed (asi x 265–1375),
 * na počítači překryje levý spodní roh profilovka. Text proto stojí
 * v pásu x 300–880 a v horních dvou třetinách. Fotky jsou redakce.
 */
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RESVG_FONT, measure } from '../social/reels/lib/text.js';
import { escapeXml as esc } from '../social/reels/lib/anim.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'assets', 'brand');
const KREM = '#FAF8F3';
const CERN = '#111111';
const TYRKYS = '#00B2A8';
const TYRKYS_TMAVY = '#008078';

function zalom(text, size, weight, sirka) {
  const slova = text.split(' ');
  const radky = [];
  let r = '';
  for (const s of slova) {
    const zkus = r ? `${r} ${s}` : s;
    if (measure(zkus, size, weight) > sirka && r) { radky.push(r); r = s; } else r = zkus;
  }
  if (r) radky.push(r);
  return radky;
}

function fotkaData(rel) {
  return `data:image/jpeg;base64,${readFileSync(resolve(ROOT, 'assets', 'photos', rel)).toString('base64')}`;
}

function logo(x, y, s) {
  // Tyrkysový čtverec se zaoblením a bílým ML!, s = strana čtverce.
  return `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.2}" fill="${TYRKYS}"/>` +
    `<text x="${x + s / 2}" y="${y + s * 0.66}" text-anchor="middle" font-size="${s * 0.46}" font-weight="900" letter-spacing="${-s * 0.012}" fill="#fff">ML!</text>`;
}

function titulka(fotka) {
  const W = 1640, H = 624, X = 300, SIRKA = 560, FOTO_X = 930;
  const nadpis = zalom('S námi to víte dřív.', 62, 900, 615);
  const podnadpis = zalom('Co se děje na radnici a v Mariánkách, každý den na jednom místě.', 28, 500, SIRKA);
  let y = 110;
  const casti = [];
  casti.push(logo(X, y, 84));
  casti.push(`<text x="${X + 104}" y="${y + 40}" font-size="34" font-weight="900" letter-spacing="0.5" fill="${CERN}">MARIÁNKY</text>`);
  casti.push(`<text x="${X + 104}" y="${y + 74}" font-size="24" font-weight="700" fill="${TYRKYS_TMAVY}">víte, co se děje</text>`);
  y += 84 + 86;
  for (const r of nadpis) { casti.push(`<text x="${X}" y="${y}" font-size="62" font-weight="900" letter-spacing="-1.5" fill="${CERN}">${esc(r)}</text>`); y += 72; }
  y += 6;
  for (const r of podnadpis) { casti.push(`<text x="${X}" y="${y}" font-size="28" font-weight="500" fill="#333">${esc(r)}</text>`); y += 38; }
  y += 18;
  casti.push(`<text x="${X}" y="${y}" font-size="24" font-weight="800" fill="${TYRKYS_TMAVY}">zpravy.lepsiml.cz</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${KREM}"/>
  <image href="${fotkaData(fotka)}" x="${FOTO_X}" y="0" width="${W - FOTO_X}" height="${H - 14}" preserveAspectRatio="xMidYMid slice"/>
  <text x="${W - 18}" y="${H - 30}" text-anchor="end" font-size="15" font-weight="600" fill="#fff" fill-opacity="0.85">Foto: Redakce</text>
  ${casti.join('\n  ')}
  <rect x="0" y="${H - 14}" width="${W}" height="14" fill="${TYRKYS}"/>
</svg>`;
}

function profilovka() {
  const S = 1080;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <rect width="${S}" height="${S}" fill="${TYRKYS}"/>
  <text x="${S / 2}" y="${S / 2 + 118}" text-anchor="middle" font-size="340" font-weight="900" letter-spacing="-10" fill="#fff">ML!</text>
</svg>`;
}

mkdirSync(OUT, { recursive: true });
const vystupy = [
  ['fb-profilovka.png', profilovka()],
  ['fb-titulka.png', titulka('jaro-2020/30.jpg')],
  ['fb-titulka-zima.png', titulka('zima-v-ml/22.jpg')],
];
for (const [jmeno, svg] of vystupy) {
  writeFileSync(resolve(OUT, jmeno), new Resvg(svg, { font: RESVG_FONT }).render().asPng());
  console.log(`assets/brand/${jmeno}`);
}
