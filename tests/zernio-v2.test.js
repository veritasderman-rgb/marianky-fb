// Testy klienta Zernio API v2 bez sítě: fetch je podvržený a zaznamenává volání.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as Z from '../scripts/lib/zernio.js';

let calls, replies;
const res = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300, status,
  json: async () => body,
  headers: { get: h => headers[h.toLowerCase()] ?? null },
});
beforeEach(() => {
  calls = []; replies = [];
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', headers: opts.headers || {}, body: opts.body });
    const r = replies.shift();
    if (!r) throw new Error(`nečekané volání ${url}`);
    return r;
  };
});

test('API v2: adresa a Bearer klíč', async () => {
  replies.push(res(200, { data: [{ id: 'acc1', platform: 'facebook', status: 'connected' }], pagination: { nextCursor: null, hasMore: false } }));
  const id = await Z.facebookAccountId('KEY');
  assert.equal(id, 'acc1');
  assert.equal(calls[0].url, 'https://api.zernio.com/v2/accounts?platform=facebook&limit=100');
  assert.equal(calls[0].headers.Authorization, 'Bearer KEY');
});

test('odpojená stránka se nepoužije', async () => {
  replies.push(res(200, { data: [{ id: 'acc1', platform: 'facebook', status: 'disconnected' }], pagination: { nextCursor: null, hasMore: false } }));
  await assert.rejects(Z.facebookAccountId('KEY'), /není připojený/);
});

test('ZERNIO_ACCOUNT_ID přeskočí dotaz na účty', async () => {
  assert.equal(await Z.facebookAccountId('KEY', 'preset'), 'preset');
  assert.equal(calls.length, 0);
});

test('upload ve třech krocích s Idempotency-Key', async () => {
  const f = join(mkdtempSync(join(tmpdir(), 'zv2-')), 'a.mp4');
  writeFileSync(f, 'video');
  replies.push(res(201, { id: 'up1', uploadUrl: 'https://storage.example/put', url: 'https://cdn.example/a.mp4', expiresIn: 3600 }));
  replies.push(res(200, {}));
  replies.push(res(200, { id: 'up1', url: 'https://cdn.example/a-final.mp4', status: 'completed' }));
  const url = await Z.upload('KEY', f, 'video/mp4');
  assert.equal(url, 'https://cdn.example/a-final.mp4');
  assert.equal(calls[0].url, 'https://api.zernio.com/v2/media/uploads');
  assert.deepEqual(JSON.parse(calls[0].body), { filename: 'a.mp4', contentType: 'video/mp4', size: 5 });
  assert.ok(calls[0].headers['Idempotency-Key']);
  assert.equal(calls[1].method, 'PUT');
  assert.equal(calls[1].url, 'https://storage.example/put');
  assert.equal(calls[2].url, 'https://api.zernio.com/v2/media/uploads/up1/complete');
});

test('tělo reelu: platformOptions místo platformSpecificData, čas s Z', () => {
  const body = Z.postBody({
    content: 'Text', accountId: 'acc1', when: Date.parse('2026-12-10T18:00:00+01:00') / 1000,
    media: { type: 'video', url: 'https://cdn.example/a.mp4' }, reel: { isAiGenerated: true, title: 'Titulek' },
  });
  assert.deepEqual(body, {
    content: 'Text',
    platforms: [{ platform: 'facebook', accountId: 'acc1', platformOptions: { contentType: 'reel', isAiGenerated: true, title: 'Titulek' } }],
    mediaItems: [{ type: 'video', url: 'https://cdn.example/a.mp4' }],
    scheduledFor: '2026-12-10T17:00:00.000Z',
    timezone: 'Europe/Prague',
  });
  assert.ok(!('publishNow' in body));
});

test('textový post bez času se zveřejní hned', () => {
  assert.deepEqual(Z.postBody({ content: 'T', accountId: 'a', when: null, media: null, reel: null }),
    { content: 'T', platforms: [{ platform: 'facebook', accountId: 'a' }], publishNow: true });
});

test('Idempotency-Key postu je stabilní a nová verze má jiný', () => {
  const b = { content: 'x' };
  assert.equal(Z.postKey('p.json', b), Z.postKey('p.json', b));
  assert.notEqual(Z.postKey('p.json', b), Z.postKey('p.json', b, 'staryId'));
  assert.notEqual(Z.postKey('p.json', b), Z.postKey('p.json', { content: 'y' }));
  assert.ok(Z.postKey('p.json', b).length <= 255);
});

test('createPost vrací id z 201 i z 202 (job v Location)', async () => {
  replies.push(res(201, { id: 'post1', status: 'scheduled' }));
  assert.deepEqual(await Z.createPost('KEY', { content: 'x' }, 'k1'), { id: 'post1', status: 'scheduled', job: null });
  assert.equal(calls[0].headers['Idempotency-Key'], 'k1');
  replies.push(res(202, { id: 'post2', status: 'publishing' }, { location: '/v2/jobs/j1' }));
  assert.deepEqual(await Z.createPost('KEY', { content: 'x' }, 'k2'), { id: 'post2', status: 'publishing', job: '/v2/jobs/j1' });
});

test('chyba v2 se vypíše s kódem a requestId, neopakovatelná se nezkouší znovu', async () => {
  replies.push(res(400, { error: { code: 'unknown_field', type: 'invalid_request_error', message: 'Unknown field "x".', param: 'x', requestId: 'r1', retryable: false } }));
  await assert.rejects(Z.createPost('KEY', { x: 1 }, 'k'), /Unknown field "x"\. \(unknown_field, pole x, requestId r1\)/);
  assert.equal(calls.length, 1);
});

test('opakovatelná chyba se zkusí znovu se stejným klíčem', async () => {
  replies.push(res(503, { error: { code: 'unavailable', message: 'busy', retryable: true } }, { 'retry-after': '0' }));
  replies.push(res(201, { id: 'post3', status: 'scheduled' }));
  const r = await Z.createPost('KEY', { content: 'x' }, 'k3');
  assert.equal(r.id, 'post3');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].headers['Idempotency-Key'], 'k3');
});

test('mazání jde na DELETE /posts/{id}', async () => {
  replies.push(res(200, { id: 'old1', deleted: true }));
  await Z.deletePost('KEY', 'old1');
  assert.equal(calls[0].method, 'DELETE');
  assert.equal(calls[0].url, 'https://api.zernio.com/v2/posts/old1');
});
