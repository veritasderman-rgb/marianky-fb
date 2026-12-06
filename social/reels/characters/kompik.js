// PEPA — avatar Josefa Pavlovice, průvodce animovaných příspěvků stránky
// „Mariánky – víte, co se děje“ (na jeho vlastní přání místo vymyšleného maskota).
//
// Kreslený chibi: velká hlava, zrzavé vlasy učesané nahoru, zrzavé strniště,
// modré sako, bílá košile s rozepnutým límcem, hnědý pásek.
// Měřič nálady je ČUPŘINA na temeni (stejná logika jako střelka Kompíka v HSPA):
//   35°  = výchozí klid
//   0°   = nadšení / pozor, fakt! (čupřina vystřelí vzhůru)
//   >120° = smutek, zklamání (čupřina spadne do čela)
//   točení = zmatek, „počkej, cože?"
// Kód i API jsou převzaté z Kompíka (HSPA Monitor), proto se funkce dál jmenují
// kompik()/aimArm()/KOMPIK_HEIGHT — scéna je volá beze změny.
//
// kompik(pose) vrací { svg, hand: {l, r}, head, needleTip } — SVG skupinu
// v souřadnicích scény + globální pozice rukou (pro rekvizity) a hlavy (pro bublinu).

import { C } from '../lib/palette.js';
import { r1 } from '../lib/anim.js';

export const K = {
  R: 140,          // poloměr hlavy
  LEG: 58,         // délka nohou
  TORSO: 150,      // výška saka
  NEEDLE: 84,      // délka čupřiny
  ARM: 112,
};
const BODY_CY = K.LEG + K.TORSO + K.R - 40;   // střed hlavy nad zemí
const SH_Y = -K.LEG - K.TORSO + 34;            // výška ramen
const SH_X = 92;

const P = {
  skin: '#F3CDAE',
  skinShade: '#E2AE8A',
  hair: '#B4602A',
  hairDark: '#8A4318',
  beard: '#B4602A',
  suit: '#4E72A8',
  suitDark: '#3A5A8C',
  shirt: '#FFFFFF',
  belt: '#9C5A2C',
  trousers: '#2B3A55',
};

const DEG = Math.PI / 180;

function toGlobal(p, { x, y, s, sx, sy, lean }) {
  const lx = p[0] * s * sx, ly = p[1] * s * sy;
  const c = Math.cos(lean * DEG), si = Math.sin(lean * DEG);
  return [x + lx * c - ly * si, y + lx * si + ly * c];
}

/** Paže v rukávu saka: rameno → ruka s ohybem. side = -1 levá (z pohledu diváka), +1 pravá. */
function arm(side, a, bend, len, pointing) {
  const sh = [side * SH_X, SH_Y];
  const dir = [side * Math.sin(a * DEG), Math.cos(a * DEG)];
  const hand = [sh[0] + dir[0] * len, sh[1] + dir[1] * len];
  const mid = [(sh[0] + hand[0]) / 2, (sh[1] + hand[1]) / 2];
  const perp = [-dir[1] * side, dir[0] * side];
  const ctrl = [mid[0] + perp[0] * bend * 34, mid[1] + perp[1] * bend * 34];
  const d = `M${r1(sh[0])},${r1(sh[1])} Q${r1(ctrl[0])},${r1(ctrl[1])} ${r1(hand[0])},${r1(hand[1])}`;
  let svg = `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="40" stroke-linecap="round"/>`;
  svg += `<path d="${d}" fill="none" stroke="${P.suit}" stroke-width="26" stroke-linecap="round"/>`;
  svg += `<circle cx="${r1(hand[0])}" cy="${r1(hand[1])}" r="21" fill="${P.skin}" stroke="${C.ink}" stroke-width="7"/>`;
  if (pointing) {
    const b = [hand[0] + dir[0] * 16, hand[1] + dir[1] * 16];
    const f = [hand[0] + dir[0] * 44, hand[1] + dir[1] * 44];
    svg += `<line x1="${r1(b[0])}" y1="${r1(b[1])}" x2="${r1(f[0])}" y2="${r1(f[1])}" stroke="${C.ink}" stroke-width="20" stroke-linecap="round"/>`;
    svg += `<line x1="${r1(b[0])}" y1="${r1(b[1])}" x2="${r1(f[0])}" y2="${r1(f[1])}" stroke="${P.skin}" stroke-width="7" stroke-linecap="round"/>`;
  }
  return { svg, hand };
}

function eyes({ blink = 0, lookX = 0, lookY = 0, mood = 'normal' }) {
  const out = [];
  const ex = 50, ey = -BODY_CY - 6;
  const dx = lookX * 9, dy = lookY * 7;
  for (const side of [-1, 1]) {
    const cx = side * ex + dx, cy = ey + dy;
    if (mood === 'happy') {
      out.push(`<path d="M${r1(cx - 18)},${r1(cy + 7)} Q${r1(cx)},${r1(cy - 20)} ${r1(cx + 18)},${r1(cy + 7)}" fill="none" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/>`);
      continue;
    }
    if (mood === 'closed' || blink > 0.85) {
      out.push(`<path d="M${r1(cx - 17)},${r1(cy)} Q${r1(cx)},${r1(cy + 9)} ${r1(cx + 17)},${r1(cy)}" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>`);
      continue;
    }
    const big = mood === 'wide' ? 1.22 : 1;
    const ry = 22 * big * (1 - blink * 0.9);
    const rx = 15 * big;
    out.push(`<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${C.ink}"/>`);
    if (ry > 8) {
      out.push(`<circle cx="${r1(cx - 5 * big)}" cy="${r1(cy - 8 * big)}" r="${r1(5.5 * big)}" fill="${C.white}"/>`);
      out.push(`<circle cx="${r1(cx + 5 * big)}" cy="${r1(cy + 7 * big)}" r="${r1(2.6 * big)}" fill="${C.white}" opacity="0.8"/>`);
    }
    if (mood === 'sad') {
      out.push(`<path d="M${r1(cx - rx - 4)},${r1(cy - 3)} L${r1(cx + rx + 4)},${r1(cy - 3 + side * 8)} L${r1(cx + rx + 4)},${r1(cy - ry - 6)} L${r1(cx - rx - 4)},${r1(cy - ry - 6)} Z" fill="${P.skin}"/>`);
    }
  }
  return out.join('');
}

function brows(kind = 'neutral', lookY = 0) {
  if (kind === 'none') return '';
  const y = -BODY_CY - 48 + lookY * 4;
  const out = [];
  for (const side of [-1, 1]) {
    const xo = side * 74, xi = side * 30;
    let yo = y, yi = y;
    if (kind === 'up') { yo -= 12; yi -= 14; }
    if (kind === 'worried') { yo += 6; yi -= 12; }
    if (kind === 'angry') { yo -= 8; yi += 10; }
    if (kind === 'skeptic') { if (side < 0) { yo -= 14; yi -= 16; } else { yo += 4; yi += 6; } }
    out.push(`<line x1="${r1(xo)}" y1="${r1(yo)}" x2="${r1(xi)}" y2="${r1(yi)}" stroke="${P.hairDark}" stroke-width="11" stroke-linecap="round"/>`);
  }
  return out.join('');
}

function mouth({ shape = 'smile', open = 0 }) {
  const y = -BODY_CY + 56;
  if (open > 0.06 || shape === 'grin') {
    const o = shape === 'grin' ? Math.max(open, 0.55) : open;
    const w = 28 + o * 8;
    const depth = 10 + o * 44;
    const top = shape === 'frown' ? -6 : 4;
    return `<path d="M${-w},${y} Q0,${r1(y + top)} ${w},${y} Q${r1(w * 0.9)},${r1(y + depth)} 0,${r1(y + depth)} Q${r1(-w * 0.9)},${r1(y + depth)} ${-w},${y} Z" fill="${C.inkSoft}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/>`
      + (o > 0.35 ? `<ellipse cx="0" cy="${r1(y + depth - 8)}" rx="${r1(w * 0.48)}" ry="${r1(5 + o * 5)}" fill="${C.blush}"/>` : '');
  }
  if (shape === 'frown') return `<path d="M-26,${y + 14} Q0,${y - 6} 26,${y + 14}" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>`;
  if (shape === 'flat') return `<line x1="-22" y1="${y + 6}" x2="22" y2="${y + 6}" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>`;
  if (shape === 'o') return `<ellipse cx="0" cy="${y + 10}" rx="12" ry="15" fill="${C.inkSoft}" stroke="${C.ink}" stroke-width="7"/>`;
  if (shape === 'wobble') return `<path d="M-28,${y + 8} q7,-8 14,0 t14,0 t14,0 t14,0" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>`;
  return `<path d="M-30,${y} Q0,${y + 26} 30,${y}" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>`;
}

/** Čupřina na temeni = měřič nálady (úhel jako střelka Kompíka). */
function needle(angle) {
  const L = K.NEEDLE;
  const py = -BODY_CY - K.R - 20;
  const a = angle * DEG;
  const tip = [Math.sin(a) * L, py - Math.cos(a) * L];
  // pramen vlasů: široký u kořene, ostrý na konci, lehce prohnutý
  const nx = Math.cos(a), ny = Math.sin(a);           // kolmice ke směru
  const w = 30;
  const c1 = [Math.sin(a) * L * 0.55 + nx * 18, py - Math.cos(a) * L * 0.55 + ny * 18];
  const d = `M${r1(-nx * w)},${r1(py - ny * w)} Q${r1(c1[0] - nx * 8)},${r1(c1[1] - ny * 8)} ${r1(tip[0])},${r1(tip[1])} Q${r1(c1[0] + nx * 22)},${r1(c1[1] + ny * 22)} ${r1(nx * w)},${r1(py + ny * w)} Z`;
  return {
    back: `<path d="${d}" fill="${P.hair}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/>`,
    pivot: '',
    tip,
  };
}

function legs(walk) {
  const out = [];
  for (const side of [-1, 1]) {
    const ph = walk == null ? 0 : Math.sin(walk + (side > 0 ? Math.PI : 0));
    const lift = walk == null ? 0 : Math.max(0, ph) * 18;
    const fx = side * 40 + ph * 16;
    out.push(`<line x1="${side * 38}" y1="${-K.LEG - 6}" x2="${r1(fx)}" y2="${r1(-lift - 10)}" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>`);
    out.push(`<line x1="${side * 38}" y1="${-K.LEG - 6}" x2="${r1(fx)}" y2="${r1(-lift - 10)}" stroke="${P.trousers}" stroke-width="22" stroke-linecap="round"/>`);
    out.push(`<ellipse cx="${r1(fx + side * 12)}" cy="${r1(-lift - 6)}" rx="31" ry="16" fill="${C.ink}"/>`);
    out.push(`<ellipse cx="${r1(fx + side * 4)}" cy="${r1(-lift - 12)}" rx="10" ry="4" fill="${C.white}" opacity="0.35"/>`);
  }
  return out.join('');
}

/** Trup: modré sako, bílá košile, hnědý pásek. */
function torso() {
  const top = -K.LEG - K.TORSO, bot = -K.LEG + 4;
  const tw = 100, bw = 84;
  const jacket = `M${-tw},${top + 36} Q${-tw},${top} ${-tw + 40},${top} L${tw - 40},${top} Q${tw},${top} ${tw},${top + 36} L${bw},${bot} L${-bw},${bot} Z`;
  return `<path d="${jacket}" fill="${P.suit}" stroke="${C.ink}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M-34,${top + 2} L0,${top + 70} L34,${top + 2} Z" fill="${P.shirt}" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M-34,${top + 2} L-12,${top + 30} L-26,${top + 40} L0,${top + 70}" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M34,${top + 2} L12,${top + 30} L26,${top + 40} L0,${top + 70}" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M-36,${top + 4} L-8,${top + 74} L-30,${bot - 26}" fill="none" stroke="${P.suitDark}" stroke-width="7" stroke-linecap="round"/>
    <path d="M36,${top + 4} L8,${top + 74} L30,${bot - 26}" fill="none" stroke="${P.suitDark}" stroke-width="7" stroke-linecap="round"/>
    <circle cx="0" cy="${top + 96}" r="7" fill="${P.suitDark}" stroke="${C.ink}" stroke-width="4"/>
    <rect x="${-bw}" y="${bot - 22}" width="${bw * 2}" height="18" fill="${P.belt}" stroke="${C.ink}" stroke-width="6"/>
    <rect x="-13" y="${bot - 24}" width="26" height="22" rx="4" fill="#D9B26A" stroke="${C.ink}" stroke-width="5"/>`;
}

/** Hlava: uši, obličej, strniště, vlasy učesané nahoru s pěšinkou. */
function dial() {
  const R = K.R, cy = -BODY_CY;
  const ears = [-1, 1].map(sd => `<ellipse cx="${sd * (R - 4)}" cy="${cy + 6}" rx="22" ry="32" fill="${P.skin}" stroke="${C.ink}" stroke-width="8"/>
    <path d="M${sd * (R - 2)},${cy - 8} q${sd * 8},14 0,28" fill="none" stroke="${P.skinShade}" stroke-width="6" stroke-linecap="round"/>`).join('');
  // vousy: pás kolem brady a čelisti + knír
  const beard = `<path d="M${-R + 18},${cy + 6} Q${-R + 26},${cy + R - 6} 0,${cy + R + 4} Q${R - 26},${cy + R - 6} ${R - 18},${cy + 6} Q${R - 34},${cy + 108} 0,${cy + 116} Q${-R + 34},${cy + 108} ${-R + 18},${cy + 6} Z" fill="${P.beard}" opacity="0.42"/>
    <path d="M-40,${cy + 44} Q0,${cy + 30} 40,${cy + 44} Q20,${cy + 52} 0,${cy + 46} Q-20,${cy + 52} -40,${cy + 44} Z" fill="${P.beard}" opacity="0.7"/>`;
  // vlasy: čepice nahoře, pěšinka vlevo, objem nahoru doprava
  const hair = `<path d="M${-R + 6},${cy - 8} Q${-R - 10},${cy - R + 10} ${-56},${cy - R - 30} Q${0},${cy - R - 62} ${R - 34},${cy - R - 8} Q${R + 10},${cy - 72} ${R - 6},${cy - 12} Q${R - 26},${cy - 58} ${44},${cy - 66} Q${-24},${cy - 76} ${-58},${cy - 58} Q${-R + 28},${cy - 54} ${-R + 6},${cy - 8} Z" fill="${P.hair}" stroke="${C.ink}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M${-70},${cy - R - 12} Q${-24},${cy - 100} ${44},${cy - 98}" fill="none" stroke="${P.hairDark}" stroke-width="6" stroke-linecap="round"/>
    <path d="M${-18},${cy - R - 34} Q${44},${cy - R - 16} ${R - 30},${cy - 70}" fill="none" stroke="${P.hairDark}" stroke-width="6" stroke-linecap="round"/>`;
  return `${ears}
    <circle cx="0" cy="${cy}" r="${R}" fill="${P.skin}" stroke="${C.ink}" stroke-width="10"/>
    ${beard}
    <path d="M-6,${cy + 10} Q8,${cy + 26} -4,${cy + 32}" fill="none" stroke="${P.skinShade}" stroke-width="7" stroke-linecap="round"/>
    ${hair}`;
}

/**
 * @param {object} p  pozice a výraz
 *   x, y        bod na zemi mezi nohama (souřadnice scény)
 *   s           měřítko (1 = výška ~ 490 px vč. čupřiny)
 *   lean        náklon (°), squash (y-scale; x se dopočte)
 *   needle      úhel čupřiny (°; 0 = vzhůru, 35 = klid)
 *   eyes        { blink, lookX, lookY, mood: normal|happy|wide|sad|closed }
 *   brows       neutral|up|worried|angry|skeptic|none
 *   mouth       { shape: smile|grin|frown|flat|o|wobble, open: 0..1 }
 *   armL, armR  { a: úhel od svislice ven (°), bend: -1..1, point: bool }
 *   walk        fáze chůze (rad) nebo null
 *   blush       0..1, sweat: bool, opacity
 */
export function kompik(p = {}) {
  const s = p.s ?? 1, sq = p.squash ?? 1;
  const T = { x: p.x ?? 540, y: p.y ?? 1500, s, sy: sq, sx: 1 + (1 - sq) * 0.7, lean: p.lean ?? 0 };
  const nd = needle(p.needle ?? 35);
  const aL = arm(-1, p.armL?.a ?? 22, p.armL?.bend ?? 0.4, p.armL?.len ?? K.ARM, p.armL?.point);
  const aR = arm(1, p.armR?.a ?? 22, p.armR?.bend ?? 0.4, p.armR?.len ?? K.ARM, p.armR?.point);
  const blush = p.blush ?? 0.5;
  const cheeks = blush > 0 ? [-1, 1].map(sd =>
    `<ellipse cx="${sd * 86}" cy="${-BODY_CY + 30}" rx="20" ry="12" fill="${C.blush}" opacity="${r1(0.6 * blush)}"/>`).join('') : '';
  const sweat = p.sweat ? `<path d="M${K.R - 22},${-BODY_CY - 70} q14,22 0,30 q-14,-8 0,-30 Z" fill="${C.sky}" stroke="${C.ink}" stroke-width="5"/>` : '';

  const svg = `<g transform="translate(${r1(T.x)} ${r1(T.y)}) rotate(${r1(T.lean)}) scale(${r1(s * T.sx * 1000) / 1000} ${r1(s * T.sy * 1000) / 1000})"${p.opacity != null ? ` opacity="${r1(p.opacity * 100) / 100}"` : ''}>
    <ellipse cx="0" cy="4" rx="${r1(110 / Math.max(0.6, T.sy))}" ry="18" fill="${C.ink}" opacity="0.13"/>
    ${legs(p.walk ?? null)}
    ${torso()}
    ${aL.svg}${aR.svg}
    ${dial()}
    ${nd.back}
    ${cheeks}
    ${eyes(p.eyes || {})}
    ${brows(p.brows, p.eyes?.lookY || 0)}
    ${mouth(p.mouth || {})}
    ${sweat}
  </g>`;
  return {
    svg,
    hand: { l: toGlobal(aL.hand, T), r: toGlobal(aR.hand, T) },
    head: toGlobal([0, -BODY_CY - K.R - 20], T),
    needleTip: toGlobal(nd.tip, T),
  };
}

/** Úhel paže, aby ruka mířila na bod (gx, gy) ve scéně. */
export function aimArm(pose, side, gx, gy) {
  const s = pose.s ?? 1;
  const shx = (pose.x ?? 540) + side * SH_X * s;
  const shy = (pose.y ?? 1500) + SH_Y * s;
  const dx = (gx - shx) * side, dy = gy - shy;
  return Math.atan2(dx, dy) / DEG;   // 0 = dolů, 90 = vodorovně ven, 180 = nahoru
}

export const KOMPIK_HEIGHT = BODY_CY + K.R + K.NEEDLE - 20;
