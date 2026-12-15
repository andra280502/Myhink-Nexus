import { searchMedia, CATEGORY_LABELS } from './api.js';
import { initializeAuth, getCurrentUser, isLoggedIn, logout, toggleLike, toggleSaved, isLiked, isSaved, addSearchHistory, getSearchHistory, clearSearchHistory } from './auth-rating.js';

const $ = (id) => document.getElementById(id);
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const imageFallback = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 400'%3E%3Crect width='300' height='400' fill='%23101a2b'/%3E%3Cpath d='M90 170h120M90 200h120M90 230h75' stroke='%232d456b' stroke-width='8'/%3E%3C/svg%3E";
const validCategories = new Set(['all', 'anime', 'film', 'game', 'buku', 'novel', 'manga', 'ln']);
let authMode = 'login';
let resultItems = [];

function showStatus(message, state = 'info') { $('searchStatus').textContent = message; $('searchStatus').dataset.state = state; $('searchStatus').hidden = false; }
function updateAccount() {
  const user = getCurrentUser();
  $('accountStatus').hidden = !user; $('accountStatus').textContent = user ? `@${user.username}` : '';
  $('authOpenButton').hidden = Boolean(user); $('logoutButton').hidden = !user;
  $('dashboardLink').hidden = !user;
  $('adminDashboardLink').hidden = user?.role !== 'admin';
  renderHistory();
}
function setAuthMode(mode) {
  authMode = mode; const register = mode === 'register';
  $('loginTab').classList.toggle('button-primary', !register); $('loginTab').classList.toggle('button-quiet', register);
  $('registerTab').classList.toggle('button-primary', register); $('registerTab').classList.toggle('button-quiet', !register);
  $('loginTab').setAttribute('aria-pressed', String(!register)); $('registerTab').setAttribute('aria-pressed', String(register));
  $('usernameFieldWrap').hidden = !register; $('emailFieldWrap').hidden = !register; $('identifierFieldWrap').hidden = register;
  $('authUsername').required = register; $('authEmail').required = register; $('authIdentifier').required = !register;
  $('authPassword').autocomplete = register ? 'new-password' : 'current-password';
  $('authSubmitButton').textContent = register ? 'Buat akun' : 'Login'; $('authMessage').textContent = '';
}
function openAuth(message = '') { setAuthMode('login'); $('authModal').hidden = false; $('authMessage').textContent = message; $('authIdentifier').focus(); }
function detailHref(item) { return `./detail.html?cat=${encodeURIComponent(item.category)}&id=${encodeURIComponent(item.id)}`; }
function renderCard(item) {
  const telemetry = item.gameTelemetry || {};
  const metricMarkup = item.category === 'game' ? `<div class="game-pricing"><span class="game-price">${escapeHtml(telemetry.currentPrice || 'N/A')}</span><span class="game-retail">${escapeHtml(telemetry.normalPrice || 'N/A')}</span>${telemetry.discountPercent && telemetry.discountPercent !== 'N/A' ? `<span class="discount-badge">${escapeHtml(telemetry.discountPercent)}</span>` : ''}</div><div class="game-score">Steam ${escapeHtml(telemetry.steamRating || 'N/A')} · Metacritic ${escapeHtml(telemetry.metacritic || 'N/A')}</div>` : `<div class="media-rating">${escapeHtml(item.rating || 'N/A')}</div><p class="media-meta">${escapeHtml(item.meta || 'Informasi tambahan tidak tersedia')}</p>`;
  return `<article class="media-card"><a class="media-poster" href="${detailHref(item)}" aria-label="Buka detail ${escapeHtml(item.title)}"><img src="${escapeHtml(item.image || imageFallback)}" alt="${escapeHtml(item.title)}" loading="lazy" onerror="this.onerror=null;this.src='${imageFallback}'"><span class="media-badge">${escapeHtml(item.badge)}</span></a><div class="media-card-body"><h3 class="media-title"><a href="${detailHref(item)}">${escapeHtml(item.title)}</a></h3>${metricMarkup}<div class="card-actions"><button class="button" type="button" data-action="like" data-uid="${escapeHtml(item.uid)}">${isLiked(item.uid) ? '♥ Disukai' : '♡ Like'}</button><button class="button" type="button" data-action="save" data-uid="${escapeHtml(item.uid)}">${isSaved(item.uid) ? '✓ Tersimpan' : '＋ Simpan'}</button></div></div></article>`;
}
function renderResults(items) {
  resultItems = Array.isArray(items) ? items : [];
  $('searchResults').innerHTML = resultItems.map(renderCard).join(''); $('resultsCount').textContent = `${resultItems.length} hasil`;
  if (!resultItems.length) showStatus('Tidak ada hasil untuk kata kunci dan kategori ini.', 'empty'); else $('searchStatus').hidden = true;
}
function renderHistory() {
  const history = isLoggedIn() ? getSearchHistory() : [];
  $('searchHistory').innerHTML = history.map((query) => `<button class="history-chip" type="button" data-history-query="${escapeHtml(query)}">${escapeHtml(query)}</button>`).join('');
  $('historyStatus').hidden = history.length > 0;
  if (!isLoggedIn()) $('historyStatus').textContent = 'Login untuk menyimpan dan melihat riwayat pencarian.'; else if (!history.length) $('historyStatus').textContent = 'Belum ada riwayat pencarian.';
  $('clearHistoryButton').disabled = !isLoggedIn() || history.length === 0;
}
async function runSearch(query, category) {
  const cleanQuery = String(query ?? '').trim();
  if (!cleanQuery) { showStatus('Masukkan kata kunci untuk memulai pencarian.', 'empty'); return; }
  if (!validCategories.has(category)) category = 'all';
  $('searchQuery').value = cleanQuery; $('searchCategory').value = category; $('searchSubmitButton').disabled = true; $('searchResults').innerHTML = ''; $('resultsCount').textContent = ''; showStatus('Mencari di sumber data…');
  try {
    const items = await searchMedia(category, cleanQuery); renderResults(items);
    if (isLoggedIn()) { try { await addSearchHistory(cleanQuery); renderHistory(); } catch (error) { $('historyStatus').textContent = error.message; $('historyStatus').hidden = false; } }
  } catch (error) { showStatus(error?.message || 'Pencarian gagal. Periksa koneksi lalu coba lagi.', 'error'); }
  finally { $('searchSubmitButton').disabled = false; }
}
$('searchForm').addEventListener('submit', (event) => { event.preventDefault(); runSearch($('searchQuery').value, $('searchCategory').value); });
$('searchHistory').addEventListener('click', (event) => { const chip = event.target.closest('[data-history-query]'); if (chip) runSearch(chip.dataset.historyQuery, $('searchCategory').value); });
$('clearHistoryButton').addEventListener('click', async () => {
  if (!isLoggedIn()) return openAuth('Login untuk menghapus riwayat pencarian.');
  try { await clearSearchHistory(); renderHistory(); } catch (error) { $('historyStatus').textContent = error.message; $('historyStatus').hidden = false; }
});
$('searchResults').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-action]'); if (!button) return;
  if (!isLoggedIn()) return openAuth('Login untuk memberi like atau menyimpan judul.');
  button.disabled = true;
  try {
    if (button.dataset.action === 'like') await toggleLike(button.dataset.uid); else if (button.dataset.action === 'save') await toggleSaved(button.dataset.uid);
    $('searchResults').innerHTML = resultItems.map(renderCard).join('');
  } catch (error) { showStatus(error.message, 'error'); }
});
$('authOpenButton').addEventListener('click', () => openAuth());
$('authCloseButton').addEventListener('click', () => { $('authModal').hidden = true; });
$('authModal').addEventListener('click', (event) => { if (event.target === $('authModal')) $('authModal').hidden = true; });
$('loginTab').addEventListener('click', () => setAuthMode('login')); $('registerTab').addEventListener('click', () => setAuthMode('register'));
$('logoutButton').addEventListener('click', async () => { try { await logout(); updateAccount(); $('searchResults').innerHTML = resultItems.map(renderCard).join(''); } catch (error) { showStatus(error.message, 'error'); } });
$('authForm').addEventListener('submit', async (event) => {
  event.preventDefault(); $('authMessage').textContent = ''; $('authSubmitButton').disabled = true;
  try {
    const auth = await import('./auth-rating.js');
    if (authMode === 'register') await auth.register({ username: $('authUsername').value, email: $('authEmail').value, password: $('authPassword').value }); else await auth.login($('authIdentifier').value, $('authPassword').value);
    await initializeAuth(); $('authModal').hidden = true; $('authForm').reset(); setAuthMode('login'); updateAccount(); $('searchResults').innerHTML = resultItems.map(renderCard).join('');
  } catch (error) { $('authMessage').textContent = error?.message || 'Akun tidak dapat diproses.'; } finally { $('authSubmitButton').disabled = false; }
});
setAuthMode('login');
(async () => { try { await initializeAuth(); updateAccount(); } catch (error) { updateAccount(); showStatus(error.message, 'error'); } })();
