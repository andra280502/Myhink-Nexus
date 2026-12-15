# 01. Project Requirements — Myhink Nexus

## 1. Identitas & Tujuan Proyek

**Myhink Nexus** adalah aplikasi web frontend berbasis **Node.js (Express)** untuk Tugas Akhir mata kuliah Pemrograman Web dengan batas pengumpulan **Selasa, 15 Desember 2026 pukul 12.00 WIB**.

Aplikasi ini menyatukan **7 kategori media** ke dalam satu hub terpadu:

1. **Anime** (`anime`)
2. **Film / Series** (`film`)
3. **Game** (`game`) — dilengkapi informasi diskon, harga promo/normal, dan daftar penawaran store ala SteamDB
4. **Buku** (`buku`)
5. **Novel** (`novel`)
6. **Manga** (`manga`)
7. **Light Novel** (`ln`)

Selain katalog dan pencarian, pengguna dapat **mendaftar (register) & login akun**, memberi **rating dan catatan pribadi** pada judul, me-**like**, menyimpan ke **library/koleksi**, serta melihat **riwayat pencarian**. Data akun persisten dan dashboard disimpan di MySQL; autentikasi memakai sesi server.

## 2. Ketentuan Wajib Tugas Akhir

* **Frontend & Backend Node.js:** Menggunakan Node.js + Express (`server.js`) untuk melayani file statis `public/`, endpoint pendukung/proxy dan endpoint akun/dashboard; memakai MySQL (`mysql2/promise`) untuk data persisten. Antarmuka menggunakan HTML5, CSS3, dan Vanilla JavaScript (ES6+).
* **Pemanfaatan Web API Publik:** Mengintegrasikan Public Web API eksternal tanpa API key berbayar agar langsung dapat dijalankan dan diuji.
* **Tiga Halaman Utama:**
  * `public/index.html` — Halaman daftar konten per kategori, ringkasan diskon game, serta panel akun, rating, like, dan koleksi pengguna.
  * `public/search.html` — Halaman pencarian konten per kategori atau lintas kategori beserta riwayat pencarian.
  * `public/detail.html` — Halaman detail konten, panel harga & daftar store (khusus kategori Game), form rating & catatan pengguna, tombol like & simpan, serta navigasi kembali.
* **Repository GitHub:** Seluruh source code (kecuali `node_modules/`) diunggah ke repository GitHub publik lengkap dengan `README.md` dan folder `docs/`.
* **Video Demonstrasi Singkat:** Diunggah ke YouTube (boleh YouTube Shorts) atau TikTok yang menjelaskan proyek frontend **Myhink Nexus**, dengan **link repository GitHub pada deskripsi video**.
* **Pengumpulan:** Link video dikirimkan melalui Google Form sebelum **Selasa, 15 Desember 2026 pukul 12.00 WIB**.

## 3. Kebutuhan Fungsional (Functional Requirements)

* **FR-01 (Katalog 7 Kategori):** Pengguna dapat memilih tab kategori `anime`, `film`, `game`, `buku`, `novel`, `manga`, dan `ln` untuk memuat daftar konten secara dinamis.
* **FR-02 (Register & Login Pengguna dengan MySQL):**
  * Pengguna dapat mendaftar akun baru (`username`, `email`, `password`).
  * Pengguna dapat login menggunakan `username` atau `email` beserta `password`.
  * Pengguna dapat melihat status sesi aktif di navbar dan melakukan `logout` atau berganti akun.
* **FR-03 (Rating & Catatan Judul):**
  * Pengguna yang sudah login dapat memberikan atau memperbarui nilai rating (`1.0` hingga `10.0`, kelipatan `0.5`) serta catatan singkat per judul.
  * Rating pengguna tersimpan per `userId` dan `uid` (`kategori:id`), serta tampil pada halaman detail dan ringkasan koleksi pengguna.
* **FR-04 (Like & Koleksi/Library):**
  * Pengguna dapat me-like dan menyimpan judul ke koleksi pribadinya.
  * Jika belum login saat mencoba memberi rating/like/simpan, sistem membuka modal/form login atau register dengan pesan yang jelas.
* **FR-05 (Intelijen Harga & Diskon Game Ala SteamDB):**
  * Pada kategori `game`, item menampilkan persentase diskon (`-XX%`), harga promo (`$`), harga normal (`$`), serta skor Steam/Metacritic jika tersedia.
  * Pada halaman detail `game`, pengguna melihat ringkasan harga (`cheapestPriceEver` bila ada) dan daftar penawaran dari berbagai store (`storeID`, harga promo, harga retail, dan persentase hemat).
* **FR-07 (Dashboard User & Admin):** User yang login dapat melihat ringkasan rating/like/saved/history miliknya sendiri; role admin dapat melihat metrik agregat dan mengelola akun melalui endpoint terproteksi.

* **FR-06 (Pencarian & Riwayat Pencarian):**
  * Pengguna dapat mencari judul berdasarkan kata kunci pada satu kategori atau seluruh kategori (`all`).
  * Kata kunci pencarian tersimpan dalam riwayat pencarian (`history`) dan dapat diklik ulang atau dihapus.

## 4. Kebutuhan Non-Fungsional & Kebijakan Zero Mistake / Zero Error

* **NFR-01 (Responsif Mobile):** Tampilan harus nyaman digunakan di layar ponsel (`<= 768px` dan `<= 420px`), tablet, dan desktop tanpa *overflow* horizontal yang merusak tata letak.
* **NFR-02 (Desain Futuristic Tech):** Menggunakan tampilan *dark technical HUD* yang tajam, presisi, berjarak jelas, dan konsisten, tanpa gaya visual generik (gradien ungu/magenta norak, *blob* dekoratif, sudut membulat berlebihan).
* **NFR-03 (Keamanan Data):** Password di-hash server-side dengan bcryptjs; query database memakai parameterized statements; session cookie HttpOnly; rahasia database/session hanya di `.env` yang tidak di-commit.
* **NFR-04 (Zero Mistake / Zero Error):**
  * Setiap ID elemen HTML, nama fungsi/modul JS, dan endpoint harus konsisten tanpa typo.
  * Setiap pemanggilan API wajib memiliki penanganan `try/catch`, status *loading*, *empty state*, dan *error state* yang aman.
  * Dilarang mengarang data harga historis, rating, atau statistik yang tidak berasal dari respons API; gunakan `N/A` atau fallback yang jujur bila data tidak ada.