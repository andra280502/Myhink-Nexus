const API_BASE = '/api';
let currentUser = null;
let dashboard = { ratings: [], likes: [], saved: [], history: [] };
let dashboardLoaded = false;

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: 'same-origin',
      headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
      ...options
    });
  } catch {
    throw new Error('Server tidak dapat dijangkau. Periksa koneksi dan konfigurasi database.');
  }
  let payload = {};
  try { payload = await response.json(); } catch { payload = {}; }
  if (!response.ok) throw new Error(payload?.error || `Permintaan gagal (HTTP ${response.status}).`);
  return payload;
}
function setDashboard(payload = {}) {
  currentUser = payload.user || currentUser;
  dashboard = {
    ratings: Array.isArray(payload.ratings) ? payload.ratings : [],
    likes: Array.isArray(payload.likes) ? payload.likes : [],
    saved: Array.isArray(payload.saved) ? payload.saved : [],
    history: Array.isArray(payload.history) ? payload.history : []
  };
  dashboardLoaded = true;
}
function requireUser() {
  if (!currentUser) throw new Error('Silakan login untuk menggunakan fitur ini.');
}
function key(uid) { return String(uid ?? ''); }

export async function initializeAuth() {
  try {
    const session = await request('/auth/session');
    currentUser = session.user || null;
    if (currentUser) await refreshDashboard();
    else { dashboard = { ratings: [], likes: [], saved: [], history: [] }; dashboardLoaded = true; }
    return currentUser;
  } catch (error) {
    currentUser = null;
    dashboard = { ratings: [], likes: [], saved: [], history: [] };
    dashboardLoaded = false;
    throw error;
  }
}
export function getCurrentUser() { return currentUser; }
export function isLoggedIn() { return Boolean(currentUser); }
export function getDashboard() { return { user: currentUser, ...dashboard, loaded: dashboardLoaded }; }

export async function refreshDashboard() {
  requireUser();
  const payload = await request('/user/dashboard');
  setDashboard(payload);
  return getDashboard();
}

export async function register({ username, email, password } = {}) {
  const payload = await request('/auth/register', { method: 'POST', body: JSON.stringify({ username, email, password }) });
  currentUser = payload.user || null;
  if (currentUser) await refreshDashboard();
  return currentUser;
}
export async function login(identifier, password) {
  const payload = await request('/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) });
  currentUser = payload.user || null;
  if (currentUser) await refreshDashboard();
  return currentUser;
}
export async function logout() {
  await request('/auth/logout', { method: 'POST' });
  currentUser = null;
  dashboard = { ratings: [], likes: [], saved: [], history: [] };
  dashboardLoaded = true;
  return true;
}

export function isLiked(uid) { return dashboard.likes.some((entry) => entry.uid === key(uid)); }
export function isSaved(uid) { return dashboard.saved.some((entry) => entry.uid === key(uid)); }
export function getLikes() { return dashboard.likes.map((entry) => entry.uid); }
export function getSaved() { return dashboard.saved.map((entry) => entry.uid); }
export function getRatings() {
  return Object.fromEntries(dashboard.ratings.map((entry) => [entry.uid, { score: Number(entry.score), note: entry.note || '', updatedAt: entry.updatedAt }]));
}
export function getRating(uid) {
  const row = dashboard.ratings.find((entry) => entry.uid === key(uid));
  return row ? { score: Number(row.score), note: row.note || '', updatedAt: row.updatedAt } : null;
}
async function toggleCollection(type, uid) {
  requireUser();
  const value = key(uid);
  if (!value || !/^(anime|film|game|buku|novel|manga|ln):[^:\s][^\s]*$/.test(value)) throw new Error('ID konten tidak valid.');
  const active = type === 'like' ? isLiked(value) : isSaved(value);
  const method = active ? 'DELETE' : 'PUT';
  await request(`/user/collections/${type}/${encodeURIComponent(value)}`, { method });
  await refreshDashboard();
  return !active;
}
export async function toggleLike(uid) { return toggleCollection('like', uid); }
export async function toggleSaved(uid) { return toggleCollection('saved', uid); }
export async function removeFromCollection(type, uid) {
  requireUser();
  const apiType = type === 'likes' ? 'like' : type === 'saved' ? 'saved' : '';
  if (!apiType) throw new Error('Jenis koleksi tidak valid.');
  await request(`/user/collections/${apiType}/${encodeURIComponent(key(uid))}`, { method: 'DELETE' });
  await refreshDashboard();
  return true;
}

export async function saveRating(uid, score, note = '') {
  requireUser();
  const numericScore = Number(score);
  if (!Number.isFinite(numericScore) || numericScore < 1 || numericScore > 10 || !Number.isInteger(numericScore * 2)) {
    throw new Error('Rating harus 1.0–10.0 dengan kelipatan 0.5.');
  }
  const value = key(uid);
  if (!/^(anime|film|game|buku|novel|manga|ln):[^:\s][^\s]*$/.test(value)) throw new Error('ID konten tidak valid.');
  const payload = await request(`/user/ratings/${encodeURIComponent(value)}`, { method: 'PUT', body: JSON.stringify({ score: numericScore, note: String(note ?? '').slice(0, 500) }) });
  await refreshDashboard();
  return payload.rating;
}
export async function deleteRating(uid) {
  requireUser();
  await request(`/user/ratings/${encodeURIComponent(key(uid))}`, { method: 'DELETE' });
  await refreshDashboard();
  return true;
}

export function getSearchHistory() { return dashboard.history.map((entry) => entry.query); }
export async function addSearchHistory(query) {
  requireUser();
  const value = String(query ?? '').trim().slice(0, 120);
  if (!value) return getSearchHistory();
  await request('/user/history', { method: 'POST', body: JSON.stringify({ query: value }) });
  await refreshDashboard();
  return getSearchHistory();
}
export async function clearSearchHistory() {
  requireUser();
  await request('/user/history', { method: 'DELETE' });
  await refreshDashboard();
  return true;
}
