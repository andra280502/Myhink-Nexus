import assert from 'node:assert/strict';

process.env.MYHINK_NO_LISTEN = '1';
const realFetch = globalThis.fetch;
let upstreamMode = 'ok';
let upstreamCalls = 0;
globalThis.fetch = async (url) => {
  const parsed = new URL(String(url));
  if (parsed.hostname === 'api.jikan.moe') {
    upstreamCalls += 1;
    if (upstreamMode === 'failure') throw new TypeError('simulated ECONNREFUSED');
    if (upstreamMode === 'rate-limit') return { ok: false, status: 429, json: async () => ({ error: 'rate limited' }) };
    return { ok: true, status: 200, json: async () => ({ data: [{ mal_id: 71, title: 'Cached from Jikan' }] }) };
  }
  return realFetch(url);
};
const { app } = await import('../server.js');
const server = app.listen(0);
try {
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  let response = await fetch(`${base}/api/anime/popular?limit=3`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data[0].mal_id, 71);

  upstreamMode = 'rate-limit';
  response = await fetch(`${base}/api/manga/popular?type=manga`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-myhink-source'), 'local-fallback');
  const fallback = await response.json();
  assert.equal(fallback.source, 'local-fallback');
  assert.equal(fallback.degraded, true);
  assert.ok(fallback.data[0].mal_id.startsWith('local-fallback-manga'));
  const requestCountAfterFailure = upstreamCalls;

  for (const category of ['anime', 'novel']) {
    const popularPath = category === 'anime' ? '/api/anime/popular' : '/api/novel/popular?type=novel';
    response = await fetch(`${base}${popularPath}`);
    assert.equal(response.status, 200);
    const catalog = await response.json();
    assert.equal(catalog.source, 'local-fallback');
    const fallbackId = catalog.data[0].mal_id;
    response = await fetch(`${base}/api/jikan/detail/${category}/${encodeURIComponent(fallbackId)}`);
    assert.equal(response.status, 200, `${category} fallback detail should be served locally`);
    assert.equal(response.headers.get('x-myhink-source'), 'local-fallback');
    const detail = await response.json();
    assert.equal(detail.data.mal_id, fallbackId);
    assert.equal(detail.data.isLocalFallback, true);
    assert.equal(detail.data.source, 'local-fallback');
  }
  assert.equal(upstreamCalls, requestCountAfterFailure, 'cooldown should suppress upstream retry');
  console.log(JSON.stringify({ warmCache: 'ok', fallbackSource: fallback.source, degraded: fallback.degraded, fallbackDetails: ['anime', 'novel'], cooldownSuppressedRetry: true, upstreamCalls }));
} finally {
  await new Promise((resolve) => server.close(resolve));
  globalThis.fetch = realFetch;
  process.exit(0);
}
