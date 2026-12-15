import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeAuth, register, login, logout, getCurrentUser, isLoggedIn, saveRating, getRating, deleteRating, toggleLike, toggleSaved, isLiked, isSaved, addSearchHistory, getSearchHistory, clearSearchHistory } from './auth-rating.js';

const originalFetch = globalThis.fetch;
let authenticated = null;
let state = { ratings: [], likes: [], saved: [], history: [] };
const makeResponse = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test('auth and user data adapters issue exact MySQL-backed endpoints, no browser storage dependency', async () => {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const route = String(url).replace(/^\/api/, '');
    calls.push({ route, method: options.method || 'GET', body: options.body });
    if (route === '/auth/session') return makeResponse({ user: authenticated });
    if (route === '/auth/register' && options.method === 'POST') { authenticated = { id: 5, username: 'test-user', email: 'test@example.test', role: 'user' }; return makeResponse({ user: authenticated }, 201); }
    if (route === '/auth/login' && options.method === 'POST') { authenticated = { id: 5, username: 'test-user', email: 'test@example.test', role: 'user' }; return makeResponse({ user: authenticated }); }
    if (route === '/auth/logout' && options.method === 'POST') { authenticated = null; return makeResponse({ ok: true }); }
    if (route === '/user/dashboard') return makeResponse({ user: authenticated, ...state });
    if (route.startsWith('/user/ratings/') && options.method === 'PUT') { const { score, note } = JSON.parse(options.body); const uid = decodeURIComponent(route.split('/').at(-1)); const record = { uid, score, note, updatedAt: '2026-01-01T00:00:00.000Z' }; state.ratings = [record]; return makeResponse({ rating: record }); }
    if (route.startsWith('/user/ratings/') && options.method === 'DELETE') { state.ratings = []; return makeResponse({ ok: true }); }
    if (route.startsWith('/user/collections/') && ['PUT', 'DELETE'].includes(options.method)) { const parts = route.split('/'); const type = parts.at(-2); const uid = decodeURIComponent(parts.at(-1)); const listKey = type === 'like' ? 'likes' : 'saved'; state[listKey] = options.method === 'PUT' ? [{ uid }] : []; return makeResponse({ ok: true }); }
    if (route === '/user/history' && options.method === 'POST') { state.history.unshift({ id: 1, query: JSON.parse(options.body).query }); return makeResponse({ ok: true }, 201); }
    if (route === '/user/history' && options.method === 'DELETE') { state.history = []; return makeResponse({ ok: true }); }
    return makeResponse({ error: `unexpected ${route}` }, 404);
  };
  try {
    authenticated = null; state = { ratings: [], likes: [], saved: [], history: [] };
    const user = await register({ username: 'test-user', email: 'test@example.test', password: 'SI_SECRET_PASSWORD_R0VQY5KJ' });
    assert.equal(user.role, 'user'); assert.equal(getCurrentUser().id, 5); assert.equal(isLoggedIn(), true);
    await saveRating('anime:1', 8.5, 'note'); assert.equal(getRating('anime:1').score, 8.5);
    await toggleLike('anime:1'); assert.equal(isLiked('anime:1'), true);
    await toggleSaved('game:2'); assert.equal(isSaved('game:2'), true);
    await addSearchHistory('query'); assert.deepEqual(getSearchHistory(), ['query']);
    await clearSearchHistory(); assert.deepEqual(getSearchHistory(), []);
    await deleteRating('anime:1'); assert.equal(getRating('anime:1'), null);
    await logout(); assert.equal(isLoggedIn(), false);
    await login('test-user', 'password123'); assert.equal(isLoggedIn(), true);
    authenticated = null; await initializeAuth(); assert.equal(getCurrentUser(), null);
    assert.ok(calls.some((call) => call.route === '/user/ratings/anime%3A1' && call.method === 'PUT'));
    assert.ok(calls.every((call) => call.route !== '/users' && call.route !== '/user_data'));
  } finally { globalThis.fetch = originalFetch; }
});
