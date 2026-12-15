import { fetchMediaDetail, CATEGORY_LABELS } from './api.js';
import { initializeAuth, getCurrentUser, isLoggedIn, logout, toggleLike, toggleSaved, isLiked, isSaved, getRating, saveRating, deleteRating } from './auth-rating.js';

const $ = (id) => document.getElementById(id);
const imageFallback = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 400'%3E%3Crect width='300' height='400' fill='%23101a2b'/%3E%3Cpath d='M90 170h120M90 200h120M90 230h75' stroke='%232d456b' stroke-width='8'/%3E%3C/svg%3E";
const params = new URLSearchParams(window.location.search);
const category = params.get('cat') || '';
const id = params.get('id') || '';
let item = null;
let authMode = 'login';

function showDetailStatus(message, state = 'info') {
  $('detailStatus').textContent = message;
  $('detailStatus').dataset.state = state;
  $('detailStatus').hidden = false;
  $('detailContent').hidden = true;
}
function updateAccount() {
  const user = getCurrentUser();
  $('accountStatus').hidden = !user;
  $('accountStatus').textContent = user ? `@${user.username}` : '';
  $('authOpenButton').hidden = Boolean(user);
  $('logoutButton').hidden = !user;
  $('dashboardLink').hidden = !user;
  $('adminDashboardLink').hidden = user?.role !== 'admin';
}
function setAuthMode(mode) {
  authMode = mode;
  const register = mode === 'register';
  $('loginTab').classList.toggle('button-primary', !register); $('loginTab').classList.toggle('button-quiet', register);
  $('registerTab').classList.toggle('button-primary', register); $('registerTab').classList.toggle('button-quiet', !register);
  $('loginTab').setAttribute('aria-pressed', String(!register)); $('registerTab').setAttribute('aria-pressed', String(register));
  $('usernameFieldWrap').hidden = !register; $('emailFieldWrap').hidden = !register; $('identifierFieldWrap').hidden = register;
  $('authUsername').required = register; $('authEmail').required = register; $('authIdentifier').required = !register;
  $('authPassword').autocomplete = register ? 'new-password' : 'current-password';
  $('authSubmitButton').textContent = register ? 'Buat akun' : 'Login'; $('authMessage').textContent = '';
}
function openAuth(message = '') { setAuthMode('login'); $('authModal').hidden = false; $('authMessage').textContent = message; $('authIdentifier').focus(); }
function currentUid() { return item?.uid || `${category}:${id}`; }
function updateActionLabels() {
  $('detailLikeButton').textContent = isLiked(currentUid()) ? '♥ Disukai' : '♡ Like';
  $('detailSaveButton').textContent = isSaved(currentUid()) ? '✓ Tersimpan' : '＋ Simpan';
}
function updateRatingPanel() {
  const record = getRating(currentUid());
  $('yourScore').textContent = record ? `Skor kamu: ${Number(record.score).toFixed(1)} / 10` : 'Belum diberi rating';
  $('ratingScore').value = record ? String(record.score) : '';
  $('ratingNote').value = record?.note || '';
  $('deleteRatingButton').hidden = !record;
  $('ratingMessage').textContent = record?.note ? `Catatan tersimpan: ${record.note}` : '';
}
function setText(idValue, value, fallback = 'N/A') { $(idValue).textContent = value === null || value === undefined || value === '' ? fallback : String(value); }
function renderExtraInfo(info) {
  const rows = Array.isArray(info) ? info.filter((row) => row && row.label && row.value && row.value !== 'N/A') : [];
  $('extraInfoList').replaceChildren();
  for (const row of rows) {
    const tag = document.createElement('span');
    tag.className = 'data-tag';
    tag.textContent = `${row.label}: ${row.value}`;
    $('extraInfoList').append(tag);
  }
  $('extraInfoSection').hidden = rows.length === 0;
}
function renderGamePanel(gameItem) {
  $('gamePricePanel').hidden = category !== 'game';
  if (category !== 'game') return;
  const telemetry = gameItem?.gameTelemetry || {};
  setText('gameCurrentPrice', telemetry.currentPrice, 'N/A');
  setText('gameRetailPrice', `Harga normal: ${telemetry.normalPrice || 'N/A'}`);
  setText('gameDiscount', `Diskon: ${telemetry.discountPercent || 'N/A'}`);
  setText('gameCheapestPrice', `Harga terendah tercatat: ${telemetry.cheapestPriceEver || 'N/A'}`);
  const offers = Array.isArray(gameItem?.gameDeals) ? gameItem.gameDeals : [];
  $('storeOffersBody').replaceChildren();
  if (!offers.length) {
    $('storeOffersWrap').hidden = true;
    $('storeOffersStatus').hidden = false;
    $('storeOffersStatus').textContent = 'Data penawaran store tidak tersedia dari CheapShark.';
    return;
  }
  for (const offer of offers) {
    const row = document.createElement('tr');
    for (const value of [offer.storeName ? `${offer.storeName} (${offer.storeId})` : offer.storeId, offer.price, offer.retailPrice, offer.savings]) {
      const cell = document.createElement('td');
      cell.textContent = value || 'N/A';
      row.append(cell);
    }
    $('storeOffersBody').append(row);
  }
  $('storeOffersStatus').hidden = true;
  $('storeOffersWrap').hidden = false;
}
function renderDetail(data) {
  item = data;
  $('detailStatus').hidden = true;
  $('detailContent').hidden = false;
  document.title = `${data.title || 'Detail'} — Myhink Nexus`;
  setText('detailCategory', CATEGORY_LABELS[category] || category.toUpperCase());
  setText('detailTitle', data.title, 'Judul tidak tersedia');
  setText('detailSubtitle', data.subtitle, '');
  setText('detailRating', `Skor sumber: ${data.rating || 'N/A'}`);
  setText('detailStatusTag', `Status: ${data.status || 'N/A'}`);
  const genres = Array.isArray(data.genres) && data.genres.length ? data.genres.join(', ') : 'N/A';
  setText('detailGenres', `Genre: ${genres}`);
  setText('detailSynopsis', data.synopsis, 'Sinopsis tidak tersedia.');
  if (data.source === 'local-fallback' || data.degraded) {
    $('detailStatus').textContent = 'Data fallback lokal — sumber Jikan sedang tidak tersedia.';
    $('detailStatus').dataset.state = 'degraded';
    $('detailStatus').hidden = false;
  }
  const image = $('detailImage');
  image.onerror = () => { image.onerror = null; image.src = imageFallback; };
  image.alt = data.title || 'Poster tidak tersedia';
  image.src = data.image || imageFallback;
  renderExtraInfo(data.extraInfo);
  renderGamePanel(data);
  updateActionLabels();
  updateRatingPanel();
}

$('backButton').addEventListener('click', (event) => {
  if (window.history.length > 1) { event.preventDefault(); window.history.back(); }
});
$('detailLikeButton').addEventListener('click', async () => {
  if (!isLoggedIn()) return openAuth('Login untuk memberi like pada judul ini.');
  $('detailLikeButton').disabled = true;
  try { await toggleLike(currentUid()); updateActionLabels(); } catch (error) { $('ratingMessage').textContent = error.message; }
  finally { $('detailLikeButton').disabled = false; }
});
$('detailSaveButton').addEventListener('click', async () => {
  if (!isLoggedIn()) return openAuth('Login untuk menyimpan judul ini ke koleksi.');
  $('detailSaveButton').disabled = true;
  try { await toggleSaved(currentUid()); updateActionLabels(); } catch (error) { $('ratingMessage').textContent = error.message; }
  finally { $('detailSaveButton').disabled = false; }
});
$('ratingForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!isLoggedIn()) return openAuth('Login untuk menyimpan rating dan catatan pribadi.');
  $('saveRatingButton').disabled = true;
  try {
    const record = await saveRating(currentUid(), $('ratingScore').value, $('ratingNote').value);
    $('ratingMessage').textContent = 'Rating dan catatan tersimpan.';
    $('yourScore').textContent = `Skor kamu: ${Number(record.score).toFixed(1)} / 10`;
    $('deleteRatingButton').hidden = false;
  } catch (error) { $('ratingMessage').textContent = error?.message || 'Rating tidak dapat disimpan.'; }
  finally { $('saveRatingButton').disabled = false; }
});
$('deleteRatingButton').addEventListener('click', async () => {
  $('deleteRatingButton').disabled = true;
  try { await deleteRating(currentUid()); updateRatingPanel(); $('ratingMessage').textContent = 'Rating dihapus.'; }
  catch (error) { $('ratingMessage').textContent = error?.message || 'Rating tidak dapat dihapus.'; }
  finally { $('deleteRatingButton').disabled = false; }
});
$('authOpenButton').addEventListener('click', () => openAuth());
$('authCloseButton').addEventListener('click', () => { $('authModal').hidden = true; });
$('authModal').addEventListener('click', (event) => { if (event.target === $('authModal')) $('authModal').hidden = true; });
$('loginTab').addEventListener('click', () => setAuthMode('login'));
$('registerTab').addEventListener('click', () => setAuthMode('register'));
$('logoutButton').addEventListener('click', async () => { try { await logout(); updateAccount(); updateActionLabels(); updateRatingPanel(); } catch (error) { $('ratingMessage').textContent = error.message; } });
$('authForm').addEventListener('submit', async (event) => {
  event.preventDefault(); $('authMessage').textContent = ''; $('authSubmitButton').disabled = true;
  try {
    const auth = await import('./auth-rating.js');
    if (authMode === 'register') await auth.register({ username: $('authUsername').value, email: $('authEmail').value, password: $('authPassword').value });
    else await auth.login($('authIdentifier').value, $('authPassword').value);
    await initializeAuth();
    $('authModal').hidden = true; $('authForm').reset(); setAuthMode('login'); updateAccount(); updateActionLabels(); updateRatingPanel();
  } catch (error) { $('authMessage').textContent = error?.message || 'Akun tidak dapat diproses.'; }
  finally { $('authSubmitButton').disabled = false; }
});
window.addEventListener('storage', async () => { try { await initializeAuth(); updateAccount(); updateActionLabels(); updateRatingPanel(); } catch (error) { $('ratingMessage').textContent = error.message; } });

for (let score = 1; score <= 10; score += 0.5) {
  const option = document.createElement('option');
  option.value = score.toFixed(1);
  option.textContent = `${score.toFixed(1)} / 10`;
  $('ratingScore').append(option);
}
setAuthMode('login');
(async () => {
  try { await initializeAuth(); updateAccount(); }
  catch (error) { updateAccount(); $('ratingMessage').textContent = error.message; }
})();
if (!['anime', 'film', 'game', 'buku', 'novel', 'manga', 'ln'].includes(category) || !id) {
  showDetailStatus('Parameter detail tidak valid. Kembali ke katalog dan pilih konten.', 'error');
} else {
  showDetailStatus('Memuat detail…');
  fetchMediaDetail(category, id).then(renderDetail).catch((error) => showDetailStatus(error?.message || 'Detail gagal dimuat. Periksa koneksi lalu coba lagi.', 'error'));
}
