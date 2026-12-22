// Offline queue: entries stay until the API confirms them. Storage falls back to memory.
export function createStore(storage, name = 'receipts-v1') {
  let memory = [];
  let stale = false; // true after a failed write: storage is older than memory
  return {
    load() {
      if (stale) return memory;
      try {
        const data = JSON.parse(storage.getItem(name) ?? '[]');
        if (Array.isArray(data)) memory = data.filter((x) => x && typeof x.key === 'string' && x.receipt);
      } catch { /* blocked or tampered storage: keep what is in memory */ }
      return memory;
    },
    save(items) {
      memory = items;
      try { storage.setItem(name, JSON.stringify(items)); stale = false; return true; } catch { stale = true; return false; }
    },
  };
}

export const delayFor = (attempt, retryAfter, random = Math.random) => {
  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 3600000);
  return Math.min(1000 * 2 ** attempt, 60000) * (0.5 + random() / 2);
};

export async function flush(store, api, { fetchImpl = fetch, now = Date.now } = {}) {
  for (const item of [...store.load()]) {
    if (item.state === 'synced' || item.state === 'rejected' || (item.nextAt ?? 0) > now()) continue;
    let response = null;
    try {
      response = await fetchImpl(`${api}/v1/receipts/normalize`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': item.key }, body: JSON.stringify(item.receipt), signal: AbortSignal.timeout(15000),
      });
    } catch { /* offline */ }
    const items = store.load();
    const current = items.find((x) => x.key === item.key);
    if (!current) continue;
    if (response?.ok) current.state = 'synced';
    else if (response && [400, 409, 413, 422].includes(response.status)) current.state = 'rejected';
    else {
      current.attempts = (current.attempts ?? 0) + 1;
      current.nextAt = now() + delayFor(current.attempts, response?.headers.get('retry-after'));
    }
    store.save(items);
  }
  return store.load();
}
