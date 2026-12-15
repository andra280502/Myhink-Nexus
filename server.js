import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import session from 'express-session';
import MySQLStoreFactory from 'express-mysql-session';
import { pool, checkDatabase } from './src/database.js';
import { createJikanFallback, getJikanFallbackDetail } from './src/jikan-local-fallback.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const CHEAPSHARK_BASE = 'https://www.cheapshark.com/api/1.0';
const CACHE_TTL_MS = 60 * 1000;
const REQUEST_TIMEOUT_MS = 10000;
const JIKAN_TIMEOUT_MS = 8000;
const JIKAN_CACHE_TTL_MS = 5 * 60 * 1000;
const JIKAN_STALE_TTL_MS = 6 * 60 * 60 * 1000;
const JIKAN_MIN_INTERVAL_MS = 400;
const JIKAN_COOLDOWN_MS = 45000;
const BCRYPT_ROUNDS = Math.min(14, Math.max(10, Number(process.env.BCRYPT_ROUNDS) || 12));
const cache = new Map();
const jikanCache = new Map();
const jikanInflight = new Map();
let jikanCooldownUntil = 0;
let jikanLastFailure = null;
let jikanQueue = Promise.resolve();
let jikanNextAllowedAt = 0;
const MySQLStore = MySQLStoreFactory(session);

if (process.env.NODE_ENV === 'production' && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) {
  throw new Error('SESSION_SECRET must contain at least 32 characters in production.');
}
const sessionStore = new MySQLStore({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  clearExpired: true,
  checkExpirationInterval: 15 * 60 * 1000,
  expiration: 7 * 24 * 60 * 60 * 1000,
  createDatabaseTable: true,
  schema: { tableName: 'web_sessions' }
});

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use(session({
  name: 'myhink.sid',
  secret: process.env.SESSION_SECRET || 'local-development-secret-change-this-value-32chars',
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

function cacheKey(url) { return url.toString(); }

function scheduleJikanRequest() {
  const scheduled = jikanQueue.then(async () => {
    const delay = Math.max(0, jikanNextAllowedAt - Date.now());
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    jikanNextAllowedAt = Date.now() + JIKAN_MIN_INTERVAL_MS;
  });
  jikanQueue = scheduled.catch(() => {});
  return scheduled;
}

function isJikanTransientFailure(error) {
  const status = Number(error?.status);
  const codes = [error?.cause?.code, error?.code].filter(Boolean);
  const transientCode = codes.some((code) => ['ETIMEDOUT', 'ECONNREFUSED', 'ECONNRESET', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT'].includes(code));
  return error?.name === 'AbortError' || error instanceof TypeError || transientCode || status === 429 || status === 502 || status >= 500;
}

function useLocalJikanFallback(category, query, error, detail = false) {
  const local = createJikanFallback(category, query);
  let reason = 'Jikan connection failure';
  if (error?.status) reason = `Jikan HTTP ${error.status}`;
  else if (error?.name === 'AbortError') reason = 'Jikan timeout';
  return {
    data: detail ? (local.data[0] || null) : local.data,
    pagination: local.pagination,
    cached: true,
    stale: true,
    fallback: true,
    degraded: true,
    source: local.source,
    reason
  };
}

async function jikanJson(url, { category, query = '', detail = false } = {}) {
  const key = cacheKey(url);
  const now = Date.now();
  const cached = jikanCache.get(key);
  if (cached && cached.expiresAt > now) return { data: cached.data, cached: true, stale: false, source: 'jikan-cache' };

  const fallback = (error) => {
    if (cached && cached.staleUntil > Date.now()) return { data: cached.data, cached: true, stale: true, source: 'stale-cache' };
    if (category) return useLocalJikanFallback(category, query, error, detail);
    throw error;
  };
  if (jikanCooldownUntil > now) {
    const cooldownError = jikanLastFailure || new Error('Jikan circuit breaker cooldown is active.');
    return fallback(cooldownError);
  }
  if (jikanInflight.has(key)) return jikanInflight.get(key);

  const pending = (async () => {
    await scheduleJikanRequest();
    if (jikanCooldownUntil > Date.now()) return fallback(jikanLastFailure || new Error('Jikan cooldown is active.'));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), JIKAN_TIMEOUT_MS);
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'MyhinkNexus/1.0' }, signal: controller.signal });
      if (!response.ok) {
        const error = new Error(`Jikan returned HTTP ${response.status}`);
        error.status = response.status;
        throw error;
      }
      const data = await response.json();
      const savedAt = Date.now();
      jikanCache.set(key, { data, expiresAt: savedAt + JIKAN_CACHE_TTL_MS, staleUntil: savedAt + JIKAN_CACHE_TTL_MS + JIKAN_STALE_TTL_MS });
      if (jikanCache.size > 250) {
        const oldestKey = jikanCache.keys().next().value;
        if (oldestKey !== undefined) jikanCache.delete(oldestKey);
      }
      jikanCooldownUntil = 0;
      jikanLastFailure = null;
      return { data, cached: false, stale: false, source: 'jikan' };
    } catch (error) {
      if (isJikanTransientFailure(error)) {
        jikanCooldownUntil = Date.now() + JIKAN_COOLDOWN_MS;
        jikanLastFailure = error;
      }
      return fallback(error);
    } finally { clearTimeout(timeout); }
  })();
  jikanInflight.set(key, pending);
  try { return await pending; }
  finally { jikanInflight.delete(key); }
}

async function cheapSharkJson(url) {
  const key = cacheKey(url);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  if (cached) cache.delete(key);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'MyhinkNexus/1.0' }, signal: controller.signal });
    if (!response.ok) {
      const error = new Error(`CheapShark returned HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    const data = await response.json();
    cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
    return data;
  } finally { clearTimeout(timeout); }
}

function apiError(res, error, source = 'CheapShark') {
  const status = Number.isInteger(error?.status) ? error.status : 502;
  const message = error?.name === 'AbortError'
    ? `${source} timed out after ${Math.round(REQUEST_TIMEOUT_MS / 1000)} seconds. Try again.`
    : `${source} data is temporarily unavailable${error?.status ? ` (HTTP ${error.status})` : ''}.`;
  return res.status(status).json({ error: message, source });
}
function publicUser(user) {
  if (!user) return null;
  return { id: Number(user.id), username: user.username, email: user.email, role: user.role, createdAt: user.created_at };
}
const requireAuth = asyncRoute(async (req, res, next) => {
  const sessionUser = req.session.user;
  if (!sessionUser?.id) return res.status(401).json({ error: 'Authentication required.' });
  const [rows] = await pool.execute('SELECT id, username, email, role, created_at FROM users WHERE id = ? LIMIT 1', [sessionUser.id]);
  if (!rows[0]) {
    req.session.destroy(() => {});
    return res.status(401).json({ error: 'Session user no longer exists.' });
  }
  req.session.user = publicUser(rows[0]);
  return next();
});
function requireAdmin(req, res, next) {
  if (req.session.user?.role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
  return next();
}
function validateMediaUid(uid) {
  const value = String(uid ?? '').trim();
  return value.length <= 190 && /^(anime|film|game|buku|novel|manga|ln):[^:\s][^\s]*$/.test(value) ? value : '';
}
function validScore(score) {
  const value = Number(score);
  return Number.isFinite(value) && value >= 1 && value <= 10 && Number.isInteger(value * 2);
}
function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

async function sendJikanResponse(res, url, context, fallbackOptions = {}) {
  try {
    const result = await jikanJson(url, fallbackOptions);
    let cacheStatus = 'miss';
    if (result.source === 'local-fallback') cacheStatus = 'local-fallback';
    else if (result.cached) cacheStatus = result.stale ? 'stale' : 'hit';
    res.set('X-Myhink-Cache', cacheStatus);
    res.set('X-Myhink-Source', result.source || 'jikan');
    if (result.reason) res.set('X-Myhink-Fallback-Reason', result.reason);
    res.set('Cache-Control', `public, max-age=${Math.floor(JIKAN_CACHE_TTL_MS / 1000)}, stale-while-revalidate=${Math.floor(JIKAN_STALE_TTL_MS / 1000)}`);
    if (result.stale && result.source !== 'local-fallback') res.set('Warning', '110 - "Response is stale; Jikan is temporarily unavailable"');
    if (result.source === 'local-fallback') {
      res.set('Warning', '112 - "Disconnected operation; local fallback data"');
      return res.json({ data: result.data, pagination: result.pagination, source: result.source, degraded: true, reason: result.reason });
    }
    return res.json(result.data);
  } catch (error) {
    console.error(`[Jikan proxy] ${context}:`, error?.message || error);
    return res.status(502).json({ error: `${context} is temporarily unavailable. Please retry shortly.`, source: 'jikan-unavailable', retryable: true });
  }
}

const JIKAN_CATEGORIES = new Set(['anime', 'novel', 'manga', 'ln']);
const JIKAN_MANGA_TYPE = { novel: 'novel', manga: 'manga', ln: 'lightnovel' };
const JIKAN_TYPE_CATEGORY = { novel: 'novel', manga: 'manga', lightnovel: 'ln' };
function clampJikanLimit(rawLimit) {
  const parsed = Number.parseInt(rawLimit, 10);
  return Number.isFinite(parsed) ? Math.max(1, Math.min(25, parsed)) : 16;
}
function buildJikanCatalogUrl(category, query, limit, requestedType = '') {
  const isAnime = category === 'anime';
  const url = new URL(isAnime ? 'https://api.jikan.moe/v4/anime' : 'https://api.jikan.moe/v4/manga');
  if (!isAnime) {
    const fixedType = JIKAN_MANGA_TYPE[category];
    const type = requestedType && Object.hasOwn(JIKAN_TYPE_CATEGORY, requestedType) ? requestedType : fixedType;
    url.searchParams.set('type', type);
  }
  if (query) url.searchParams.set('q', query);
  else url.pathname = isAnime ? '/v4/top/anime' : '/v4/top/manga';
  url.searchParams.set('limit', String(limit));
  return url;
}
async function handleJikanCatalog(req, res, forcedCategory = '') {
  const requestedCategory = String(forcedCategory || req.query.category || '').toLowerCase();
  const requestedType = String(req.query.type || '').toLowerCase();
  const typeCategory = JIKAN_TYPE_CATEGORY[requestedType];
  const category = forcedCategory || typeCategory || requestedCategory;
  if (!JIKAN_CATEGORIES.has(category)) return res.status(400).json({ error: 'Unsupported Jikan category.' });
  if (forcedCategory && typeCategory && typeCategory !== forcedCategory) return res.status(400).json({ error: 'Jikan type does not match route category.' });
  const query = String(req.query.q || '').trim().slice(0, 120);
  const limit = clampJikanLimit(req.query.limit);
  const validType = !requestedType || Object.hasOwn(JIKAN_TYPE_CATEGORY, requestedType);
  if (!validType) return res.status(400).json({ error: 'Unsupported Jikan type.' });
  const url = buildJikanCatalogUrl(category, query, limit, requestedType);
  return sendJikanResponse(res, url, query ? `${category} search` : `${category} popular catalog`, { category, query });
}
app.get('/api/anime/popular', (req, res) => handleJikanCatalog(req, res, 'anime'));
app.get('/api/manga/popular', (req, res) => handleJikanCatalog(req, res, 'manga'));
app.get('/api/novel/popular', (req, res) => handleJikanCatalog(req, res, 'novel'));
app.get('/api/lightnovel/popular', (req, res) => handleJikanCatalog(req, res, 'ln'));
app.get('/api/ln/popular', (req, res) => handleJikanCatalog(req, res, 'ln'));
app.get('/api/jikan/catalog', (req, res) => handleJikanCatalog(req, res));
app.get('/api/jikan/detail/:category/:id', async (req, res) => {
  const category = String(req.params.category || '').toLowerCase();
  const id = String(req.params.id || '');
  if (!JIKAN_CATEGORIES.has(category)) return res.status(400).json({ error: 'Unsupported Jikan category.' });
  if (id.startsWith('local-fallback-')) {
    const fallbackDetail = getJikanFallbackDetail(category, id);
    if (!fallbackDetail) return res.status(404).json({ error: 'Local fallback item not found.' });
    res.set('X-Myhink-Cache', 'local-fallback');
    res.set('X-Myhink-Source', 'local-fallback');
    res.set('Warning', '112 - "Disconnected operation; local fallback data"');
    return res.json({ data: fallbackDetail, source: 'local-fallback', degraded: true, pagination: { has_next_page: false } });
  }
  if (!/^\d+$/.test(id)) return res.status(400).json({ error: 'Jikan media id must be numeric.' });
  const resource = category === 'anime' ? 'anime' : 'manga';
  const url = new URL(`https://api.jikan.moe/v4/${resource}/${encodeURIComponent(id)}`);
  return sendJikanResponse(res, url, `${category} detail`, { category, query: '', detail: true });
});

app.get('/api/health', asyncRoute(async (_req, res) => {
  await checkDatabase();
  res.json({ ok: true, service: 'myhink-nexus', database: 'connected', timestamp: new Date().toISOString() });
}));

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const username = String(req.body?.username ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  if (username.length < 3 || username.length > 40) return res.status(400).json({ error: 'Username harus berisi 3–40 karakter.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return res.status(400).json({ error: 'Masukkan alamat email yang valid.' });
  if (password.length < 8 || password.length > 72) return res.status(400).json({ error: 'Password harus berisi 8–72 karakter.' });
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  try {
    const [result] = await pool.execute(
      'INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [username, email, passwordHash, 'user']
    );
    const [rows] = await pool.execute('SELECT id, username, email, role, created_at FROM users WHERE id = ?', [result.insertId]);
    const user = rows[0];
    req.session.user = publicUser(user);
    return req.session.save((error) => error ? res.status(500).json({ error: 'Session could not be created.' }) : res.status(201).json({ user: publicUser(user) }));
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Username atau email sudah digunakan.' });
    throw error;
  }
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const identifier = String(req.body?.identifier ?? '').trim();
  const password = String(req.body?.password ?? '');
  if (!identifier || !password) return res.status(400).json({ error: 'Masukkan username/email dan password.' });
  const [rows] = await pool.execute(
    'SELECT id, username, email, role, password_hash, created_at FROM users WHERE username = ? OR email = ? LIMIT 1',
    [identifier, identifier.toLowerCase()]
  );
  const user = rows[0];
  const matches = user ? await bcrypt.compare(password, user.password_hash) : false;
  if (!matches) return res.status(401).json({ error: 'Username/email atau password tidak cocok.' });
  await new Promise((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()));
  req.session.user = publicUser(user);
  return req.session.save((error) => error ? res.status(500).json({ error: 'Session could not be saved.' }) : res.json({ user: publicUser(user) }));
}));

app.get('/api/auth/session', (req, res) => res.json({ user: req.session.user || null }));
app.post('/api/auth/logout', (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('myhink.sid', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
    return res.json({ ok: true });
  });
});

app.get('/api/user/dashboard', requireAuth, asyncRoute(async (req, res) => {
  const userId = req.session.user.id;
  const [ratings] = await pool.execute('SELECT uid, score, note, updated_at AS updatedAt FROM ratings WHERE user_id = ? ORDER BY updated_at DESC', [userId]);
  const [likes] = await pool.execute('SELECT uid, created_at AS createdAt FROM user_collections WHERE user_id = ? AND collection_type = ? ORDER BY created_at DESC', [userId, 'like']);
  const [saved] = await pool.execute('SELECT uid, created_at AS createdAt FROM user_collections WHERE user_id = ? AND collection_type = ? ORDER BY created_at DESC', [userId, 'saved']);
  const [history] = await pool.execute('SELECT id, query, created_at AS createdAt FROM search_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [userId]);
  return res.json({ user: req.session.user, ratings, likes, saved, history });
}));

app.put('/api/user/ratings/:uid', requireAuth, asyncRoute(async (req, res) => {
  const uid = validateMediaUid(req.params.uid);
  const score = Number(req.body?.score);
  const note = String(req.body?.note ?? '').trim();
  if (!uid) return res.status(400).json({ error: 'Media uid is invalid.' });
  if (!validScore(score)) return res.status(400).json({ error: 'Rating harus 1.0–10.0 dengan kelipatan 0.5.' });
  if (note.length > 500) return res.status(400).json({ error: 'Catatan maksimal 500 karakter.' });
  await pool.execute(
    'INSERT INTO ratings (user_id, uid, score, note) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE score = VALUES(score), note = VALUES(note), updated_at = CURRENT_TIMESTAMP',
    [req.session.user.id, uid, score, note]
  );
  const [rows] = await pool.execute('SELECT uid, score, note, updated_at AS updatedAt FROM ratings WHERE user_id = ? AND uid = ?', [req.session.user.id, uid]);
  return res.json({ rating: rows[0] });
}));
app.delete('/api/user/ratings/:uid', requireAuth, asyncRoute(async (req, res) => {
  const uid = validateMediaUid(req.params.uid);
  if (!uid) return res.status(400).json({ error: 'Media uid is invalid.' });
  await pool.execute('DELETE FROM ratings WHERE user_id = ? AND uid = ?', [req.session.user.id, uid]);
  return res.json({ ok: true });
}));

app.put('/api/user/collections/:type/:uid', requireAuth, asyncRoute(async (req, res) => {
  const type = req.params.type;
  const uid = validateMediaUid(req.params.uid);
  if (!['like', 'saved'].includes(type) || !uid) return res.status(400).json({ error: 'Collection type or media uid is invalid.' });
  await pool.execute('INSERT IGNORE INTO user_collections (user_id, uid, collection_type) VALUES (?, ?, ?)', [req.session.user.id, uid, type]);
  return res.json({ active: true, type, uid });
}));
app.delete('/api/user/collections/:type/:uid', requireAuth, asyncRoute(async (req, res) => {
  const type = req.params.type;
  const uid = validateMediaUid(req.params.uid);
  if (!['like', 'saved'].includes(type) || !uid) return res.status(400).json({ error: 'Collection type or media uid is invalid.' });
  await pool.execute('DELETE FROM user_collections WHERE user_id = ? AND uid = ? AND collection_type = ?', [req.session.user.id, uid, type]);
  return res.json({ active: false, type, uid });
}));
app.post('/api/user/history', requireAuth, asyncRoute(async (req, res) => {
  const query = String(req.body?.query ?? '').trim().slice(0, 120);
  if (!query) return res.status(400).json({ error: 'Search query is required.' });
  await pool.execute('INSERT INTO search_history (user_id, query) VALUES (?, ?)', [req.session.user.id, query]);
  await pool.execute('DELETE FROM search_history WHERE user_id = ? AND id NOT IN (SELECT id FROM (SELECT id FROM search_history WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 20) AS recent_searches)', [req.session.user.id, req.session.user.id]);
  return res.status(201).json({ query });
}));
app.delete('/api/user/history', requireAuth, asyncRoute(async (req, res) => {
  await pool.execute('DELETE FROM search_history WHERE user_id = ?', [req.session.user.id]);
  return res.json({ ok: true });
}));

app.get('/api/admin/dashboard', requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
  const [[users]] = await pool.query('SELECT COUNT(*) AS totalUsers, SUM(role = \'admin\') AS totalAdmins FROM users');
  const [[ratings]] = await pool.query('SELECT COUNT(*) AS totalRatings, AVG(score) AS averageScore FROM ratings');
  const [[collections]] = await pool.query('SELECT SUM(collection_type = \'like\') AS totalLikes, SUM(collection_type = \'saved\') AS totalSaved FROM user_collections');
  const [[history]] = await pool.query('SELECT COUNT(*) AS totalSearches FROM search_history');
  const [recentUsers] = await pool.execute('SELECT id, username, email, role, created_at AS createdAt FROM users ORDER BY created_at DESC LIMIT 20');
  return res.json({ summary: { ...users, ...ratings, ...collections, ...history }, recentUsers });
}));
app.get('/api/admin/users', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const limit = Math.max(1, Math.min(100, Number.parseInt(req.query.limit, 10) || 50));
  const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
  const [users] = await pool.execute(
    'SELECT u.id, u.username, u.email, u.role, u.created_at AS createdAt, COUNT(DISTINCT r.uid) AS ratingCount, COUNT(DISTINCT c.uid, c.collection_type) AS collectionCount FROM users u LEFT JOIN ratings r ON r.user_id = u.id LEFT JOIN user_collections c ON c.user_id = u.id GROUP BY u.id ORDER BY u.created_at DESC LIMIT ? OFFSET ?',
    [limit, offset]
  );
  return res.json({ users });
}));
app.patch('/api/admin/users/:id/role', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const userId = Number.parseInt(req.params.id, 10);
  const role = req.body?.role;
  if (!Number.isSafeInteger(userId) || userId < 1 || !['user', 'admin'].includes(role)) return res.status(400).json({ error: 'User id or role is invalid.' });
  if (userId === req.session.user.id && role !== 'admin') return res.status(400).json({ error: 'You cannot remove your own admin role.' });
  const [result] = await pool.execute('UPDATE users SET role = ? WHERE id = ?', [role, userId]);
  if (!result.affectedRows) return res.status(404).json({ error: 'User not found.' });
  return res.json({ id: userId, role });
}));
app.delete('/api/admin/users/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const userId = Number.parseInt(req.params.id, 10);
  if (!Number.isSafeInteger(userId) || userId < 1) return res.status(400).json({ error: 'User id is invalid.' });
  if (userId === req.session.user.id) return res.status(400).json({ error: 'You cannot delete your own account from admin dashboard.' });
  const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [userId]);
  if (!result.affectedRows) return res.status(404).json({ error: 'User not found.' });
  return res.json({ ok: true });
}));

app.get('/api/stores', async (_req, res) => {
  try {
    const data = await cheapSharkJson(new URL(`${CHEAPSHARK_BASE}/stores`));
    return res.json(Array.isArray(data) ? data : []);
  } catch (error) { return apiError(res, error, 'CheapShark stores'); }
});
app.get('/api/games', async (req, res) => {
  const mode = String(req.query.mode || '').trim().toLowerCase();
  const query = String(req.query.q || '').trim();
  const id = String(req.query.id || '').trim();
  if (mode && mode !== 'deals') return res.status(400).json({ error: 'Unsupported mode. Use mode=deals.' });
  if ([query, id].some((value) => value.length > 120)) return res.status(400).json({ error: 'Query parameter is too long.' });
  if (id && !/^\d+$/.test(id)) return res.status(400).json({ error: 'Game id must be numeric.' });
  if (id && query) return res.status(400).json({ error: 'Use either id or q, not both.' });
  const dealsUrl = new URL(`${CHEAPSHARK_BASE}/deals`);
  if (id) {
    const detailUrl = new URL(`${CHEAPSHARK_BASE}/games`);
    detailUrl.searchParams.set('id', id);
    try { return res.json(await cheapSharkJson(detailUrl)); } catch (error) { return apiError(res, error, 'CheapShark game detail'); }
  }
  if (query) {
    const lookupUrl = new URL(`${CHEAPSHARK_BASE}/games`);
    lookupUrl.searchParams.set('title', query);
    try {
      const games = await cheapSharkJson(lookupUrl);
      if (!Array.isArray(games)) return res.json([]);
      const candidates = games.slice(0, 16).filter((game) => /^\d+$/.test(String(game?.gameID || '')));
      const details = await Promise.all(candidates.map(async (game) => {
        const detailUrl = new URL(`${CHEAPSHARK_BASE}/games`);
        detailUrl.searchParams.set('id', String(game.gameID));
        try {
          const detail = await cheapSharkJson(detailUrl);
          const firstDeal = Array.isArray(detail?.deals) ? detail.deals[0] : null;
          return firstDeal ? { ...firstDeal, gameID: String(game.gameID), title: detail?.info?.title || game?.external || query, thumb: detail?.info?.thumb || game?.thumb || '' } : null;
        } catch { return null; }
      }));
      return res.json(details.filter(Boolean));
    } catch (error) { return apiError(res, error, 'CheapShark game search'); }
  }
  dealsUrl.searchParams.set('pageSize', '16');
  try {
    const data = await cheapSharkJson(dealsUrl);
    return res.json(Array.isArray(data) ? data : []);
  } catch (error) { return apiError(res, error, 'CheapShark deals'); }
});

app.use(express.static(PUBLIC_DIR, { extensions: ['html'], maxAge: '1h' }));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API endpoint not found.' });
  return res.sendFile(path.join(PUBLIC_DIR, 'index.html'), (error) => error && next(error));
});
app.use((error, _req, res, _next) => {
  console.error('[Myhink Nexus]', error?.message || error);
  if (res.headersSent) return;
  if (String(error?.code || '').startsWith('ER_') || String(error?.code || '').startsWith('PROTOCOL_') || error?.code === 'ECONNREFUSED' || error?.code === 'ETIMEDOUT') return res.status(503).json({ error: 'Database unavailable. Check MySQL service and .env configuration.' });
  return res.status(500).json({ error: 'Unexpected server error.' });
});

if (process.env.NODE_ENV !== 'test' && process.env.MYHINK_NO_LISTEN !== '1') {
  app.listen(PORT, () => console.log(`Myhink Nexus running at http://localhost:${PORT}`));
}

export { app, cache, cheapSharkJson };
