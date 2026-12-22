import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { TEXT, footerYear, parseAmount, pick } from '../apps/web/i18n.js';
import { createStore, delayFor, flush } from '../apps/web/queue.js';
import { api, web } from '../scripts/serve.mjs';
import worker from '../workers/api/src/index.js';

const env = { ALLOWED_ORIGINS: 'https://app.example' };
const good = { merchant: '  Demo   Market ', currency: 'brl', total: 10.1, capturedAt: '2026-12-22T10:00:00Z' };
const post = (body, key = 'key-12345678', headers = {}) => worker.fetch(new Request('https://api.example/v1/receipts/normalize', {
  method: 'POST', headers: { ...(key ? { 'idempotency-key': key } : {}), ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body),
}), env);

test('health, CORS and preflight', async () => {
  const health = await worker.fetch(new Request('https://api.example/health', { headers: { origin: 'https://app.example' } }), env);
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('access-control-allow-origin'), 'https://app.example');
  const other = await worker.fetch(new Request('https://api.example/health', { headers: { origin: 'https://evil.example' } }), env);
  assert.equal(other.headers.get('access-control-allow-origin'), null);
  assert.equal((await worker.fetch(new Request('https://api.example/x', { method: 'OPTIONS' }), env)).status, 204);
});

test('normalization and idempotency', async () => {
  const first = await post(good, 'key-idem-0001');
  assert.equal(first.status, 200);
  assert.deepEqual((await first.json()).receipt, { merchant: 'Demo Market', currency: 'BRL', totalMinor: 1010, capturedAt: '2026-12-22T10:00:00.000Z' });
  assert.equal((await post(good, 'key-idem-0001')).headers.get('x-idempotent-replay'), 'true');
  assert.equal((await post({ ...good, total: 99 }, 'key-idem-0001')).status, 409);
});

test('hostile requests are refused', async () => {
  assert.equal((await post(good, '')).status, 400);
  assert.equal((await post(good, 'short')).status, 400);
  assert.equal((await post('x'.repeat(10000))).status, 413);
  for (const body of ['{', 'null', '[]', { ...good, total: -1 }, { ...good, total: '10' }, { ...good, currency: 'REAL' }, { ...good, merchant: 'a'.repeat(121) }, { ...good, capturedAt: 'never' }, { ...good, capturedAt: '1' }]) {
    assert.equal((await post(body)).status, 422);
  }
});

test('the queue keeps entries until the API confirms them', async () => {
  const saved = new Map();
  const store = createStore({ getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) });
  store.save([{ key: 'key-queue-001', receipt: good, state: 'pending' }]);
  let now = 1000;
  const offline = async () => { throw new Error('offline'); };
  assert.equal((await flush(store, '', { fetchImpl: offline, now: () => now }))[0].state, 'pending');
  now += 100000;
  const viaWorker = (url, init) => worker.fetch(new Request(`https://api.example${url}`, init), env);
  assert.equal((await flush(store, '', { fetchImpl: viaWorker, now: () => now }))[0].state, 'synced');
  assert.equal(delayFor(1, '5'), 5000);
  assert.ok(delayFor(30, null, () => 1) <= 60000);
});

test('blocked or tampered storage does not break the queue', () => {
  const blocked = createStore(null);
  assert.equal(blocked.save([{ key: 'k', receipt: good }]), false);
  assert.equal(blocked.load().length, 1);
  assert.equal(createStore({ getItem: () => '{"a":1}', setItem() {} }).load().length, 0);
});

test('local servers serve every cached file', async () => {
  const app = web();
  const back = api(env);
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  await new Promise((r) => back.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.address().port}/`;
  try {
    const sw = readFileSync(new URL('../apps/web/sw.js', import.meta.url), 'utf8');
    const files = ['./', 'index.html', 'styles.css', 'app.js', 'i18n.js', 'queue.js', 'config.js', 'manifest.webmanifest', 'assets/icon.svg'];
    assert.deepEqual(JSON.parse(sw.match(/const FILES = (\[.*?\]);/)[1].replaceAll("'", '"')), files, 'sw.js cache list changed');
    for (const file of files) assert.equal((await fetch(new URL(file, base))).status, 200, file);
    assert.equal((await fetch(`${base}../package.json`)).status, 404);
    assert.equal((await fetch(`http://127.0.0.1:${back.address().port}/health`)).status, 200);
  } finally {
    app.close();
    back.close();
  }
});

test('languages, amounts and year', () => {
  assert.equal(pick(['fr-BE']), 'fr');
  assert.equal(pick(['pt-BR']), 'en');
  assert.deepEqual(Object.keys(TEXT.fr), Object.keys(TEXT.en));
  assert.equal(parseAmount('12,50'), 12.5);
  assert.equal(parseAmount('1e9'), null);
  assert.equal(footerYear('2026', new Date(2027, 0, 1)), 2027);
});

test('a full storage does not drop the newest receipt', () => {
  const store = createStore({ getItem: () => '[]', setItem() { throw new Error('quota'); } });
  store.save([{ key: 'k', receipt: good }]);
  assert.equal(store.load().length, 1);
});
