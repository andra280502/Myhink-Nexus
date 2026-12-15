import { initializeAuth, getCurrentUser, logout } from './auth-rating.js';
const $ = (id) => document.getElementById(id);
let authMode = 'login';
let adminUsers = [];
async function request(path, options = {}) {
  let response;
  try { response = await fetch(`/api${path}`, { credentials: 'same-origin', headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) }, ...options }); }
  catch { throw new Error('Server tidak dapat dijangkau.'); }
  let payload = {}; try { payload = await response.json(); } catch {}
  if (!response.ok) throw new Error(payload.error || `Permintaan gagal (HTTP ${response.status}).`);
  return payload;
}
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function status(message, state = 'info') { $('adminStatus').textContent = message; $('adminStatus').dataset.state = state; $('adminStatus').hidden = false; }
function updateAccount() { const user = getCurrentUser(); $('accountStatus').hidden = !user; $('accountStatus').textContent = user ? `@${user.username}` : ''; $('authOpenButton').hidden = Boolean(user); $('logoutButton').hidden = !user; $('dashboardLink').hidden = !user; }
function setAuthMode(mode) {
  authMode = mode; const register = mode === 'register';
  $('loginTab').classList.toggle('button-primary', !register); $('loginTab').classList.toggle('button-quiet', register);
  $('registerTab').classList.toggle('button-primary', register); $('registerTab').classList.toggle('button-quiet', !register);
  $('loginTab').setAttribute('aria-pressed', String(!register)); $('registerTab').setAttribute('aria-pressed', String(register));
  $('usernameFieldWrap').hidden = !register; $('emailFieldWrap').hidden = !register; $('identifierFieldWrap').hidden = register;
  $('authUsername').required = register; $('authEmail').required = register; $('authIdentifier').required = !register;
  $('authSubmitButton').textContent = register ? 'Buat akun' : 'Login'; $('authMessage').textContent = '';
}
function openAuth(message = '') { setAuthMode('login'); $('authModal').hidden = false; $('authMessage').textContent = message; $('authIdentifier').focus(); }
function renderUsers() {
  $('adminUsersBody').innerHTML = adminUsers.map((user) => `<tr><td>${user.id}</td><td>${escapeHtml(user.username)}</td><td>${escapeHtml(user.email)}</td><td><select class="select-field admin-role" data-user-id="${user.id}" aria-label="Role ${escapeHtml(user.username)}"><option value="user" ${user.role === 'user' ? 'selected' : ''}>user</option><option value="admin" ${user.role === 'admin' ? 'selected' : ''}>admin</option></select></td><td>${Number(user.ratingCount || 0)}</td><td>${Number(user.collectionCount || 0)}</td><td><button class="button button-quiet button-small button-danger" data-delete-user="${user.id}" type="button">Hapus akun</button></td></tr>`).join('');
}
async function loadUsers() { $('adminUsersStatus').textContent = 'Memuat akun…'; const payload = await request('/admin/users?limit=50'); adminUsers = Array.isArray(payload.users) ? payload.users : []; $('adminUserCount').textContent = `${adminUsers.length} akun`; $('adminUsersStatus').textContent = ''; renderUsers(); }
async function loadDashboard() {
  const [data] = await Promise.all([request('/admin/dashboard')]);
  const summary = data.summary || {};
  $('metricUsers').textContent = Number(summary.totalUsers || 0).toLocaleString('id-ID');
  $('metricRatings').textContent = Number(summary.totalRatings || 0).toLocaleString('id-ID');
  $('metricAverage').textContent = `Rerata: ${summary.averageScore == null ? 'N/A' : Number(summary.averageScore).toFixed(2)}`;
  $('metricCollections').textContent = `${Number(summary.totalLikes || 0).toLocaleString('id-ID')} / ${Number(summary.totalSaved || 0).toLocaleString('id-ID')}`;
  $('adminDashboard').hidden = false; $('adminStatus').hidden = true; await loadUsers();
}
$('authOpenButton').addEventListener('click', () => openAuth());
$('authCloseButton').addEventListener('click', () => { $('authModal').hidden = true; });
$('authModal').addEventListener('click', (event) => { if (event.target === $('authModal')) $('authModal').hidden = true; });
$('loginTab').addEventListener('click', () => setAuthMode('login'));
$('registerTab').addEventListener('click', () => setAuthMode('register'));
$('logoutButton').addEventListener('click', async () => { try { await logout(); updateAccount(); $('adminDashboard').hidden = true; status('Login dengan akun admin diperlukan.'); } catch (error) { status(error.message, 'error'); } });
$('adminUsersBody').addEventListener('change', async (event) => {
  const select = event.target.closest('[data-user-id]'); if (!select) return;
  select.disabled = true;
  try { await request(`/admin/users/${select.dataset.userId}/role`, { method: 'PATCH', body: JSON.stringify({ role: select.value }) }); await loadDashboard(); }
  catch (error) { status(error.message, 'error'); await loadUsers().catch(() => {}); }
  finally { select.disabled = false; }
});
$('adminUsersBody').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-delete-user]'); if (!button) return;
  const user = adminUsers.find((entry) => String(entry.id) === button.dataset.deleteUser);
  if (!user || !window.confirm(`Hapus akun ${user.username}? Rating, koleksi, riwayat, dan sesi terkait akan ikut terhapus.`)) return;
  button.disabled = true;
  try { await request(`/admin/users/${button.dataset.deleteUser}`, { method: 'DELETE' }); await loadDashboard(); }
  catch (error) { status(error.message, 'error'); button.disabled = false; }
});
$('authForm').addEventListener('submit', async (event) => {
  event.preventDefault(); $('authMessage').textContent = ''; $('authSubmitButton').disabled = true;
  try {
    const auth = await import('./auth-rating.js');
    if (authMode === 'register') await auth.register({ username: $('authUsername').value, email: $('authEmail').value, password: $('authPassword').value });
    else await auth.login($('authIdentifier').value, $('authPassword').value);
    await initializeAuth(); updateAccount(); $('authModal').hidden = true; $('authForm').reset(); await loadDashboard();
  } catch (error) { $('authMessage').textContent = error.message; if (error.message.includes('Admin')) status(error.message, 'error'); }
  finally { $('authSubmitButton').disabled = false; }
});
(async () => {
  setAuthMode('login');
  try { await initializeAuth(); updateAccount(); if (getCurrentUser()?.role !== 'admin') status('Akses dibatasi: login dengan akun admin. Endpoint tetap memvalidasi role di server.'); else await loadDashboard(); }
  catch (error) { updateAccount(); status(error.message, 'error'); }
})();
