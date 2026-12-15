const STORAGE_PREFIX = 'myhink_nexus_v1_';
const CACHE_PREFIX = `${STORAGE_PREFIX}api_`;
const CACHE_TTL_MS = 5 * 60 * 1000;
const CLIENT_CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MISS = Symbol('cache-miss');
const REQUEST_TIMEOUT_MS = 15000;
const inMemoryCache = new Map();
const inflightRequests = new Map();

export const CATEGORIES = Object.freeze(['anime', 'film', 'game', 'buku', 'novel', 'manga', 'ln']);
export const CATEGORY_LABELS = Object.freeze({
  anime: 'Anime', film: 'Film / Series', game: 'Game', buku: 'Buku',
  novel: 'Novel', manga: 'Manga', ln: 'Light Novel'
});

export function cleanText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  let text = '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') text = String(value);
  else if (typeof value === 'object' && typeof value.value === 'string') text = value.value;
  else return fallback;
  if (typeof document !== 'undefined') {
    const template = document.createElement('template');
    template.innerHTML = text;
    template.content.querySelectorAll('script, style').forEach((node) => node.remove());
    text = template.content.textContent || '';
  } else {
    text = text.replace(/<[^>]*>/g, ' ');
  }
  return text.replace(/\s+/g, ' ').trim() || fallback;
}

function safeSessionGet(key) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.expiresAt !== 'number' || parsed.expiresAt <= Date.now()) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function safeSessionSet(key, data, ttl = CACHE_TTL_MS) {
  try { sessionStorage.setItem(key, JSON.stringify({ expiresAt: Date.now() + ttl, data })); } catch { /* storage may be unavailable or full */ }
}

function cacheKey(input) { return `${CACHE_PREFIX}${encodeURIComponent(input)}`; }
function categoryCacheKey(kind, category, query = '') {
  const suffix = query ? `:${query.toLowerCase()}` : '';
  return `${kind}:${category}${suffix}`;
}
function readClientCache(key) {
  const now = Date.now();
  const memory = inMemoryCache.get(key);
  if (memory && memory.expiresAt > now) return memory.data;
  if (memory) inMemoryCache.delete(key);
  const session = safeSessionGet(cacheKey(key));
  if (session !== null) {
    inMemoryCache.set(key, { data: session, expiresAt: now + CLIENT_CACHE_TTL_MS });
    return session;
  }
  return CACHE_MISS;
}
function writeClientCache(key, data, ttl) {
  inMemoryCache.set(key, { data, expiresAt: Date.now() + ttl });
  safeSessionSet(cacheKey(key), data, ttl);
}

async function fetchJson(url, key = url, ttl = CLIENT_CACHE_TTL_MS, options = {}) {
  const cached = readClientCache(key);
  if (cached !== CACHE_MISS) return cached;
  if (inflightRequests.has(key)) return inflightRequests.get(key);
  const timeoutMs = Math.max(1000, Number(options.timeoutMs) || REQUEST_TIMEOUT_MS);
  const pending = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!response.ok) {
        let reason = '';
        try { reason = (await response.clone().json())?.error || ''; } catch { /* non-JSON error response */ }
        throw new Error(reason || `Permintaan data gagal (HTTP ${response.status}).`);
      }
      const data = await response.json();
      const cacheTtl = data?.source === 'local-fallback' ? Math.min(ttl, 10000) : ttl;
      writeClientCache(key, data, cacheTtl);
      return data;
    } catch (error) {
      if (error?.name === 'AbortError') {
        throw new Error(`Permintaan${options.source ? ` ${options.source}` : ''} melewati batas waktu (${Math.round(timeoutMs / 1000)} detik). Coba lagi.`);
      }
      if (error instanceof TypeError) throw new Error(`Sumber data${options.source ? ` ${options.source}` : ''} tidak dapat dijangkau. Periksa koneksi atau coba lagi.`);
      throw error instanceof Error ? error : new Error('Data tidak dapat dimuat.');
    } finally { clearTimeout(timeout); }
  })();
  inflightRequests.set(key, pending);
  try { return await pending; }
  finally { inflightRequests.delete(key); }
}

function asArray(value) { return Array.isArray(value) ? value : []; }

function safeImage(value) { return typeof value === 'string' && /^https?:\/\//i.test(value) ? value : ''; }
function itemBase(category, id, title, image, extra = {}) {
  const cleanId = String(id ?? '').trim();
  return {
    uid: `${category}:${cleanId}`,
    id: cleanId,
    category,
    badge: (CATEGORY_LABELS[category] || category).toUpperCase(),
    title: cleanText(title, 'Judul tidak tersedia'),
    image: safeImage(image),
    rating: 'N/A',
    meta: 'Informasi tambahan tidak tersedia',
    ...extra
  };
}
function jikanImage(entry) { return entry?.images?.jpg?.large_image_url || entry?.images?.jpg?.image_url || entry?.images?.webp?.image_url || ''; }
function normalizeJikan(entry, category) {
  const mangaCategory = ['novel', 'manga', 'ln'].includes(category);
  const id = entry?.mal_id;
  const title = entry?.title || entry?.title_english || entry?.name;
  const sourceScore = entry?.score;
  const rating = sourceScore === null || sourceScore === undefined ? 'N/A' : `${sourceScore} / 10`;
  const metaParts = [entry?.year || entry?.published?.prop?.from?.year, entry?.episodes ? `${entry.episodes} episode` : '', entry?.chapters ? `${entry.chapters} chapter` : ''].filter(Boolean);
  const synopsis = cleanText(entry?.synopsis, 'Sinopsis tidak tersedia.');
  return itemBase(category, id, title, jikanImage(entry), {
    rating, meta: metaParts.join(' · ') || 'Data tambahan tidak tersedia',
    subtitle: cleanText(entry?.title_english || entry?.title_japanese || '', ''),
    status: cleanText(entry?.status, 'N/A'),
    genres: asArray(entry?.genres).map((genre) => cleanText(genre?.name)).filter(Boolean),
    synopsis,
    extraInfo: [
      { label: mangaCategory ? 'Tipe' : 'Format', value: cleanText(entry?.type, 'N/A') },
      { label: 'Status', value: cleanText(entry?.status, 'N/A') },
      { label: 'Sumber', value: cleanText(entry?.source, 'N/A') }
    ].filter((row) => row.value !== 'N/A')
  });
}
function normalizeFilm(entry) {
  return itemBase('film', entry?.id, entry?.name, entry?.image?.original || entry?.image?.medium, {
    rating: entry?.rating?.average == null ? 'N/A' : `${entry.rating.average} / 10`,
    meta: [entry?.premiered, entry?.runtime ? `${entry.runtime} menit` : ''].filter(Boolean).join(' · ') || 'Data tambahan tidak tersedia',
    subtitle: cleanText(entry?.network?.name || entry?.webChannel?.name || '', ''),
    status: cleanText(entry?.status, 'N/A'),
    genres: asArray(entry?.genres).map((genre) => cleanText(genre)).filter(Boolean),
    synopsis: cleanText(entry?.summary, 'Sinopsis tidak tersedia.'),
    extraInfo: [
      { label: 'Tayang', value: cleanText(entry?.premiered, 'N/A') },
      { label: 'Durasi', value: entry?.runtime ? `${entry.runtime} menit` : 'N/A' },
      { label: 'Jaringan', value: cleanText(entry?.network?.name || entry?.webChannel?.name, 'N/A') }
    ].filter((row) => row.value !== 'N/A')
  });
}
function formatUsd(value) {
  const n = Number(value);
  return Number.isFinite(n) && value !== null && value !== '' && value !== undefined ? `$${n.toFixed(2)}` : 'N/A';
}
function normalizeGame(entry) {
  const currentPrice = formatUsd(entry?.salePrice ?? entry?.price ?? entry?.cheapest);
  const normalPrice = formatUsd(entry?.normalPrice ?? entry?.retailPrice);
  const savings = Number(entry?.savings);
  const discountPercent = Number.isFinite(savings) && savings > 0 ? `-${Math.round(savings)}%` : 'N/A';
  const steamRating = entry?.steamRatingPercent ? `${entry.steamRatingPercent}%` : 'N/A';
  const metacritic = entry?.metacriticScore && entry.metacriticScore !== '0' ? String(entry.metacriticScore) : 'N/A';
  const image = entry?.thumb || entry?.info?.thumb;
  return itemBase('game', entry?.gameID, entry?.title || entry?.external || entry?.info?.title, image, {
    rating: steamRating !== 'N/A' ? `${steamRating} Steam` : (metacritic !== 'N/A' ? `${metacritic} Metacritic` : 'N/A'),
    meta: [steamRating !== 'N/A' ? `Steam ${steamRating}` : '', metacritic !== 'N/A' ? `Metacritic ${metacritic}` : ''].filter(Boolean).join(' · ') || 'Skor tidak tersedia',
    gameTelemetry: { currentPrice, normalPrice, discountPercent, steamRating, metacritic }
  });
}
function normalizeBook(entry) {
  const key = String(entry?.key || '').replace(/^\/works\//, '');
  const coverId = entry?.cover_i;
  const image = coverId ? `https://covers.openlibrary.org/b/id/${encodeURIComponent(coverId)}-L.jpg` : '';
  const authors = asArray(entry?.author_name).map((name) => cleanText(name)).filter(Boolean);
  return itemBase('buku', key, entry?.title, image, {
    rating: 'N/A',
    meta: [authors.join(', '), entry?.first_publish_year].filter(Boolean).join(' · ') || 'Data tambahan tidak tersedia',
    subtitle: authors.join(', '),
    status: 'N/A',
    genres: asArray(entry?.subject).slice(0, 5).map((subject) => cleanText(subject)).filter(Boolean),
    synopsis: cleanText(entry?.description, 'Sinopsis tidak tersedia.'),
    extraInfo: [
      { label: 'Penulis', value: authors.join(', ') || 'N/A' },
      { label: 'Terbit pertama', value: entry?.first_publish_year ? String(entry.first_publish_year) : 'N/A' },
      { label: 'Edisi', value: entry?.edition_count ? String(entry.edition_count) : 'N/A' }
    ].filter((row) => row.value !== 'N/A')
  });
}

export function normalizeItem(item, category) {
  if (!item || typeof item !== 'object' || !CATEGORIES.includes(category)) return null;
  if (category === 'anime' || category === 'novel' || category === 'manga' || category === 'ln') return normalizeJikan(item, category);
  if (category === 'film') return normalizeFilm(item);
  if (category === 'game') return normalizeGame(item);
  if (category === 'buku') return normalizeBook(item);
  return null;
}

function categoryListUrl(category, query = '') {
  const q = encodeURIComponent(query);
  switch (category) {
    case 'anime': return query ? `/api/jikan/catalog?category=anime&q=${q}` : '/api/anime/popular?limit=16';
    case 'film': return query ? `https://api.tvmaze.com/search/shows?q=${q}` : 'https://api.tvmaze.com/shows?page=0';
    case 'game': return query ? `/api/games?q=${q}` : '/api/games?mode=deals';
    case 'buku': return query ? `https://openlibrary.org/search.json?q=${q}&limit=16` : 'https://openlibrary.org/search.json?q=subject%3Afiction&limit=16';
    case 'novel': return query ? `/api/jikan/catalog?category=novel&q=${q}` : '/api/novel/popular?type=novel&limit=16';
    case 'manga': return query ? `/api/jikan/catalog?category=manga&q=${q}` : '/api/manga/popular?type=manga&limit=16';
    case 'ln': return query ? `/api/jikan/catalog?category=ln&q=${q}` : '/api/lightnovel/popular?type=lightnovel&limit=16';
    default: throw new Error('Kategori media tidak dikenali.');
  }
}
function unwrapList(payload, category) {
  if (category === 'film') return asArray(payload);
  if (category === 'buku') return asArray(payload?.docs);
  return asArray(payload?.data ?? payload);
}

export async function fetchCatalog(category) {
  if (!CATEGORIES.includes(category)) throw new Error('Kategori media tidak dikenali.');
  const url = categoryListUrl(category);
  const key = categoryCacheKey('list', category);
  const options = ['anime', 'novel', 'manga', 'ln'].includes(category) ? { timeoutMs: 12000, source: `${CATEGORY_LABELS[category]} katalog` } : {};
  const payload = await fetchJson(url, key, CACHE_TTL_MS, options);
  const source = payload?.source || 'jikan';
  return unwrapList(payload, category).map((item) => {
    const normalized = normalizeItem(item, category);
    return normalized ? { ...normalized, source, degraded: Boolean(payload?.degraded) } : null;
  }).filter(Boolean);
}

export async function prefetchCatalog(category) {
  if (!CATEGORIES.includes(category)) return;
  return fetchCatalog(category);
}

export async function searchCategory(category, query) {
  if (!CATEGORIES.includes(category)) throw new Error('Kategori media tidak dikenali.');
  const normalizedQuery = String(query ?? '').trim();
  if (!normalizedQuery) return [];
  const url = categoryListUrl(category, normalizedQuery);
  const key = categoryCacheKey('search', category, normalizedQuery);
  const options = ['anime', 'novel', 'manga', 'ln'].includes(category) ? { timeoutMs: 12000, source: `pencarian ${CATEGORY_LABELS[category]}` } : {};
  const payload = await fetchJson(url, key, CACHE_TTL_MS, options);
  let entries = unwrapList(payload, category);
  if (category === 'film') entries = entries.map((item) => item?.show).filter(Boolean);
  const source = payload?.source || 'jikan';
  return entries.map((item) => {
    const normalized = normalizeItem(item, category);
    return normalized ? { ...normalized, source, degraded: Boolean(payload?.degraded) } : null;
  }).filter(Boolean);
}

export async function searchMedia(category, query) {
  if (!String(query ?? '').trim()) return [];
  if (category !== 'all') return searchCategory(category, query);
  const settled = await Promise.allSettled(CATEGORIES.map((itemCategory) => searchCategory(itemCategory, query)));
  return settled.flatMap((result) => result.status === 'fulfilled' && Array.isArray(result.value) ? result.value : []);
}

function detailUrl(category, id) {
  const cleanId = String(id ?? '').trim();
  if (!cleanId || cleanId.length > 120) throw new Error('ID konten tidak valid.');
  const encoded = encodeURIComponent(cleanId);
  switch (category) {
    case 'anime': case 'novel': case 'manga': case 'ln': return `/api/jikan/detail/${category}/${encoded}`;
    case 'film': return `https://api.tvmaze.com/shows/${encoded}`;
    case 'game': return `/api/games?id=${encoded}`;
    case 'buku': return `https://openlibrary.org/works/${encoded}.json`;
    default: throw new Error('Kategori media tidak dikenali.');
  }
}
function normalizeBookDetail(data, id) {
  const cover = asArray(data?.covers)[0];
  const image = cover ? `https://covers.openlibrary.org/b/id/${encodeURIComponent(cover)}-L.jpg` : '';
  const desc = cleanText(data?.description, 'Sinopsis tidak tersedia.');
  const subjects = asArray(data?.subjects).slice(0, 10).map((subject) => cleanText(subject)).filter(Boolean);
  return itemBase('buku', id, data?.title, image, {
    subtitle: cleanText(data?.authors?.map?.((author) => author?.name).filter(Boolean).join(', '), ''),
    rating: 'N/A', status: 'N/A', genres: subjects.slice(0, 5), synopsis: desc,
    extraInfo: [
      { label: 'Tahun', value: data?.created?.value ? String(data.created.value).slice(0, 4) : 'N/A' },
      { label: 'Subjek', value: subjects.slice(0, 4).join(', ') || 'N/A' },
      { label: 'Panjang', value: data?.number_of_pages ? `${data.number_of_pages} halaman` : 'N/A' }
    ].filter((row) => row.value !== 'N/A')
  });
}

export async function fetchMediaDetail(category, id) {
  const url = detailUrl(category, id);
  const isJikanCategory = ['anime', 'novel', 'manga', 'ln'].includes(category);
  const payload = await fetchJson(url, `detail:${category}:${id}`, CACHE_TTL_MS, { timeoutMs: isJikanCategory ? 12000 : REQUEST_TIMEOUT_MS, source: `${CATEGORY_LABELS[category] || category} detail` });
  if (isJikanCategory && payload?.data) {
    const normalized = normalizeJikan(payload.data, category);
    return {
      ...normalized,
      source: payload.source || (String(id).startsWith('local-fallback-') ? 'local-fallback' : 'jikan'),
      degraded: Boolean(payload.degraded || String(id).startsWith('local-fallback-'))
    };
  }
  if (category === 'game') {
    const data = payload && typeof payload === 'object' ? payload : {};
    const deals = asArray(data.deals);
    const lowest = data.cheapestPriceEver?.price;
    let storePayload = [];
    try { storePayload = await fetchJson('/api/stores', 'cheapshark:stores'); } catch { storePayload = []; }
    const stores = Array.isArray(storePayload) ? storePayload : [];
    const storeNames = new Map(stores.map((store) => [String(store?.storeID ?? ''), cleanText(store?.storeName, '')]));
    const normalizedDeals = deals.map((deal) => {
      const savingsNumber = Number(deal?.savings);
      return {
        storeId: String(deal?.storeID ?? 'N/A'),
        storeName: storeNames.get(String(deal?.storeID ?? '')) || '',
        price: formatUsd(deal?.price),
        retailPrice: formatUsd(deal?.retailPrice),
        savings: Number.isFinite(savingsNumber) ? `-${Math.round(savingsNumber)}%` : 'N/A'
      };
    });
    const bestDeal = deals[0] || {};
    const base = normalizeGame({ ...bestDeal, gameID: id, title: data?.info?.title, thumb: data?.info?.thumb });
    return {
      ...base,
      subtitle: '', status: 'Penawaran tersedia', genres: [], synopsis: 'Deskripsi game tidak disediakan oleh data CheapShark.',
      extraInfo: [],
      gameTelemetry: { ...base.gameTelemetry, cheapestPriceEver: formatUsd(lowest) },
      gameDeals: normalizedDeals
    };
  }
  if (category === 'buku') return normalizeBookDetail(payload, id);
  const data = payload?.data ?? payload;
  if (category === 'film') return normalizeFilm(data);
  return normalizeJikan(data, category);
}
