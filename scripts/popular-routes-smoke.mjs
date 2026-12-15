import assert from 'node:assert/strict';

process.env.MYHINK_NO_LISTEN = '1';
const realFetch = globalThis.fetch;
const calls = [];
let failUpstream = false;
globalThis.fetch = async (url) => {
  const parsed = new URL(String(url));
  if (parsed.hostname === 'api.jikan.moe') {
    calls.push(parsed);
    if (failUpstream) {
      const error = new Error('simulated upstream timeout');
      error.name = 'AbortError';
      throw error;
    }
    return { ok: true, status: 200, json: async () => ({ data: [{ mal_id: 1, title: `${parsed.pathname}${parsed.search}` }] }) };
  }
  return realFetch(url);
};
const { app } = await import('../server.js');
const server = app.listen(0);
try {
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const checks = [
    ['/api/anime/popular?limit=7', '/v4/top/anime', '', '7'],
    ['/api/manga/popular?type=manga&limit=9', '/v4/top/manga', 'manga', '9'],
    ['/api/novel/popular?type=novel&limit=5', '/v4/top/manga', 'novel', '5'],
    ['/api/lightnovel/popular?type=lightnovel&limit=4', '/v4/top/manga', 'lightnovel', '4']
  ];
  for (const [route, pathname, type, limit] of checks) {
    const response = await fetch(base + route);
    const body = await response.json();
    assert.equal(response.status, 200, `${route} -> ${JSON.stringify(body)}`);
    assert.equal(body.data[0].mal_id, 1);
    const upstream = calls.at(-1);
    assert.equal(upstream.pathname, pathname);
    if (type) assert.equal(upstream.searchParams.get('type'), type);
    assert.equal(upstream.searchParams.get('limit'), limit);
  }
  const invalidType = await fetch(`${base}/api/manga/popular?type=anime`);
  assert.equal(invalidType.status, 400);
  failUpstream = true;
  const fallbackResponse = await fetch(`${base}/api/novel/popular?type=novel&limit=5`);
  const fallbackBody = await fallbackResponse.json();
  assert.equal(fallbackResponse.status, 200);
  assert.equal(fallbackResponse.headers.get('x-myhink-source'), 'local-fallback');
  assert.equal(fallbackBody.source, 'local-fallback');
  assert.ok(fallbackBody.data[0].mal_id.startsWith('local-fallback-'));
  const callsAfterFailure = calls.length;
  const cooldownResponse = await fetch(`${base}/api/lightnovel/popular?type=lightnovel&limit=4`);
  const cooldownBody = await cooldownResponse.json();
  assert.equal(cooldownResponse.status, 200);
  assert.equal(cooldownBody.source, 'local-fallback');
  assert.equal(calls.length, callsAfterFailure, 'cooldown must suppress another upstream request');
  console.log(JSON.stringify({ popularRoutes: checks.map((item) => item[0]), forwardedQueryParams: true, invalidTypeStatus: invalidType.status, fallbackSource: fallbackBody.source, cooldownSuppressesUpstream: calls.length === callsAfterFailure }));
} finally {
  await new Promise((resolve) => server.close(resolve));
  globalThis.fetch = realFetch;
  process.exit(0);
}
