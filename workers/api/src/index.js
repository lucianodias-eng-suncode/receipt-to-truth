// Idempotent receipt normalization API. Stateless unless IDEMPOTENCY_KV is bound.
const MAX_BODY = 4096;
const TTL = 86400;
const memory = new Map();

const origins = (env) => String(env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);

function cors(request, env) {
  const origin = request.headers.get('origin');
  return origin && origins(env).includes(origin)
    ? { 'access-control-allow-origin': origin, 'access-control-expose-headers': 'x-idempotent-replay, retry-after', vary: 'Origin' }
    : { vary: 'Origin' };
}

const json = (status, data, headers) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers },
});

export function normalize(input) {
  const merchant = typeof input?.merchant === 'string' ? input.merchant.replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim() : '';
  const currency = typeof input?.currency === 'string' ? input.currency.trim().toUpperCase() : '';
  const total = input?.total;
  const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;
  const when = typeof input?.capturedAt === 'string' && iso.test(input.capturedAt) ? Date.parse(input.capturedAt) : NaN;
  if (!merchant || merchant.length > 120 || !/^[A-Z]{3}$/.test(currency) || typeof total !== 'number' || !Number.isFinite(total) || total < 0 || total > 1e9 || Number.isNaN(when)) return null;
  return { merchant, currency, totalMinor: Math.round(total * 100), capturedAt: new Date(when).toISOString() };
}

async function digest(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function readLimited(request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY || !request.body) return request.body ? null : '';
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BODY) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  return new Blob(chunks).text();
}

export default {
  async fetch(request, env = {}) {
    const headers = cors(request, env);
    const { pathname } = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...headers, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type, idempotency-key', 'access-control-max-age': '600' } });
    }
    if (request.method === 'GET' && pathname === '/health') return json(200, { status: 'ok' }, headers);
    if (request.method !== 'POST' || pathname !== '/v1/receipts/normalize') return json(404, { error: 'not_found' }, headers);

    const key = request.headers.get('idempotency-key') ?? '';
    if (!/^[\x21-\x7e]{8,128}$/.test(key)) return json(400, { error: 'idempotency_key_required' }, headers);
    const body = await readLimited(request);
    if (body === null) return json(413, { error: 'payload_too_large' }, headers);
    let receipt = null;
    try { receipt = normalize(JSON.parse(body)); } catch { /* invalid JSON */ }
    if (!receipt) return json(422, { error: 'invalid_receipt' }, headers);

    // Keys are stored hashed. KV is eventually consistent: a simultaneous duplicate can be processed twice,
    // which is harmless here because normalization has no side effects.
    const id = await digest(key);
    const fingerprint = await digest(JSON.stringify(receipt));
    const store = env.IDEMPOTENCY_KV;
    const saved = store ? await store.get(id, 'json') : memory.get(id);
    if (saved) {
      if (saved.fingerprint !== fingerprint) return json(409, { error: 'key_reused_with_different_payload' }, headers);
      return json(200, { id: saved.id, receipt }, { ...headers, 'x-idempotent-replay': 'true' });
    }
    const record = { id: id.slice(0, 24), fingerprint };
    if (store) await store.put(id, JSON.stringify(record), { expirationTtl: TTL });
    else {
      if (memory.size >= 1000) memory.delete(memory.keys().next().value);
      memory.set(id, record);
    }
    return json(200, { id: record.id, receipt }, headers);
  },
};
