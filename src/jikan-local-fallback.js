const CATEGORY_NAMES = Object.freeze({ anime: 'Anime', manga: 'Manga', novel: 'Novel', ln: 'Light Novel' });
const CATEGORY_FALLBACK_TEXTS = Object.freeze({
  anime: { title: 'Katalog Anime', synopsis: 'Katalog sumber anime sedang tidak tersedia sementara. Coba lagi setelah koneksi pulih.', status: 'Sumber Jikan tidak dapat dijangkau' },
  manga: { title: 'Katalog Manga', synopsis: 'Katalog sumber manga sedang tidak tersedia sementara. Coba lagi setelah koneksi pulih.', status: 'Sumber Jikan tidak dapat dijangkau' },
  novel: { title: 'Katalog Novel', synopsis: 'Katalog sumber novel sedang tidak tersedia sementara. Coba lagi setelah koneksi pulih.', status: 'Sumber Jikan tidak dapat dijangkau' },
  ln: { title: 'Katalog Light Novel', synopsis: 'Katalog sumber light novel sedang tidak tersedia sementara. Coba lagi setelah koneksi pulih.', status: 'Sumber Jikan tidak dapat dijangkau' },
});

export function createJikanFallback(category, query = '') {
  const label = CATEGORY_NAMES[category];
  if (!label) return { data: [], pagination: { has_next_page: false }, source: 'local-fallback', degraded: true };
  const fallback = CATEGORY_FALLBACK_TEXTS[category];
  const title = fallback.title;
  const needle = String(query || '').trim().toLocaleLowerCase();
  let data = [];
  if (!needle || title.toLocaleLowerCase().includes(needle)) {
    data = [{
      mal_id: `local-fallback-${category}`,
      title,
      title_english: '',
      type: 'Catalog status',
      score: null,
      status: fallback.status,
      synopsis: fallback.synopsis,
      genres: [],
      images: { jpg: { image_url: '' } }
    }];
  }
  return { data, pagination: { has_next_page: false }, source: 'local-fallback', degraded: true };
}

export function getJikanFallbackDetail(category, id) {
  const normalizedId = String(id ?? '').trim();
  if (!Object.hasOwn(CATEGORY_NAMES, category) || normalizedId !== `local-fallback-${category}`) return null;
  const fallback = createJikanFallback(category);
  const entry = fallback.data.find((item) => item.mal_id === normalizedId);
  if (!entry) return null;
  return {
    ...entry,
    mal_id: normalizedId,
    isLocalFallback: true,
    source: 'local-fallback',
    degraded: true
  };
}
