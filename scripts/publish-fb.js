#!/usr/bin/env node
// Publikace schválených příspěvků z fronty posts/*.json na FB stránku přes Graph API.
//
// Spouští GitHub Action .github/workflows/publish.yml po merge do main (a denně cronem).
// Příspěvek bez `fb.id` se pošle na Facebook:
//   publish_at za víc než 11 min a do 28 dní → naplánuje se (Facebook ho zveřejní sám,
//                                              do té doby jde upravit/zrušit v Meta Business Suite)
//   publish_at za méně než 11 min / v minulosti → zveřejní se hned
//   publish_at za víc než 28 dní               → zatím se přeskočí (vezme ho pozdější běh)
// Výsledek (id, stav) se zapíše zpět do JSON a Action ho commitne → nic se nepošle dvakrát.
//
// Dvě cesty na Facebook (podle toho, který secret je nastavený):
//   ZERNIO_API_KEY            → přes Zernio API v2 (scripts/lib/zernio.js; zdarma do 2 účtů; stránka připojená
//                               jedním kliknutím přes OAuth, žádná Meta aplikace ani token stránky).
//                               Volitelně ZERNIO_ACCOUNT_ID, jinak se vezme první připojený Facebook.
//   FB_PAGE_ID + FB_PAGE_TOKEN → přímo přes Graph API (vlastní Meta aplikace, viz docs/).
// FB_GRAPH_VERSION (výchozí v27.0), DRY_RUN=1 → jen vypíše, co by udělal. FB_PAUSED=1 → kill switch.
//
//   node scripts/publish-fb.js            # běžný běh
//   DRY_RUN=1 node scripts/publish-fb.js  # zkouška bez Facebooku
//   node scripts/publish-fb.js --check    # jen validace fronty (běží i v PR)
//   node scripts/publish-fb.js --verify   # ověří připojení (Zernio účet / token stránky), nic nepublikuje

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { resolve, basename, relative, sep } from 'node:path';
import * as Z from './lib/zernio.js';

const ROOT = resolve(import.meta.dirname, '..');
const POSTS = resolve(ROOT, 'posts');
const V = process.env.FB_GRAPH_VERSION || 'v27.0';
const GRAPH = `https://graph.facebook.com/${V}`;
const PAGE = process.env.FB_PAGE_ID;
const TOKEN = process.env.FB_PAGE_TOKEN;
const ZKEY = process.env.ZERNIO_API_KEY;
const DRY = process.env.DRY_RUN === '1';
const CHECK = process.argv.includes('--check');
const VERIFY = process.argv.includes('--verify');
const MIN_AHEAD = 11 * 60, MAX_AHEAD = 28 * 24 * 3600;   // FB: > 10 min, < 29 (Reels) / 30 dní
const TYPES = ['reel', 'photo', 'text'];

const log = (...a) => console.log(...a);

function loadPosts() {
  if (!existsSync(POSTS)) return [];
  return readdirSync(POSTS).filter(f => f.endsWith('.json')).sort().map(f => {
    const path = resolve(POSTS, f);
    return { f, path, post: JSON.parse(readFileSync(path, 'utf8')) };
  });
}

/** Nahrávat ven se smí jen soubory z assets/ (ne cokoliv, co je na disku runneru). */
function vAssets(cesta, pripony) {
  const rel = relative(resolve(ROOT, 'assets'), resolve(ROOT, String(cesta)));
  return !rel.startsWith('..') && resolve(ROOT, 'assets', rel) === resolve(ROOT, String(cesta)) && pripony.test(rel.split(sep).pop());
}

/** Validace jednoho příspěvku; vrací pole chyb. */
export function validatePost(p, f = '') {
  const e = [];
  if (!TYPES.includes(p.type)) e.push(`type musí být ${TYPES.join('|')}`);
  if (!p.text || typeof p.text !== 'string') e.push('chybí text (popisek příspěvku)');
  if (p.text && p.text.length > 2200) e.push(`text má ${p.text.length} znaků (max 2200)`);
  if (!p.publish_at || Number.isNaN(Date.parse(p.publish_at))) e.push('publish_at chybí nebo není ISO datum (např. 2026-12-10T18:00:00+01:00)');
  if (p.publish_at && !/[+-]\d\d:\d\d$|Z$/.test(p.publish_at)) e.push('publish_at musí mít časové pásmo (+01:00 / +02:00)');
  if (p.type === 'reel') {
    if (!p.video) e.push('reel potřebuje video (cesta k MP4 v repu)');
    else if (!vAssets(p.video, /\.mp4$/i)) e.push('video musí být soubor .mp4 ve složce assets/');
    else if (!existsSync(resolve(ROOT, p.video))) e.push(`video ${p.video} v repu není`);
    else if (statSync(resolve(ROOT, p.video)).size > 100 * 1024 * 1024) e.push('video je větší než 100 MB');
  }
  if (p.type === 'photo') {
    if (!p.image) e.push('photo potřebuje image (cesta k PNG/JPG v repu)');
    else if (!vAssets(p.image, /\.(png|jpe?g)$/i)) e.push('image musí být soubor .png nebo .jpg ve složce assets/');
    else if (!existsSync(resolve(ROOT, p.image))) e.push(`obrázek ${p.image} v repu není`);
  }
  if (p.link && !/^https:\/\//.test(p.link)) e.push('link musí začínat https://');
  if (!p.approved_by) e.push('chybí approved_by (kdo příspěvek schválil — lidská kontrola, AI Act čl. 50)');
  return e.map(m => `${f}: ${m}`);
}

async function graph(path, params, { method = 'POST' } = {}) {
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const r = await fetch(`${GRAPH}/${path}`, { method, body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`${path}: ${j.error?.message || r.status} (${j.error?.code ?? ''}/${j.error?.error_subcode ?? ''})`);
  return j;
}

function caption(p) {
  return p.link && !p.text.includes(p.link) ? `${p.text}\n\n${p.link}` : p.text;
}

async function publishReel(p, when) {
  const file = readFileSync(resolve(ROOT, p.video));
  const start = await graph(`${PAGE}/video_reels`, { upload_phase: 'start' });
  const upUrl = start.upload_url || `https://rupload.facebook.com/video-upload/${V}/${start.video_id}`;
  const up = await fetch(upUrl, {
    method: 'POST',
    headers: { Authorization: `OAuth ${TOKEN}`, offset: '0', file_size: String(file.length), 'Content-Type': 'application/octet-stream' },
    body: file,
  });
  const uj = await up.json().catch(() => ({}));
  if (!up.ok || !uj.success) throw new Error(`upload videa: ${uj.error?.message || up.status}`);
  const fin = {
    video_id: start.video_id, upload_phase: 'finish', description: caption(p),
    is_ai_generated: String(p.is_ai_generated !== false),
  };
  if (p.title) fin.title = p.title;
  if (when) Object.assign(fin, { video_state: 'SCHEDULED', scheduled_publish_time: String(when) });
  else fin.video_state = 'PUBLISHED';
  await graph(`${PAGE}/video_reels`, fin);
  return { id: start.video_id, kind: 'reel' };
}

async function publishPhoto(p, when) {
  const fd = new FormData();
  fd.set('source', new Blob([readFileSync(resolve(ROOT, p.image))]), basename(p.image));
  fd.set('caption', caption(p));
  fd.set('access_token', TOKEN);
  if (when) { fd.set('published', 'false'); fd.set('scheduled_publish_time', String(when)); }
  const r = await fetch(`${GRAPH}/${PAGE}/photos`, { method: 'POST', body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`photos: ${j.error?.message || r.status}`);
  return { id: j.post_id || j.id, kind: 'photo' };
}

async function publishText(p, when) {
  const params = { message: p.text };
  if (p.link) params.link = p.link;
  if (when) Object.assign(params, { published: 'false', scheduled_publish_time: String(when) });
  const j = await graph(`${PAGE}/feed`, params);
  return { id: j.id, kind: 'text' };
}

// ── Zernio (API v2, klient ve scripts/lib/zernio.js) ─────────────────────────
let zAccount = null;
async function zernioAccount() {
  if (zAccount) return zAccount;
  zAccount = await Z.facebookAccountId(ZKEY, process.env.ZERNIO_ACCOUNT_ID);
  log(`Zernio: Facebook účet ${zAccount}`);
  return zAccount;
}

const zernioDelete = id => Z.deletePost(ZKEY, id);

async function publishZernio(p, when, f = '', replacing = null) {
  const accountId = await zernioAccount();
  let media = null, reel = null;
  if (p.type === 'reel') {
    media = { type: 'video', url: await Z.upload(ZKEY, resolve(ROOT, p.video), 'video/mp4') };
    reel = { isAiGenerated: p.is_ai_generated !== false, title: p.title };
  } else if (p.type === 'photo') {
    const ct = /\.png$/i.test(p.image) ? 'image/png' : 'image/jpeg';
    media = { type: 'image', url: await Z.upload(ZKEY, resolve(ROOT, p.image), ct) };
  }
  const body = Z.postBody({ content: caption(p), accountId, when, media, reel });
  const res = await Z.createPost(ZKEY, body, Z.postKey(f, body, replacing || ''));
  if (res.job) log(`… ${f}: Zernio dokončuje na pozadí (${res.job})`);
  return { id: res.id, kind: `${p.type} (zernio)` };
}

async function verify() {
  if (ZKEY) {
    const fb = await Z.facebookAccounts(ZKEY);
    log(`Zernio API v2: připojených Facebook účtů ${fb.length}`);
    for (const a of fb) log(`::notice title=Zernio Facebook::${a.displayName || a.username || '?'} · id ${a.id} · stav ${a.status}${a.platformStatus ? ` / ${a.platformStatus}` : ''}`);
    if (!fb.length) { log('::error title=Zernio::Klíč funguje, ale není připojený žádný Facebook (Connect → Facebook → vybrat stránku).'); process.exit(1); }
    return;
  }
  if (PAGE && TOKEN) {
    const r = await fetch(`${GRAPH}/me?fields=id,name&access_token=${encodeURIComponent(TOKEN)}`);
    const j = await r.json();
    if (j.error) { log(`::error title=Graph API::${j.error.message}`); process.exit(1); }
    log(`::notice title=Graph API::token patří stránce ${j.name} (${j.id})`);
    return;
  }
  log('::error title=Připojení::Není nastavený ZERNIO_API_KEY ani FB_PAGE_ID + FB_PAGE_TOKEN.');
  process.exit(1);
}

async function main() {
  if (VERIFY) return verify();
  const items = loadPosts();
  const errors = items.flatMap(({ f, post }) => validatePost(post, f));
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  // `"replace": true` = nahradit už naplánovaný post novou verzí (smazat starý v Zerniu, poslat nový)
  const pending = i => !i.post.fb?.id || i.post.replace === true;
  log(`Fronta: ${items.length} příspěvků, k odeslání ${items.filter(pending).length} (z toho výměn ${items.filter(i => i.post.fb?.id && i.post.replace === true).length}).`);
  if (CHECK) return;
  if (!items.some(pending)) { log('Nic k odeslání.'); return; }
  if (process.env.FB_PAUSED === '1') { log('FB_PAUSED=1 — publikace je pozastavená, nic se neposílá.'); return; }
  if (!DRY && !ZKEY && (!PAGE || !TOKEN)) { console.error('Chybí ZERNIO_API_KEY, nebo FB_PAGE_ID + FB_PAGE_TOKEN (GitHub Secrets).'); process.exit(1); }
  log(`Cesta: ${ZKEY ? 'Zernio' : 'Graph API'}`);

  const now = Math.floor(Date.now() / 1000);
  let sent = 0, failed = 0;
  // dokončit smazání starých verzí, které minule selhalo
  for (const { f, path, post } of items) {
    if (!post.delete_pending?.length || !ZKEY || DRY) continue;
    const left = [];
    for (const id of post.delete_pending) {
      try { await zernioDelete(id); post.replaced = [...(post.replaced || []), id]; log(`🗑 ${f}: starý post ${id} smazán (opakovaný pokus)`); }
      catch (err) { left.push(id); console.error(`✗ ${f}: starý post ${id} se stále nedaří smazat: ${err.message}`); failed++; }
    }
    if (left.length) post.delete_pending = left; else delete post.delete_pending;
    writeFileSync(path, JSON.stringify(post, null, 2) + '\n');
  }
  for (const { f, path, post } of items) {
    if (!pending({ post })) continue;
    const at = Math.floor(Date.parse(post.publish_at) / 1000);
    const replacing = post.fb?.id && post.replace === true;
    if (replacing) {
      if (!ZKEY) { console.error(`✗ ${f}: výměna naplánovaného postu funguje jen přes Zernio`); failed++; continue; }
      if (at - now < MIN_AHEAD) {
        if (DRY) { log(`[dry-run] ${f}: ${post.publish_at} je moc blízko nebo vyšel — výměnu by přeskočil`); continue; }
        log(`⏭ ${f}: ${post.publish_at} už je moc blízko nebo vyšel — výměnu přeskakuji, nechávám původní`);
        delete post.replace; writeFileSync(path, JSON.stringify(post, null, 2) + '\n'); continue;
      }
      if (DRY) { log(`[dry-run] ${f}: poslat novou verzi a pak smazat starý ${post.fb.id}`); continue; }
    }
    const ahead = at - now;
    if (ahead > MAX_AHEAD) { log(`⏳ ${f}: ${post.publish_at} je dál než 28 dní — počká na pozdější běh`); continue; }
    const when = ahead >= MIN_AHEAD ? at : null;
    const how = when ? `naplánovat na ${post.publish_at}` : 'zveřejnit hned';
    if (DRY) { log(`[dry-run] ${f}: ${post.type} → ${how}`); continue; }
    try {
      const fn = ZKEY ? publishZernio : post.type === 'reel' ? publishReel : post.type === 'photo' ? publishPhoto : publishText;
      const res = await fn(post, when, f, replacing ? post.fb.id : null);
      const oldId = replacing ? post.fb.id : null;
      post.fb = { ...res, state: when ? 'scheduled' : 'published', at: post.publish_at, sent_at: new Date().toISOString() };
      delete post.replace;
      if (oldId) {
        // nová verze už je naplánovaná, teprve teď mažeme starou; když smazání selže, zkusí se při dalším běhu
        try { await zernioDelete(oldId); post.replaced = [...(post.replaced || []), oldId]; log(`🗑 ${f}: starý naplánovaný post ${oldId} smazán`); }
        catch (err) { post.delete_pending = [...(post.delete_pending || []), oldId]; console.error(`✗ ${f}: nová verze je naplánovaná, ale starý post ${oldId} se nepodařilo smazat (${err.message}) — zkusím při dalším běhu`); failed++; }
      }
      writeFileSync(path, JSON.stringify(post, null, 2) + '\n');
      log(`✓ ${f}: ${post.type} → ${how} (id ${res.id})`);
      sent++;
    } catch (err) {
      console.error(`✗ ${f}: ${err.message}`);
      failed++;
    }
  }
  log(`Hotovo: odesláno ${sent}, chyb ${failed}.`);
  if (failed) process.exit(1);
}

main().catch(err => { console.error(err); process.exit(1); });
