# Myhink Nexus

Hub untuk menemukan dan mengelola tujuh kategori media: anime, film/series, game, buku, novel, manga, dan light novel.

## Menjalankan aplikasi

Gunakan Node.js 18+ dan MySQL 8+.

1. Jalankan `npm install`.
2. Buat database dan akun MySQL aplikasi, lalu copy `.env.example` menjadi `.env` dan isi `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, serta `SESSION_SECRET` acak minimal 32 karakter.
3. Terapkan schema: `npm run db:setup`.
4. Opsional untuk admin: isi `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (minimal 12 karakter) di `.env`, jalankan `npm run db:admin`, lalu hapus password admin dari `.env`.
5. Jalankan `npm start`.

Buka `http://localhost:3000`. Endpoint health `/api/health` memeriksa MySQL juga.

## Fitur

- Katalog kategori dan pencarian (per kategori atau semua kategori).
- Data sumber publik dari Jikan v4, TVMaze, Open Library, dan CheapShark.
- Daftar penawaran game, harga, diskon, histori harga CheapShark jika tersedia, dan data store.
- Register/login berbasis cookie sesi server, rating `1.0`–`10.0` dengan langkah `0.5`, catatan, like, saved list, dan riwayat pencarian yang disimpan di MySQL.
- Dashboard akun dan dashboard admin berbasis role; akses admin dicek server-side.
- Cache sementara data katalog tetap di `sessionStorage`; data akun tidak menggunakan `localStorage`.

Password di-hash dengan bcryptjs. Lindungi `.env`, gunakan HTTPS dan rahasia sesi yang kuat saat deploy. Periksa `docs/07-mysql-setup.md` untuk schema, endpoint, dan langkah QA.

## Audit

Jalankan self-audit markup/import:

```sh
node public/js/self-audit.mjs
```

Catatan kebutuhan, desain, QA, dan perubahan ada di `docs/`.
