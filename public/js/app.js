import { fetchCatalog, prefetchCatalog, CATEGORY_LABELS } from './api.js';
import { initializeAuth, getCurrentUser, isLoggedIn, logout, toggleLike, toggleSaved, isLiked, isSaved } from './auth-rating.js';

const $ = (id) => document.getElementById(id);
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const imageFallback = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 400'%3E%3Crect width='300' height='400' fill='%23101a2b'/%3E%3Cpath d='M90 170h120M90 200h120M90 230h75' stroke='%232d456b' stroke-width='8'/%3E%3C/svg%3E";
const categories = new Set(['anime', 'film', 'game', 'buku', 'novel', 'manga', 'ln']);
let activeCategory = 'anime';
let authMode = 'login';
let currentItems = [];
let pendingDashboardRedirect = false;

function showStatus(element, message, state = 'info') {
  if (!element) return;
  element.textContent = message;
  element.dataset.state = state;
  element.hidden = false;
}
function updateAccountUI() {
  const user = getCurrentUser();
  $('accountStatus').hidden = !user;
  $('accountStatus').textContent = user ? `@${user.username}` : '';
  $('dashboardLink').hidden = !user;
  $('adminDashboardLink').hidden = user?.role !== 'admin';
  $('collectionLink').href = user ? './dashboard.html' : './index.html?auth=login&next=dashboard';
  $('authOpenButton').hidden = Boolean(user);
  $('logoutButton').hidden = !user;
}
function setAuthMode(mode) {
  authMode = mode;
  const isRegister = mode === 'register';
  $('loginTab').classList.toggle('button-primary', !isRegister);
  $('loginTab').classList.toggle('button-quiet', isRegister);
  $('registerTab').classList.toggle('button-primary', isRegister);
  $('registerTab').classList.toggle('button-quiet', !isRegister);
  $('loginTab').setAttribute('aria-pressed', String(!isRegister));
  $('registerTab').setAttribute('aria-pressed', String(isRegister));
  $('usernameFieldWrap').hidden = !isRegister;
  $('emailFieldWrap').hidden = !isRegister;
  $('identifierFieldWrap').hidden = isRegister;
  $('authUsername').required = isRegister;
  $('authEmail').required = isRegister;
  $('authIdentifier').required = !isRegister;
  $('authPassword').autocomplete = isRegister ? 'new-password' : 'current-password';
  $('authSubmitButton').textContent = isRegister ? 'Buat akun' : 'Login';
  $('authMessage').textContent = '';
}
function openAuth(mode = 'login', message = '') {
  setAuthMode(mode);
  $('authModal').hidden = false;
  $('authMessage').textContent = message;
  const focus = mode === 'register' ? $('authUsername') : $('authIdentifier');
  focus.focus();
}
function closeAuth() { $('authModal').hidden = true; }
function requestAuth() { openAuth('login', 'Login atau daftar untuk menyimpan perubahan ke akunmu.'); }
function detailHref(item) { return `./detail.html?cat=${encodeURIComponent(item.category)}&id=${encodeURIComponent(item.id)}`; }
function mediaCard(item) {
  const telemetry = item.gameTelemetry || {};
  const likeLabel = isLiked(item.uid) ? '♥ Disukai' : '♡ Like';
  const saveLabel = isSaved(item.uid) ? '✓ Tersimpan' : '＋ Simpan';
  const gameMarkup = item.category === 'game' ? `<div class="game-pricing"><span class="game-price">${escapeHtml(telemetry.currentPrice || 'N/A')}</span><span class="game-retail">${escapeHtml(telemetry.normalPrice || 'N/A')}</span>${telemetry.discountPercent && telemetry.discountPercent !== 'N/A' ? `<span class="discount-badge">${escapeHtml(telemetry.discountPercent)}</span>` : ''}</div><div class="game-score">Steam ${escapeHtml(telemetry.steamRating || 'N/A')} · Metacritic ${escapeHtml(telemetry.metacritic || 'N/A')}</div>` : `<div class="media-rating">${escapeHtml(item.rating || 'N/A')}</div><p class="media-meta">${escapeHtml(item.meta || 'Informasi tambahan tidak tersedia')}</p>`;
  return `<article class="media-card"><a class="media-poster" href="${detailHref(item)}" aria-label="Buka detail ${escapeHtml(item.title)}"><img src="${escapeHtml(item.image || imageFallback)}" alt="${escapeHtml(item.title)}" loading="lazy" onerror="this.onerror=null;this.src='${imageFallback}'"><span class="media-badge">${escapeHtml(item.badge)}</span></a><div class="media-card-body"><h3 class="media-title"><a href="${detailHref(item)}">${escapeHtml(item.title)}</a></h3>${gameMarkup}<div class="card-actions"><button class="button" type="button" data-action="like" data-uid="${escapeHtml(item.uid)}">${likeLabel}</button><button class="button" type="button" data-action="save" data-uid="${escapeHtml(item.uid)}">${saveLabel}</button></div></div></article>`;
}
function renderItems(items) {
  currentItems = Array.isArray(items) ? items : [];
  const grid = $('catalogGrid');
  grid.innerHTML = currentItems.map(mediaCard).join('');
  if (!currentItems.length) showStatus($('catalogStatus'), 'Belum ada konten untuk kategori ini.', 'empty');
  else $('catalogStatus').hidden = true;
}
async function loadCategory(category) {
  activeCategory = category;
  $('categoryTabs').querySelectorAll('[data-category]').forEach((tab) => tab.setAttribute('aria-selected', String(tab.dataset.category === category)));
  $('catalogLabel').textContent = `${CATEGORY_LABELS[category]} populer`;
  $('catalogGrid').innerHTML = '';
  showStatus($('catalogStatus'), `Memuat ${CATEGORY_LABELS[category]} dari sumber data…`);
  try {
    const items = await fetchCatalog(category);
    if (activeCategory === category) renderItems(items);
  } catch (error) {
    showStatus($('catalogStatus'), error?.message || `${CATEGORY_LABELS[category]} belum dapat dimuat. Periksa koneksi lalu coba lagi.`, 'error');
  }
}
$('collectionLink').addEventListener('click', (event) => {
  if (isLoggedIn()) return;
  event.preventDefault();
  pendingDashboardRedirect = true;
  openAuth('login', 'Login dahulu untuk membuka dashboard dan koleksimu.');
});
$('categoryTabs').addEventListener('pointerover', (event) => {
  const tab = event.target.closest('[data-category]');
  if (tab && categories.has(tab.dataset.category)) void prefetchCatalog(tab.dataset.category).catch(() => {});
});
$('categoryTabs').addEventListener('focusin', (event) => {
  const tab = event.target.closest('[data-category]');
  if (tab && categories.has(tab.dataset.category)) void prefetchCatalog(tab.dataset.category).catch(() => {});
});
$('categoryTabs').addEventListener('click', (event) => {
  const tab = event.target.closest('[data-category]');
  if (tab && categories.has(tab.dataset.category)) loadCategory(tab.dataset.category);
});
$('catalogGrid').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  if (!isLoggedIn()) return requestAuth();
  button.disabled = true;
  try {
    if (button.dataset.action === 'like') await toggleLike(button.dataset.uid);
    if (button.dataset.action === 'save') await toggleSaved(button.dataset.uid);
    renderItems(currentItems);
    updateAccountUI();
  } catch (error) { $('catalogStatus').textContent = error.message; $('catalogStatus').hidden = false; }
});

$('authOpenButton').addEventListener('click', () => openAuth('login'));
$('authCloseButton').addEventListener('click', closeAuth);
$('authModal').addEventListener('click', (event) => { if (event.target === $('authModal')) closeAuth(); });
$('loginTab').addEventListener('click', () => setAuthMode('login'));
$('registerTab').addEventListener('click', () => setAuthMode('register'));
$('logoutButton').addEventListener('click', async () => { try { await logout(); updateAccountUI(); renderItems(currentItems); } catch (error) { $('catalogStatus').textContent = error.message; $('catalogStatus').hidden = false; } });
$('authForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('authMessage').textContent = '';
  const button = $('authSubmitButton');
  button.disabled = true;
  try {
    const auth = await import('./auth-rating.js');
    if (authMode === 'register') await auth.register({ username: $('authUsername').value, email: $('authEmail').value, password: $('authPassword').value });
    else await auth.login($('authIdentifier').value, $('authPassword').value);
    await initializeAuth();
    closeAuth(); $('authForm').reset(); setAuthMode('login'); updateAccountUI(); renderItems(currentItems);
    if (pendingDashboardRedirect) { pendingDashboardRedirect = false; window.location.assign('./dashboard.html'); }
  } catch (error) { $('authMessage').textContent = error?.message || 'Akun tidak dapat diproses.'; }
  finally { button.disabled = false; }
});
window.addEventListener('storage', updateAccountUI);

setAuthMode('login');
(async () => {
  try { await initializeAuth(); }
  catch (error) { showStatus($('catalogStatus'), error.message, 'error'); }
  updateAccountUI();
  await loadCategory(activeCategory);
})().catch((error) => showStatus($('catalogStatus'), error?.message || 'Inisialisasi katalog gagal.', 'error'));
