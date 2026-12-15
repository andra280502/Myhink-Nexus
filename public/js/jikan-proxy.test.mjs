import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchCatalog, fetchMediaDetail } from './api.js';

const originalFetch = globalThis.fetch;
let requested = [];
function response(payload, status = 200) { return { ok: status >= 200 && status < 300, status, json: async () => payload, clone() { return this; } }; }

test('Jikan categories/details use server proxy; cache makes repeated category selection immediate', async () => {
  requested = [];
  globalThis.fetch = async (url) => {
    requested.push(String(url));
    if (String(url).includes('/api/jikan/catalog')) return response({ data: [{ mal_id: 11, title: 'Proxy manga' }] });
    if (String(url).includes('/api/jikan/detail/ln/')) return response({ data: { mal_id: 22, title: 'Proxy light novel' } });
    return response({ error: 'unexpected URL' }, 404);
  };
  try {
    const first = await fetchCatalog('manga');
    const second = await fetchCatalog('manga');
    const detail = await fetchMediaDetail('ln', '22');
    assert.equal(first[0].uid, 'manga:11');
    assert.equal(second[0].uid, 'manga:11');
    assert.equal(detail.uid, 'ln:22');
    assert.equal(requested.length, 2, 'second list fetch should hit in-memory/session cache');
    assert.ok(requested.every((url) => url.startsWith('/api/jikan/')));
    assert.ok(requested.every((url) => !url.includes('api.jikan.moe')));
  } finally { globalThis.fetch = originalFetch; }
});
