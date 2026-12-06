// Modelový list avatara Pepy → assets/brand/pepa-list.png (+ avatar)
import { writeFileSync, mkdirSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { kompik } from '../social/reels/characters/kompik.js';
import { C } from '../social/reels/lib/palette.js';
import { RESVG_FONT } from '../social/reels/lib/text.js';

mkdirSync('assets/brand', { recursive: true });
const poses = [
  ['klid', {}],
  ['nadšení', { needle: 0, eyes: { mood: 'happy' }, mouth: { shape: 'grin' }, armL: { a: 150 }, armR: { a: 150 } }],
  ['ukazuje', { needle: 20, armR: { a: 95, bend: 0, point: true }, mouth: { open: 0.5 }, brows: 'up' }],
  ['skeptický', { needle: 60, brows: 'skeptic', mouth: { shape: 'flat' }, eyes: { lookX: 0.6 } }],
  ['šok', { needle: -10, eyes: { mood: 'wide' }, brows: 'up', mouth: { shape: 'o' }, armL: { a: 120 }, armR: { a: 120 } }],
  ['smutek', { needle: 150, eyes: { mood: 'sad', lookY: 0.5 }, brows: 'worried', mouth: { shape: 'frown' } }],
];
const cw = 420, ch = 620;
const cells = poses.map(([name, p], i) => {
  const x = (i % 3) * cw + cw / 2, y = Math.floor(i / 3) * ch + ch - 70;
  return kompik({ x, y, s: 0.78, ...p }).svg +
    `<text x="${x}" y="${y + 52}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30" fill="${C.ink}">${name}</text>`;
}).join('');
const W = cw * 3, H = ch * 2;
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${C.sand}"/>${cells}</svg>`;
writeFileSync('assets/brand/pepa-list.png', new Resvg(sheet, { font: RESVG_FONT }).render().asPng());
const av = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720"><rect width="720" height="720" fill="${C.brand}"/><circle cx="360" cy="360" r="330" fill="${C.sand}"/>${kompik({ x: 360, y: 650, s: 1.05, needle: 20, eyes: { mood: 'happy' }, mouth: { shape: 'grin' } }).svg}</svg>`;
writeFileSync('assets/brand/pepa-avatar.png', new Resvg(av, { font: RESVG_FONT }).render().asPng());
console.log('ok');
