#!/usr/bin/env node
// Kinetické textové video (bez Pepy, bez hlasu) pro stránku „Mariánky – víte, co se děje“.
//
//   node scripts/kinetic.js <slug>             → assets/social/reels/<slug>.mp4 + .png (plakát)
//   node scripts/kinetic.js <slug> --sheet     → social/reels/out/<slug>-arch.png (kontaktní arch)
//
// Scénář = social/kinetic/<slug>.json:
// {
//   "title": "Advent ve městě *v číslech*",   // úvodní karta, *slovo* = žlutě
//   "kicker": "Zprávy z radnice",
//   "music": "social/reels/audio/music/hrava-pizzicato.mp3",
//   "slides": [
//     { "big": "224 250 Kč", "text": "Vánoce v Domě Chopin", "note": "objednávka města u Infocentra", "dur": 3.6 },
//     { "list": ["14:00 | Vánoční trh na zámku", "…"], "head": "Pátek 11. 12.", "dur": 4.5 }
//   ],
//   "source": "Zdroje: registr smluv, usnesení rady 19. 11. 2026"
// }
// Každé číslo musí stát ve zdroji (stejné červené linie jako u videí s Pepou).

import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { Resvg } from '@resvg/resvg-js';
import { RESVG_FONT, measure } from '../social/reels/lib/text.js';
import { escapeXml as esc, ease, prog, clamp } from '../social/reels/lib/anim.js';
import { C } from '../social/reels/lib/palette.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1080, H = 1920, PAD = 96, MAXW = W - 2 * PAD, FPS = 30;
const AVATAR = readFileSync(resolve(ROOT, 'assets', 'brand', 'pepa-avatar.png')).toString('base64');
const INTRO = 2.6, OUTRO = 3.4;

// české jednopísmenné předložky a spojky nezůstávají na konci řádku
const glue = ws => ws.reduce((a, w) => { const last = a.at(-1); if (last && /^[vkszouaiVKSZOUAI]$/.test(last.t) && !last.glued) { last.t += '\u00A0' + w.t; last.emph = last.emph || w.emph; last.glued = true; } else a.push({ ...w }); return a; }, []);
function words(text) {
  const out = []; let emph = false;
  for (const raw of String(text).split(/\s+/).filter(Boolean)) {
    let t = raw, e = emph;
    if (t.startsWith('*')) { t = t.slice(1); e = true; }
    const ends = /\*[.,!?:;)]*$/.test(t);
    t = t.replace(/\*/g, '');
    out.push({ t, emph: e }); emph = e && !ends;
  }
  return out;
}
function wrap(text, size, weight, maxW = MAXW) {
  const ws = glue(words(text)), lines = []; let cur = [];
  for (const w of ws) {
    const test = [...cur, w].map(x => x.t).join(' ');
    if (cur.length && measure(test, size, weight) > maxW) { lines.push(cur); cur = [w]; } else cur.push(w);
  }
  if (cur.length) lines.push(cur);
  return lines;
}
function fit(text, size, weight, maxLines, min = 40) {
  let s = size, l;
  for (; s >= min; s -= 4) { l = wrap(text, s, weight); if (l.length <= maxLines) break; }
  return { size: s, lines: l };
}

/** Řádky slov, která po jednom vyjíždějí zespodu. */
function revealLines(lines, x, y, size, weight, lh, t, t0, fill, emphFill, step = 0.07, anchor = 'start') {
  let k = 0;
  return lines.map((ln, i) => {
    const lw = ln.reduce((a, w) => a + measure(w.t, size, weight) + size * 0.27, -size * 0.27);
    let cx = anchor === 'middle' ? x - lw / 2 : x;
    const spans = ln.map(w => {
      const p = ease.out(prog(t, t0 + k * step, t0 + k * step + 0.45)); k++;
      const ww = measure(w.t, size, weight) + size * 0.27;
      const s = `<text x="${cx}" y="${y + i * lh + (1 - p) * size * 0.6}" opacity="${p}" font-family="Inter" font-weight="${weight}" font-size="${size}" fill="${w.emph ? emphFill : fill}">${esc(w.t)}</text>`;
      cx += ww; return s;
    });
    return spans.join('');
  }).join('');
}

function background(t) {
  const a = t * 0.25;
  return `<defs><radialGradient id="g" cx="0.8" cy="0.15" r="0.9"><stop offset="0" stop-color="#1C5A44"/><stop offset="1" stop-color="${C.night}"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#g)"/>
<circle cx="${W - 60 + Math.sin(a) * 40}" cy="${180 + Math.cos(a) * 30}" r="260" fill="${C.amber}" fill-opacity="0.07"/>
<circle cx="${80 + Math.cos(a * 0.8) * 50}" cy="${H - 360 + Math.sin(a * 0.8) * 40}" r="200" fill="${C.amber}" fill-opacity="0.05"/>`;
}

function brandBar(alpha = 1) {
  const y = H - 210;
  return `<g opacity="${alpha}"><clipPath id="av"><circle cx="${PAD + 46}" cy="${y + 46}" r="46"/></clipPath>
<image x="${PAD}" y="${y}" width="92" height="92" href="data:image/png;base64,${AVATAR}" clip-path="url(#av)"/>
<text x="${PAD + 116}" y="${y + 40}" font-family="Inter" font-weight="900" font-size="32" fill="${C.white}">Mariánky – víte, co se děje</text>
<text x="${PAD + 116}" y="${y + 80}" font-family="Inter" font-weight="700" font-size="28" fill="${C.amber}">zpravy.lepsiml.cz</text></g>`;
}

function pill(text, x, y, t, t0) {
  const p = ease.outBack ? ease.outBack(prog(t, t0, t0 + 0.5)) : ease.out(prog(t, t0, t0 + 0.5));
  const k = text.toUpperCase(), w = measure(k, 32, 800) + k.length * 1.5 + 56;
  return `<g transform="translate(${x} ${y}) scale(${clamp(p, 0, 1.2)})" opacity="${clamp(p * 1.5)}"><rect width="${w}" height="64" rx="32" fill="${C.amber}"/>
<text x="28" y="44" font-family="Inter" font-weight="800" font-size="32" letter-spacing="1.5" fill="${C.night}">${esc(k)}</text></g>`;
}

export function compile(s) {
  let t = INTRO;
  const slides = s.slides.map(sl => { const o = { ...sl, t0: t, t1: t + (sl.dur || 3.6) }; t = o.t1; return o; });
  return { s, slides, duration: t + OUTRO };
}

export function frameSvg(tl, t) {
  const { s, slides, duration } = tl;
  const parts = [background(t)];
  const outroT0 = duration - OUTRO;
  if (t < INTRO) {
    const out = 1 - ease.in(prog(t, INTRO - 0.35, INTRO));
    const { size, lines } = fit(s.title, 128, 900, 4);
    const lh = size * 1.1, y = H / 2 - (lines.length * lh) / 2 + size * 0.4;
    parts.push(`<g opacity="${out}">`, pill(s.kicker || 'Zprávy z radnice', PAD, y - size - 90, t, 0.1),
      revealLines(lines, PAD, y, size, 900, lh, t, 0.35, C.white, C.amber, 0.09), '</g>');
  } else if (t < outroT0) {
    const sl = slides.find(x => t >= x.t0 && t < x.t1) || slides.at(-1);
    const i = slides.indexOf(sl), lt = t;
    const out = 1 - ease.in(prog(t, sl.t1 - 0.3, sl.t1));
    parts.push(`<g opacity="${out}">`);
    // počítadlo stránek
    parts.push(`<text x="${W - PAD}" y="${PAD + 40}" text-anchor="end" font-family="Inter" font-weight="800" font-size="30" fill="${C.amberSoft}" opacity="0.7">${i + 1} / ${slides.length}</text>`);
    if (s.kicker) parts.push(`<text x="${PAD}" y="${PAD + 40}" font-family="Inter" font-weight="800" font-size="30" letter-spacing="1.5" fill="${C.amberSoft}" opacity="0.7">${esc(s.kicker.toUpperCase())}</text>`);
    if (sl.list) {
      const head = fit(sl.head || '', 84, 900, 2);
      const hList = head.lines.length * head.size * 1.1 + 70 + sl.list.reduce((a, it) => a + Math.max(1, wrap(it.split(' | ')[1] || '', 46, 800, MAXW - 230).length) * 56 + 54, 0);
      let y = Math.round(H * 0.46 - hList / 2 + head.size);
      parts.push(revealLines(head.lines, PAD, y, head.size, 900, head.size * 1.1, lt, sl.t0 + 0.05, C.amber, C.amber, 0.06));
      y += head.lines.length * head.size * 1.1 + 70;
      sl.list.forEach((item, k) => {
        const [time, what] = item.split(' | ');
        const t0 = sl.t0 + 0.35 + k * 0.28, p = ease.out(prog(lt, t0, t0 + 0.45));
        const wl = wrap(what || '', 46, 800, MAXW - 230);
        parts.push(`<g opacity="${p}" transform="translate(${(1 - p) * 80} 0)">
<text x="${PAD}" y="${y}" font-family="Inter" font-weight="900" font-size="54" fill="${C.white}">${esc(time)}</text>
${wl.map((ln, j) => `<text x="${PAD + 230}" y="${y - 2 + j * 56}" font-family="Inter" font-weight="800" font-size="46" fill="#E8F0EA">${esc(ln.map(w => w.t).join(' '))}</text>`).join('')}</g>`);
        y += Math.max(1, wl.length) * 56 + 54;
      });
    } else {
      // výška bloku → svislé vystředění kolem 46 % výšky
      let bs0 = 200; if (sl.big) while (bs0 > 90 && measure(sl.big, bs0, 900) > MAXW) bs0 -= 8;
      const tx0 = sl.text ? fit(sl.text, sl.big ? 88 : 104, 900, sl.big ? 4 : 6) : null;
      const nt0 = sl.note ? wrap(sl.note, 42, 700) : [];
      const hBlock = (sl.big ? bs0 * 0.75 + 110 : 0) + (tx0 ? tx0.lines.length * tx0.size * 1.12 + 30 : 0) + nt0.length * 56;
      let y = Math.round(H * 0.5 - hBlock / 2 + (sl.big ? bs0 * 0.75 : (tx0 ? tx0.size : 0)));
      if (sl.big) {
        const pb = ease.outBack ? ease.outBack(prog(lt, sl.t0 + 0.05, sl.t0 + 0.6)) : ease.out(prog(lt, sl.t0 + 0.05, sl.t0 + 0.6));
        let bs = 200; while (bs > 90 && measure(sl.big, bs, 900) > MAXW) bs -= 8;
        parts.push(`<g transform="translate(${PAD} ${y}) scale(${pb})" opacity="${clamp(pb)}"><text x="0" y="0" font-family="Inter" font-weight="900" font-size="${bs}" fill="${C.amber}">${esc(sl.big)}</text></g>`);
        y += 110;
      }
      if (sl.text) {
        const tx = tx0;
        parts.push(revealLines(tx.lines, PAD, y, tx.size, 900, tx.size * 1.12, lt, sl.t0 + 0.4, C.white, C.amber));
        y += tx.lines.length * tx.size * 1.12 + 30;
      }
      if (sl.note) {
        const nt = nt0;
        const p = ease.out(prog(lt, sl.t0 + 0.9, sl.t0 + 1.4));
        parts.push(`<g opacity="${p}">${nt.map((ln, j) => `<text x="${PAD}" y="${y + 24 + j * 56}" font-family="Inter" font-weight="700" font-size="42" fill="#CFE0D4">${esc(ln.map(w => w.t).join(' '))}</text>`).join('')}</g>`);
      }
    }
    parts.push('</g>');
  } else {
    const p = ease.out(prog(t, outroT0, outroT0 + 0.6));
    const cy = H / 2 - 160;
    parts.push(`<g opacity="${p}"><clipPath id="avb"><circle cx="${W / 2}" cy="${cy}" r="150"/></clipPath>
<image x="${W / 2 - 150}" y="${cy - 150}" width="300" height="300" href="data:image/png;base64,${AVATAR}" clip-path="url(#avb)" transform="translate(0 ${(1 - p) * 60})"/>
<text x="${W / 2}" y="${cy + 260}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="58" fill="${C.white}">Víc na zpravy.lepsiml.cz</text>
<text x="${W / 2}" y="${cy + 330}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="34" fill="${C.amber}">Mariánky – víte, co se děje</text>
${wrap(s.source || '', 28, 700, MAXW).map((ln, j) => `<text x="${W / 2}" y="${cy + 430 + j * 38}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="28" fill="#9DB8A8">${esc(ln.map(w => w.t).join(' '))}</text>`).join('')}
<text x="${W / 2}" y="${H - 120}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="26" fill="#9DB8A8">Animace a text: AI · zkontroloval člověk</text></g>`);
  }
  if (t < outroT0) parts.push(brandBar(clamp(t / 0.5)));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('\n')}</svg>`;
}

const png = (svg, w = W) => new Resvg(svg, { font: RESVG_FONT, fitTo: { mode: 'width', value: w } }).render().asPng();

function sheet(tl, out) {
  const n = 12, cols = 4, tw = 270, th = 480, gap = 12, cells = [];
  for (let i = 0; i < n; i++) {
    const t = Math.min(tl.duration - 0.05, (i + 0.6) * (tl.duration / n));
    const x = gap + (i % cols) * (tw + gap), y = gap + Math.floor(i / cols) * (th + gap + 30);
    cells.push(`<image x="${x}" y="${y}" width="${tw}" height="${th}" href="data:image/png;base64,${png(frameSvg(tl, t), tw).toString('base64')}"/><text x="${x + tw / 2}" y="${y + th + 24}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="20">${t.toFixed(1)} s</text>`);
  }
  const sw = gap + cols * (tw + gap), sh = gap + 3 * (th + gap + 30);
  writeFileSync(out, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}"><rect width="${sw}" height="${sh}" fill="#fff"/>${cells.join('')}</svg>`, { font: RESVG_FONT }).render().asPng());
}

async function render(tl, slug) {
  const outDir = resolve(ROOT, 'assets', 'social', 'reels');
  mkdirSync(outDir, { recursive: true });
  const mp4 = resolve(outDir, `${slug}.mp4`);
  const music = tl.s.music ? resolve(ROOT, tl.s.music) : null;
  const d = tl.duration.toFixed(2);
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-'];
  if (music && existsSync(music)) args.push('-stream_loop', '-1', '-i', music, '-filter:a', `volume=0.55,afade=t=in:d=0.4,afade=t=out:st=${(tl.duration - 1.2).toFixed(2)}:d=1.2`, '-c:a', 'aac', '-b:a', '128k', '-shortest');
  args.push('-t', d, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4);
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'inherit'] });
  const frames = Math.ceil(tl.duration * FPS);
  for (let f = 0; f < frames; f++) {
    const buf = png(frameSvg(tl, f / FPS));
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise((ok, ko) => ff.on('close', c => (c ? ko(new Error(`ffmpeg ${c}`)) : ok())));
  // plakát = první obsahový slide v plné síle
  const pt = tl.slides[0] ? tl.slides[0].t0 + Math.min(2.2, (tl.slides[0].t1 - tl.slides[0].t0) - 0.4) : tl.duration / 2;
  writeFileSync(resolve(outDir, `${slug}.png`), png(frameSvg(tl, pt)));
  return mp4;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const slug = process.argv[2];
  if (!slug) { console.error('použití: node scripts/kinetic.js <slug> [--sheet]'); process.exit(1); }
  const s = JSON.parse(readFileSync(resolve(ROOT, 'social', 'kinetic', `${slug}.json`), 'utf8'));
  const tl = compile(s);
  if (tl.duration > 90) throw new Error(`video má ${tl.duration} s, Reels dovolí nejvýš 90`);
  if (process.argv.includes('--sheet')) {
    const dir = resolve(ROOT, 'social', 'reels', 'out'); mkdirSync(dir, { recursive: true });
    const out = resolve(dir, `${slug}-arch.png`); sheet(tl, out); console.log('✓', out);
  } else console.log('✓', await render(tl, slug), `(${tl.duration.toFixed(1)} s)`);
}
