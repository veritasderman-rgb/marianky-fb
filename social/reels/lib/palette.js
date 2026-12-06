// Paleta animovaných příspěvků stránky „Mariánky – víte, co se děje“.
// Brand stránky: lázeňská tmavá zeleň #0F3D2E + žlutá #F2C230 (cover, profilovka).
// Průvodce videí: kreslený Pepa (avatar Josefa Pavlovice), characters/kompik.js.
// Motor převzatý z HSPA Monitoru (Kompík) — názvy klíčů zůstávají kvůli kompatibilitě.

export const C = {
  ink: '#1F1A14',        // obrysy, text
  inkSoft: '#4A3F33',    // vnitřek pusy, stíny
  paper: '#FBF8F1',      // tělo Kompíka, bubliny
  cream: '#FFF6E2',      // ciferník
  sand: '#E8F0EA',       // pozadí scény (světlá lázeňská zeleň)
  sand2: '#CFE0D4',      // podlaha, vzor
  night: '#0F3D2E',      // tmavé pozadí = brand zeleň stránky
  amber: '#F2C230',      // brand žlutá / zvýraznění
  amberSoft: '#FFD98F',
  green: '#5FD083',      // good
  greenDeep: '#2E9E5B',
  sky: '#8EC5E8',        // neutrální skupina (OECD, EU)
  skyDeep: '#3F8CC0',
  plum: '#B48AD8',       // doplňková postavička
  blush: '#FFB38A',      // tváře
  skin1: '#F6D2B0',
  skin2: '#D9A37A',
  skin3: '#9C6B48',
  grey: '#A99E8C',
  white: '#FFFFFF',
  brand: '#0F3D2E',      // tmavá zeleň stránky (pás na pohárku, logo)
  gold: '#D9A520',       // zlatý okraj pohárku
  water: '#6CC4E8',      // pramínek
  waterDeep: '#2F8FC0',
  // ↓ jen pro kompatibilitu se starým kódem (dřív hrot střelky); u Pramínka = voda
  needle: '#2F8FC0',
};

/** Barvy, které smí nést postavičky (obleky, cedule, skupiny). */
export const CAST_COLORS = ['amber', 'green', 'sky', 'plum', 'sand2', 'grey', 'paper', 'skyDeep', 'greenDeep'];

export const FONT = {
  sans: 'Inter',
  serif: 'Source Serif 4',
};
