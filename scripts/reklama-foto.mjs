import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';
import { RESVG_FONT } from '../social/reels/lib/text.js';
const W = 1080, H = 1350;
const foto = 'data:image/jpeg;base64,' + readFileSync('assets/photos/zima-v-ml/22.jpg').toString('base64');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
<rect width="${W}" height="${H}" fill="#FAF8F3"/>
<image href="${foto}" x="0" y="430" width="${W}" height="${H - 430 - 18}" preserveAspectRatio="xMidYMid slice"/>
<rect x="72" y="80" width="96" height="96" rx="19" fill="#00B2A8"/>
<text x="120" y="141" text-anchor="middle" font-size="44" font-weight="900" letter-spacing="-1" fill="#fff">ML!</text>
<text x="190" y="122" font-size="36" font-weight="900" fill="#111">MARIÁNKY</text>
<text x="190" y="162" font-size="28" font-weight="700" fill="#008078">víte, co se děje</text>
<text x="72" y="290" font-size="76" font-weight="900" letter-spacing="-2" fill="#111">S námi to víte dřív.</text>
<text x="72" y="360" font-size="34" font-weight="500" fill="#333">Co se děje v Mariánkách, na jednom místě.</text>
<rect x="0" y="${H - 18}" width="${W}" height="18" fill="#00B2A8"/>
<text x="${W - 24}" y="${H - 40}" text-anchor="end" font-size="20" font-weight="600" fill="#fff" fill-opacity="0.85">Foto: Redakce</text>
</svg>`;
writeFileSync('assets/ads/reklama-kolonada.png', new Resvg(svg, { font: RESVG_FONT }).render().asPng());
