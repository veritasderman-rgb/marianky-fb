// Klient Zernio API v2 (https://docs.zernio.com) pro publikaci na FB stránku.
//
// Proti v1 (zernio.com/api/v1) se změnilo:
//   - adresa https://api.zernio.com/v2, klíč a hlavička Authorization: Bearer zůstávají,
//   - id je `id` (ne `_id`), seznamy vrací { data, pagination },
//   - upload ve třech krocích: POST /media/uploads → PUT na uploadUrl → POST /media/uploads/{id}/complete,
//   - vytvoření postu a uploadu chce hlavičku Idempotency-Key,
//   - volby Facebooku jsou v platforms[].platformOptions (dřív platformSpecificData),
//   - neznámé pole API odmítne (400 unknown_field), chyby mají tvar { error: { code, message, requestId, retryable } }.

import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export const ZAPI = process.env.ZERNIO_API_URL || 'https://api.zernio.com/v2';
const TRIES = 3;

/** Volání API v2; při chybě, kterou API označí jako opakovatelnou (nebo 429), zkusí znovu. */
export async function zfetch(key, path, { method = 'GET', body, idempotencyKey } = {}) {
  const headers = { Authorization: `Bearer ${key}` };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`${ZAPI}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return { status: r.status, location: r.headers?.get?.('location') || null, body: j };
    const e = j.error && typeof j.error === 'object' ? j.error : { message: j.error || j.message };
    const retry = (e.retryable === true || r.status === 429) && attempt < TRIES;
    if (retry) {
      const ra = Number(r.headers?.get?.('retry-after') ?? NaN);
      const wait = Number.isFinite(ra) ? ra : 2 ** attempt;
      await new Promise(res => setTimeout(res, wait * 1000));
      continue;
    }
    const detail = [e.code, e.param && `pole ${e.param}`, e.requestId && `requestId ${e.requestId}`].filter(Boolean).join(', ');
    throw new Error(`Zernio ${method} ${path}: ${e.message || r.status}${detail ? ` (${detail})` : ''}`);
  }
}

/** Připojené Facebook účty (stránky). */
export async function facebookAccounts(key) {
  const { body } = await zfetch(key, '/accounts?platform=facebook&limit=100');
  return (body.data || []).filter(a => a.platform === 'facebook');
}

/** Id Facebook účtu: z ZERNIO_ACCOUNT_ID, jinak první připojený. */
export async function facebookAccountId(key, preset) {
  if (preset) return preset;
  const fb = (await facebookAccounts(key)).find(a => a.status === 'connected');
  if (!fb) throw new Error('V Zerniu není připojený žádný Facebook účet (Connect → Facebook → vybrat stránku Mariánky).');
  return fb.id;
}

/** Nahraje soubor z disku a vrátí jeho veřejnou URL. */
export async function upload(key, file, contentType) {
  const data = readFileSync(file);
  const { body: up } = await zfetch(key, '/media/uploads', {
    method: 'POST',
    body: { filename: basename(file), contentType, size: data.length },
    idempotencyKey: randomUUID(),
  });
  const put = await fetch(up.uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: data });
  if (!put.ok) throw new Error(`Zernio upload ${basename(file)}: ${put.status}`);
  const { body: done } = await zfetch(key, `/media/uploads/${encodeURIComponent(up.id)}/complete`, { method: 'POST' });
  return done.url || up.url;
}

/**
 * Tělo POST /posts pro jednu FB stránku.
 * @param {object} o { content, accountId, when (unix s | null), media: {type,url}|null, reel: {isAiGenerated,title}|null }
 */
export function postBody({ content, accountId, when, media, reel }) {
  const fb = { platform: 'facebook', accountId };
  if (reel) fb.platformOptions = { contentType: 'reel', isAiGenerated: reel.isAiGenerated, ...(reel.title ? { title: reel.title } : {}) };
  const body = { content, platforms: [fb] };
  if (media) body.mediaItems = [media];
  if (when) Object.assign(body, { scheduledFor: new Date(when * 1000).toISOString(), timezone: 'Europe/Prague' });
  else body.publishNow = true;
  return body;
}

/**
 * Idempotency-Key postu: stejný soubor + stejné tělo = stejný klíč, takže když běh spadne
 * po odeslání a před zápisem fb.id, další běh dostane zpátky tentýž post místo druhého.
 * `salt` (id nahrazovaného postu) odliší novou verzi od té, kterou nahrazuje.
 */
export function postKey(file, body, salt = '') {
  return 'marianky-' + createHash('sha256').update(`${file}\n${salt}\n${JSON.stringify(body)}`).digest('hex').slice(0, 48);
}

/** Vytvoří (naplánuje / zveřejní) post. Vrací { id, status, job }. */
export async function createPost(key, body, idempotencyKey) {
  const r = await zfetch(key, '/posts', { method: 'POST', body, idempotencyKey });
  if (!r.body.id) throw new Error('Zernio POST /posts: odpověď bez id postu');
  return { id: r.body.id, status: r.body.status, job: r.status === 202 ? r.location : null };
}

/** Smaže naplánovaný post (vyšlý smazat nejde). Id z v1 platí i ve v2. */
export async function deletePost(key, id) {
  await zfetch(key, `/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
