#!/usr/bin/env node
// Ověří, že každá citace `facts[].quote` ve scénářích videí doslova stojí v článku
// (`article` = URL na zpravy.lepsiml.cz). Číslo, které v článku není, do videa nesmí.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const DIR = resolve(import.meta.dirname, '..', 'social', 'reels', 'scripts');
const norm = s => s.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'")
  .replace(/[  ]/g, ' ').replace(/\s+/g, ' ').replace(/\s+([.,!?;:])/g, '$1').trim();

let bad = 0;
for (const f of readdirSync(DIR).filter(f => f.endsWith('.json'))) {
  const s = JSON.parse(readFileSync(resolve(DIR, f), 'utf8'));
  if (!/^https:\/\//.test(s.article || '')) { console.error(`✗ ${f}: article není URL`); bad++; continue; }
  const r = await fetch(s.article);
  if (!r.ok) { console.error(`✗ ${f}: článek ${s.article} vrátil ${r.status}`); bad++; continue; }
  const text = norm(await r.text());
  for (const fact of s.facts || []) {
    if (!text.includes(norm(fact.quote))) { console.error(`✗ ${f}: citace faktu „${fact.id}“ v článku není: ${fact.quote}`); bad++; }
  }
  console.log(`✓ ${f}`);
}
process.exit(bad ? 1 : 0);
