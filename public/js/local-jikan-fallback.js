const FALLBACK_DATA = Object.freeze({
  anime: [
    { mal_id: 5114, title: 'Fullmetal Alchemist: Brotherhood', title_english: 'Fullmetal Alchemist: Brotherhood', type: 'TV', score: 9.1, status: 'Finished Airing', episodes: 64, synopsis: 'Data daftar anime dari Jikan sementara tidak tersedia.', genres: [{ name: 'Action' }, { name: 'Adventure' }], images: { jpg: { image_url: '' } } },
    { mal_id: 38524, title: 'Shingeki no Kyojin Season 3 Part 2', title_english: 'Attack on Titan Season 3 Part 2', type: 'TV', score: 9.0, status: 'Finished Airing', episodes: 10, synopsis: 'Data daftar anime dari Jikan sementara tidak tersedia.', genres: [{ name: 'Action' }, { name: 'Drama' }], images: { jpg: { image_url: '' } } }
  ],
  manga: [
    { mal_id: 2, title: 'Berserk', type: 'Manga', score: 9.5, status: 'Publishing', synopsis: 'Data daftar manga dari Jikan sementara tidak tersedia.', genres: [{ name: 'Action' }, { name: 'Drama' }], images: { jpg: { image_url: '' } } },
    { mal_id: 13, title: 'One Piece', type: 'Manga', score: 9.2, status: 'Publishing', synopsis: 'Data daftar manga dari Jikan sementara tidak tersedia.', genres: [{ name: 'Adventure' }, { name: 'Fantasy' }], images: { jpg: { image_url: '' } } }
  ],
  novel: [
    { mal_id: 875, title: 'Hyouka', type: 'Novel', score: 8.1, status: 'Publishing', synopsis: 'Data daftar novel dari Jikan sementara tidak tersedia.', genres: [{ name: 'Mystery' }, { name: 'Slice of Life' }], images: { jpg: { image_url: '' } } },
    { mal_id: 558, title: 'Another', type: 'Novel', score: 7.8, status: 'Finished', synopsis: 'Data daftar novel dari Jikan sementara tidak tersedia.', genres: [{ name: 'Horror' }, { name: 'Mystery' }], images: { jpg: { image_url: '' } } }
  ],
  ln: [
    { mal_id: 30013, title: 'Re:Zero kara Hajimeru Isekai Seikatsu', type: 'Light Novel', score: 8.7, status: 'Publishing', synopsis: 'Data daftar light novel dari Jikan sementara tidak tersedia.', genres: [{ name: 'Drama' }, { name: 'Fantasy' }], images: { jpg: { image_url: '' } } },
    { mal_id: 77203, title: '86', type: 'Light Novel', score: 8.6, status: 'Finished', synopsis: 'Data daftar light novel dari Jikan sementara tidak tersedia.', genres: [{ name: 'Action' }, { name: 'Drama' }], images: { jpg: { image_url: '' } } }
  ]
});

export function getJikanLocalFallback(category, query = '') {
  let rows = JSON.parse(JSON.stringify(FALLBACK_DATA[category] || []));
  const needle = String(query ?? '').trim().toLocaleLowerCase();
  if (needle) rows = rows.filter((row) => `${row.title} ${row.title_english || ''}`.toLocaleLowerCase().includes(needle));
  return { data: rows, pagination: { has_next_page: false }, source: 'local-fallback', degraded: true };
}
