import { initializeAuth, getCurrentUser, isLoggedIn, logout, getDashboard, clearSearchHistory } from './auth-rating.js';

const $ = (id) => document.getElementById(id);
let authMode = 'login';
const labels = { anime: 'Anime', film: 'Film / Series', game: 'Game', buku: 'Buku', novel: 'Novel', manga: 'Manga', ln: 'Light Novel' };
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function detailHref(uid) { const separator = String(uid).indexOf(':'); return separator > 0 ? `./detail.html?cat=${encodeURIComponent(uid.slice(0, separator))}&id=${encodeURIComponent(uid.slice(separator + 1))}` : './index.html'; }
function showStatus(message, state = 'info') { $('dashboardStatus').textContent = message; $('dashboardStatus').dataset.state = state; $('dashboardStatus').hidden = false; }
function updateAccount() {
  const user = getCurrentUser();
  $('accountStatus').hidden = !user; $('accountStatus').textContent = user ? `@${user.username}` : '';
  $('authOpenButton').hidden = Boolean(user); $('logoutButton').hidden = !user;
  $('adminDashboardLink').hidden = user?.role !== 'admin';
}
function setAuthMode(mode) {
  authMode = mode; const register = mode === 'register';
  $('loginTab').classList.toggle('button-primary', !register); $('loginTab').classList.toggle('button-quiet', register);
  $('registerTab').classList.toggle('button-primary', register); $('registerTab').classList.toggle('button-quiet', !register);
  $('loginTab').setAttribute('aria-pressed', String(!register)); $('registerTab').setAttribute('aria-pressed', String(register));
  $('usernameFieldWrap').hidden = !register; $('emailFieldWrap').hidden = !register; $('identifierFieldWrap').hidden = register;
  $('authUsername').required = register; $('authEmail').required = register; $('authIdentifier').required = !register;
  $('authSubmitButton').textContent = register ? 'Buat akun' : 'Login'; $('authMessage').textContent = '';
}
function renderList(elementId, emptyId, entries, renderEntry) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  $(elementId).innerHTML = safeEntries.map(renderEntry).join('');
  $(emptyId).hidden = safeEntries.length > 0;
}
function renderDashboard() {
  const data = getDashboard();
  if (!data.user) { $('userDashboard').hidden = true; showStatus('Login diperlukan untuk membuka dashboard pengguna.'); return; }
  $('userDashboard').hidden = false; $('dashboardStatus').hidden = true;
  $('dashboardUserName').textContent = `@${data.user.username}`; $('dashboardRole').textContent = String(data.user.role || 'user').toUpperCase();
  $('adminDashboardLink').hidden = data.user.role !== 'admin';
  renderList('dashboardRatings', 'ratingsEmpty', data.ratings, (rating) => `<li class="collection-item"><a href="${detailHref(rating.uid)}">${escapeHtml(labels[rating.uid.split(':')[0]] || rating.uid.split(':')[0])} / ${escapeHtml(rating.uid.split(':').slice(1).join(':'))}</a><span class="item-score">${Number(rating.score).toFixed(1)} / 10</span></li>`);
  renderList('dashboardLikes', 'likesEmpty', data.likes, (entry) => `<li class="collection-item"><a href="${detailHref(entry.uid)}">${escapeHtml(labels[entry.uid.split(':')[0]] || entry.uid)}</a><span class="item-score">${escapeHtml(entry.uid.split(':').slice(1).join(':'))}</span></li>`);
  renderList('dashboardSaved', 'savedEmpty', data.saved, (entry) => `<li class="collection-item"><a href="${detailHref(entry.uid)}">${escapeHtml(labels[entry.uid.split(':')[0]] || entry.uid)}</a><span class="item-score">${escapeHtml(entry.uid.split(':').slice(1).join(':'))}</span></li>`);
  $('ratingCount').textContent = String(data.ratings.length); $('likeCount').textContent = String(data.likes.length); $('savedCount').textContent = String(data.saved.length);
  $('dashboardHistory').innerHTML = data.history.map((entry) => `<span class="history-chip">${escapeHtml(entry.query)}</span>`).join('');
  $('dashboardHistoryEmpty').hidden = data.history.length > 0;
}
function openAuth(message = '') { setAuthMode('login'); $('authModal').hidden = false; $('authMessage').textContent = message; $('authIdentifier').focus(); }

$('authOpenButton').addEventListener('click', () => openAuth());
$('authCloseButton').addEventListener('click', () => { $('authModal').hidden = true; });
$('authModal').addEventListener('click', (event) => { if (event.target === $('authModal')) $('authModal').hidden = true; });
$('loginTab').addEventListener('click', () => setAuthMode('login'));
$('registerTab').addEventListener('click', () => setAuthMode('register'));
$('logoutButton').addEventListener('click', async () => { try { await logout(); updateAccount(); renderDashboard(); } catch (error) { showStatus(error.message, 'error'); } });
$('dashboardClearHistory').addEventListener('click', async () => { try { await clearSearchHistory(); renderDashboard(); } catch (error) { showStatus(error.message, 'error'); } });
$('authForm').addEventListener('submit', async (event) => {
  event.preventDefault(); $('authMessage').textContent = ''; $('authSubmitButton').disabled = true;
  try {
    const auth = await import('./auth-rating.js');
    if (authMode === 'register') await auth.register({ username: $('authUsername').value, email: $('authEmail').value, password: $('authPassword').value });
    else await auth.login($('authIdentifier').value, $('authPassword').value);
    await initializeAuth(); $('authModal').hidden = true; $('authForm').reset(); updateAccount(); renderDashboard();
  } catch (error) { $('authMessage').textContent = error.message; }
  finally { $('authSubmitButton').disabled = false; }
});
window.addEventListener('storage', async () => { try { await initializeAuth(); updateAccount(); renderDashboard(); } catch (error) { showStatus(error.message, 'error'); } });

(async () => {
  setAuthMode('login');
  try { await initializeAuth(); updateAccount(); renderDashboard(); }
  catch (error) { updateAccount(); showStatus(error.message, 'error'); }
})();
