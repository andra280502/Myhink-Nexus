import 'dotenv/config';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { app } from '../server.js';
import { pool } from '../src/database.js';

const server = app.listen(0);
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;
const cookieJar = new Map();
function storeCookies(response) {
  for (const cookie of response.headers.getSetCookie?.() || []) {
    const [pair] = cookie.split(';');
    const splitAt = pair.indexOf('=');
    cookieJar.set(pair.slice(0, splitAt), pair.slice(splitAt + 1));
  }
}
function cookieHeader() { return [...cookieJar].map(([key, value]) => `${key}=${value}`).join('; '); }
async function api(path, { method = 'GET', body, auth = true } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(auth && cookieJar.size ? { Cookie: cookieHeader() } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  storeCookies(response);
  return { status: response.status, body: await response.json() };
}
const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const username = `it_${suffix}`;
const email = `${username}@example.test`;
const password = 'SI_SECRET_PASSWORD_43HZ9T2K';
let createdUserId;
try {
  const session = await api('/api/auth/session', { auth: false });
  assert.equal(session.status, 200);
  const unauthDashboard = await api('/api/user/dashboard', { auth: false });
  assert.equal(unauthDashboard.status, 401);
  const registration = await api('/api/auth/register', { method: 'POST', auth: false, body: { username, email, password } });
  assert.equal(registration.status, 201, JSON.stringify(registration.body));
  assert.equal('password_hash' in registration.body.user, false);
  createdUserId = registration.body.user.id;
  const [dbUsers] = await pool.execute('SELECT id, password_hash, role FROM users WHERE id = ?', [createdUserId]);
  assert.equal(dbUsers[0].role, 'user');
  assert.equal(await bcrypt.compare(password, dbUsers[0].password_hash), true);

  const rating = await api('/api/user/ratings/anime%3A910001', { method: 'PUT', body: { score: 9.5, note: 'mysql integration' } });
  assert.equal(rating.status, 200, JSON.stringify(rating.body));
  const like = await api('/api/user/collections/like/anime%3A910001', { method: 'PUT' });
  assert.equal(like.status, 200);
  await api('/api/user/collections/saved/game%3A910002', { method: 'PUT' });
  const history = await api('/api/user/history', { method: 'POST', body: { query: 'integration query' } });
  assert.equal(history.status, 201);
  const dashboard = await api('/api/user/dashboard');
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.ratings[0].uid, 'anime:910001');
  assert.equal(dashboard.body.likes[0].uid, 'anime:910001');
  assert.equal(dashboard.body.saved[0].uid, 'game:910002');
  assert.equal(dashboard.body.history[0].query, 'integration query');

  const adminDenied = await api('/api/admin/dashboard');
  assert.equal(adminDenied.status, 403);
  const adminUsername = `admin_${suffix}`;
  const adminEmail = `${adminUsername}@example.test`;
  const adminPassword = 'SI_SECRET_PASSWORD_ADMIN_N6QJ8W9R';
  const adminHash = await bcrypt.hash(adminPassword, 10);
  const [adminInsert] = await pool.execute('INSERT INTO users (username,email,password_hash,role) VALUES (?,?,?,?)', [adminUsername, adminEmail, adminHash, 'admin']);
  const regularCookies = new Map(cookieJar);
  cookieJar.clear();
  const adminLogin = await api('/api/auth/login', { method: 'POST', auth: false, body: { identifier: adminUsername, password: adminPassword } });
  assert.equal(adminLogin.status, 200);
  const adminDashboard = await api('/api/admin/dashboard');
  assert.equal(adminDashboard.status, 200, JSON.stringify(adminDashboard.body));
  assert.ok('totalUsers' in adminDashboard.body.summary);
  const adminUsers = await api('/api/admin/users?limit=5');
  assert.equal(adminUsers.status, 200);
  const promote = await api(`/api/admin/users/${createdUserId}/role`, { method: 'PATCH', body: { role: 'admin' } });
  assert.equal(promote.status, 200);
  const demote = await api(`/api/admin/users/${createdUserId}/role`, { method: 'PATCH', body: { role: 'user' } });
  assert.equal(demote.status, 200);

  await api('/api/user/history', { method: 'DELETE' });
  await api('/api/user/ratings/anime%3A910001', { method: 'DELETE' });
  await api('/api/user/collections/like/anime%3A910001', { method: 'DELETE' });
  await api('/api/user/collections/saved/game%3A910002', { method: 'DELETE' });
  await pool.execute('DELETE FROM users WHERE id = ?', [adminInsert.insertId]);
  await pool.execute('DELETE FROM users WHERE id = ?', [createdUserId]);
  cookieJar.clear(); cookieJar.clear();
  console.log(JSON.stringify({ mysql: 'connected', register: 'ok', bcrypt: 'ok', userDashboard: 'ok', adminGuard: 'ok', adminDashboard: 'ok', adminUserControls: 'ok', cleanup: 'ok' }));
} catch (error) {
  if (createdUserId) await pool.execute('DELETE FROM users WHERE id = ?', [createdUserId]).catch(() => {});
  throw error;
} finally {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
}
