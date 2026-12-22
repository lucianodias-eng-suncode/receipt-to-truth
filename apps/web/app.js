import { API } from './config.js';
import { TEXT, footerYear, parseAmount, pick } from './i18n.js';
import { createStore, flush } from './queue.js';

const lang = pick(navigator.languages);
const text = TEXT[lang];
document.documentElement.lang = lang;
for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = text[node.dataset.i18n];
const year = document.getElementById('year');
year.textContent = String(footerYear(year.textContent));

let storage = null;
try { storage = window.localStorage; } catch { /* blocked */ }
const store = createStore(storage);
const status = document.getElementById('status');

function render() {
  const list = document.getElementById('list');
  list.replaceChildren();
  for (const item of store.load()) {
    const row = document.createElement('li');
    const { merchant, total, currency } = item.receipt;
    row.textContent = `${merchant} · ${currency} ${total} · ${text[item.state] ?? text.pending}`;
    list.append(row);
  }
}

let running = false;
async function sync() {
  if (running) return;
  running = true;
  try { await flush(store, API); } finally { running = false; render(); }
}

document.getElementById('form').addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(event.target);
  const receipt = { merchant: String(data.get('merchant')).trim(), currency: String(data.get('currency')).trim().toUpperCase(), total: parseAmount(data.get('total')), capturedAt: new Date().toISOString() };
  if (!receipt.merchant || receipt.total === null || !/^[A-Z]{3}$/.test(receipt.currency)) { status.textContent = text.invalid; return; }
  const saved = store.save([...store.load(), { key: crypto.randomUUID(), receipt, state: 'pending' }]);
  status.textContent = saved ? '' : text.memory;
  event.target.reset();
  render();
  sync();
});
document.getElementById('retry-queue-btn').addEventListener('click', () => {
  store.save(store.load().map((x) => ({ ...x, nextAt: 0 })));
  sync();
});
document.getElementById('export').addEventListener('click', () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(store.load(), null, 2)], { type: 'application/json' }));
  link.download = 'receipts-backup.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
addEventListener('online', sync);
setInterval(sync, 15000);
render();
sync();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
