# 06. QA Testing, GitHub Upload & Video Demo Guide — Myhink Nexus

Panduan praktis ini disusun agar proses pengujian (QA), unggah ke GitHub, dan perekaman video singkat berjalan lancar sebelum batas akhir **Selasa, 15 Desember 2026 pukul 12.00 WIB**.

## 1. Menjalankan Aplikasi di Lokal

1. Buka terminal di folder proyek `myhink-nexus`.
2. Jalankan instalasi dependensi:

   ```bash
   npm install
   ```
3. Salin `.env.example` menjadi `.env`, isi kredensial MySQL lokal serta `SESSION_SECRET` rahasia.
4. Buat database/akun aplikasi MySQL, lalu terapkan skema dengan `npm run db:setup`.
5. Opsional: atur `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` di `.env`, lalu jalankan `npm run db:admin` untuk membuat admin. Jangan commit `.env`.
6. Jalankan server:

   ```bash
   npm start
   ```
7. Buka browser ke `http://localhost:3000`.

## 2. Checklist Pengujian QA (Zero Mistake / Zero Error)

* \[ \] **Server, MySQL & Health Check:** MySQL hidup, schema sudah diterapkan; `npm start` berjalan dan `/api/health` mengembalikan `ok: true` serta `database: "connected"`.
* \[ \] **7 Kategori Katalog (`index.html`):** Klik satu per satu tab `Anime`, `Film / Series`, `Game`, `Buku`, `Novel`, `Manga`, dan `Light Novel`. Pastikan kartu tampil dan tidak ada error di Console browser.
* \[ \] **Fitur Game Ala SteamDB:** Pada kategori `Game` dan halaman detail game, pastikan informasi diskon, harga promo/normal, atau daftar penawaran store tampil rapi tanpa angka yang ngawur.
* \[ \] **Register & Login:** Uji daftar akun baru, logout, lalu login kembali; uji identifier username/email, input invalid, password salah dan duplicate account. Periksa Network bahwa hash tidak pernah dikirim ke browser.
* \[ \] **Rating, Like & Saved:** Simpan rating + catatan, like dan save, logout/login atau reload; data harus kembali dari MySQL dashboard API.
* \[ \] **Dashboard:** Uji `/dashboard.html` untuk user dan `/admin.html` untuk user biasa (403) serta admin. Uji promosi role dan delete akun dengan admin.
* \[ \] **Pencarian & Riwayat:** Cari judul di `search.html` (baik kategori spesifik maupun `Semua Kategori`), pastikan riwayat pencarian muncul dan bisa diklik ulang.
* \[ \] **Responsif Mobile:** Uji lebar layar `375px` (HP) dan `390px` di DevTools/HP—pastikan tidak ada *horizontal overflow* yang merusak layout.

## 3. Checklist Repository GitHub

* Pastikan terdapat file `.gitignore` yang mengabaikan `node_modules/`.
* Pastikan seluruh folder (`docs/`, `public/`, `server.js`, `package.json`, `README.md`) sudah di-commit dan di-push ke repository GitHub publik.
* Salin URL repository GitHub untuk dicantumkan pada deskripsi video.

## 4. Panduan Video Singkat (YouTube Shorts / TikTok)

* **Durasi:** Sekitar 60–90 detik, jelas, dan to-the-point.
* **Alur Singkat:**
  1. Perkenalkan proyek **Myhink Nexus** (web frontend berbasis Node.js untuk 7 kategori media: Film/Series, Anime, Game, Buku, Novel, Manga, Light Novel).
  2. Tunjukkan fitur register/login, beri rating & simpan ke koleksi, serta fitur diskon/harga game ala SteamDB.
  3. Tunjukkan pencarian, halaman detail, dan tampilan responsif mobile.
  4. Sebutkan bahwa link repository GitHub tersedia di deskripsi video, lalu kirimkan link video ke Google Form sebelum **Selasa, 15 Desember 2026 pukul 12.00 WIB**.