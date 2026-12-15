# 05. Changelog, Feature Audit & Completion Log — Myhink Nexus

## 1. Format Entri Wajib

Setiap iterasi pekerjaan wajib dicatat dengan struktur berikut:

```markdown
### [YYYY-MM-DD HH:MM WIB] — Judul Iterasi
- **Status:** DONE | IN_PROGRESS | VERIFIED
- **Hasil Selesai:** ...
- **Perubahan (Changed):** ...
- **Fitur Baru (Added):** ...
- **Fitur Dihapus (Deleted):** ...
- **QA & Error Check (Zero Mistake / Zero Error):** ...
```

## 2. Riwayat Perubahan

### \[2026-12-14 23:25 WIB\] — Penyatuan & Pelengkapan Dokumen Inti `docs/` (Myhink Nexus)

* **Status:** DONE
* **Hasil Selesai:**
  * Menyatukan dan melengkapi `docs/01-REQUIREMENTS.md`, `docs/02-ARCHITECTURE-SPEC.md`, `docs/03-FEATURES-UI-UX.md`, `docs/05-CHANGELOG-AUDIT.md`, dan `docs/06-QA-GITHUB-VIDEO-GUIDE.md` dalam format siap salin untuk proyek **Myhink Nexus**.
* **Perubahan (Changed):**
  * Mengonsolidasikan spesifikasi kebutuhan, arsitektur, kontrak API, UI/UX *futuristic tech*, log audit, serta panduan QA/GitHub/video ke dalam file utama ber nomor urut agar tidak tumpang tindih atau membingungkan saat implementasi.
  * Mengunci penyimpanan akun (register & login), rating (`1.0–10.0` + catatan), like, saved list, dan riwayat pencarian pada `localStorage` dengan prefix `myhink_nexus_v1_`.
* **Fitur Baru (Added):**
  * Spesifikasi lengkap sistem register/login user, rating judul & catatan pribadi, pelacakan harga/diskon/store game ala SteamDB, dan kebijakan *Zero Mistake / Zero Error*.
* **Fitur Dihapus (Deleted):**
  * Ketergantungan pada file dokumentasi pecahan yang duplikat/tidak terurut serta istilah generik yang tidak sesuai identitas **Myhink Nexus**.
* **QA & Error Check (Zero Mistake / Zero Error):**
  * Seluruh nama kategori (`anime`, `film`, `game`, `buku`, `novel`, `manga`, `ln`), endpoint API, skema JSON, dan prefix `myhink_nexus_v1_` telah diperiksa silang antar dokumen (`No mistake / no error` pada dokumentasi).

### [2026-12-14] — Pembuatan antarmuka Myhink Nexus
- **Status:** DONE (stylesheet dan markup tiga halaman dibuat; integrasi runtime belum dapat diverifikasi karena file JavaScript kontrak tidak ada di workspace).
- **DONE:** Membuat `public/css/style.css`, `public/index.html`, `public/search.html`, dan `public/detail.html` dengan navigasi, struktur katalog/pencarian/detail, panel koleksi, form akun/rating, dan panel harga/store game.
- **CHANGED:** Memperbarui changelog ini untuk mencatat hasil implementasi dan batas verifikasi.
- **ADDED:** Tema dark technical sesuai token desain; layout responsif desktop, tablet, mobile (<= 768px dan <= 420px); tujuh kategori; markup pencarian/riwayat; panel like/saved/rating; modal login/register; detail, rating/catatan, dan tabel penawaran game; setiap halaman menggunakan `<script type="module">` untuk mengimpor namespace `api` dari `./js/api.js` dan namespace `authRating` dari `./js/auth-rating.js`.
- **DELETED:** Tidak ada.
- **QA & Error Check:** Dokumentasi `docs/01-requirements.md` sampai `docs/06-qa-github-video-guide.md` telah dibaca. Pemeriksaan workspace menunjukkan `server.js`, `public/js/api.js`, dan `public/js/auth-rating.js` tidak tersedia. Karena itu nama ekspor bernama yang benar dan pencocokan ID terhadap pemanggil JavaScript tidak dapat diperiksa; tidak dibuat nama ekspor atau endpoint tebakan. Pemeriksaan statis memastikan tiap halaman punya kedua deklarasi import dan tidak memiliki ID HTML duplikat. Fungsi runtime (fetch/error state, login/register/logout, rating, like, saved, history, serta fallback gambar) dan pengujian browser belum dapat diverifikasi tanpa modul JS tersebut.


### [2026-12-14] — Full Build frontend & backend Myhink Nexus
- **Status:** DONE (implementasi lengkap dan self-audit statis/runtime lokal lulus; verifikasi API pihak ketiga langsung bergantung ketersediaan jaringan dan layanan eksternal).
- **DONE:** Menyelesaikan `package.json`, `server.js`, `public/js/api.js`, `public/js/auth-rating.js`, `public/js/app.js`, `public/js/search.js`, `public/js/detail.js`, stylesheet dan tiga halaman; menyertakan lockfile hasil instalasi dependency.
- **CHANGED:** Menghubungkan halaman HTML ke entry point ES module yang sesuai (`app.js`, `search.js`, `detail.js`) dan memperbaiki panel penawaran agar memakai nama store dari data CheapShark `/api/stores` saat tersedia.
- **ADDED:** Express static server, `/api/health`, proxy/cache CheapShark untuk deals, pencarian judul, detail game, dan daftar store; normalizer untuk tujuh kategori beserta cache sessionStorage, pembersihan teks, timeout/error handling dan `Promise.allSettled()` lintas kategori; akun/register/login/logout, hash password, rating + catatan, like/saved/history dengan key `myhink_nexus_v1_`; halaman katalog, pencarian, detail dan panel harga game. Ditambahkan `README.md` dan `.gitignore`.
- **DELETED:** Tidak ada.
- **QA & Error Check:** Seluruh dokumen `docs/01-requirements.md`–`docs/06-qa-github-video-guide.md` dibaca. Self-audit memastikan setiap ID HTML unik, seluruh referensi `getElementById` literal tersedia, semua import relatif ditemukan dan nama import cocok dengan ekspor modul; `node --check` lulus untuk seluruh JavaScript. Uji browser dengan fixture lokal melewati katalog, ketujuh tab kategori, pencarian, detail (19 opsi rating) dan panel harga game tanpa console error/request gagal; self-test akun memverifikasi register, login/logout, rating, like, saved list, dan riwayat. Express menyajikan `/index.html` dengan HTTP 200 dan `/api/health` memberi `ok: true`; validasi parameter `/api/games` juga diuji. Koneksi real ke API pihak ketiga tidak diklaim teruji.


### [2026-12-14] — Diagnostik bootstrap admin `.env`
- **Status:** CHANGED (pemuatan `.env` dibuat eksplisit; validasi dibuat lebih informatif).
- **DONE:** Memperbaiki `scripts/create-admin.js` agar memilih `.env` dari root proyek (tidak bergantung current working directory), membaca nilai `.env` secara eksplisit dan membedakan validation errors per field. Nilai yang diberikan khusus untuk `.env` bootstrap mengalahkan variabel warisan shell; password tidak pernah dicetak atau di-trim.
- **CHANGED:** Validasi email diganti dari regex source yang gagal karena escaping `\s` yang tidak cocok dengan JS regex ke pemeriksaan format domain/whitespace, beserta batas password bcrypt 12–72 karakter.
- **ADDED:** `.env.example` menyediakan key admin opsional kosong dan mengingatkan untuk menggunakan password private.
- **DELETED:** Tidak ada.
- **QA & Error Check:** `node --check scripts/create-admin.js` lulus. Parsing `.env` pada workspace ini menunjukkan username/email terbaca dan format email lolos, tetapi password yang ada berukuran 11 karakter sehingga belum memenuhi batas minimal 12; nilainya sengaja tidak dicatat/dicetak. Skrip admin belum berhasil diuji sampai tahap MySQL karena validasi password menghentikan proses. Koreksi `ADMIN_PASSWORD` di file lokal, lalu jalankan `npm run db:admin`; jangan membagikan atau commit kredensial.


### [2026-12-14] — Beranda katalog fokus, dashboard koleksi dan timeout anime
- **Status:** CHANGED (perubahan statis lulus; browser runtime tidak diverifikasi karena server lokal tidak berjalan saat uji).
- **DONE:** Menghapus blok koleksi tiga panel dari `public/index.html`; tombol `Koleksi saya` mengarah ke dashboard bila sudah login dan membuka modal login dengan redirect ke dashboard setelah autentikasi bila belum login. Dashboard koleksi di `public/dashboard.html`/`public/js/dashboard.js` tidak diubah.
- **CHANGED:** Membersihkan `public/js/app.js` dari fungsi render panel Disukai/Disimpan/Rating serta import tak terpakai. Anime populer sekarang memakai `/api/anime/popular` sebagai proxy server dengan 40 detik timeout upstream, cache fresh 5 menit dan fallback stale hingga 6 jam; fetch client diberi timeout hingga 50 detik. Anime detail juga memakai proxy Jikan, dengan pesan timeout/error yang menyebut sumber dan status.
- **ADDED:** Endpoint `/api/anime/detail/:id`, indikator cache upstream, serta QA script `public/js/timeout-qa.mjs`.
- **DELETED:** Markup/listener/render logic koleksi beranda; data tersebut tetap ada dan dirender pada dashboard user.
- **QA & Error Check:** `node --check public/js/app.js`, `public/js/api.js`, dan `server.js` lulus; `node public/js/self-audit.mjs` lulus untuk lima halaman (tanpa ID duplikat, referensi ID hilang, atau import relatif tak ditemukan). QA browser gagal berjalan karena `http://localhost:3000` menolak koneksi (server tidak aktif), sehingga alur login redirect, render dashboard MySQL, dan respons proxy Jikan perlu diuji manual setelah server serta DB siap.


### [2026-12-15] — Perbaikan audit impeccable UI / accessibility
- **Status:** DONE (pemindaian file bersih; URL live belum dapat dipindai karena server tidak berjalan).
- **DONE:** Menaikkan teks metadata fungsional, label, tabel, tombol/badge dan konten detail ke ukuran baca 11–15px atau lebih; sinopsis/subjudul detail 15px. Poster detail kini memiliki SVG placeholder non-kosong sejak markup awal dan fallback JS tetap aktif.
- **CHANGED:** Mengintegrasikan konteks role admin dan sinkronisasi MySQL ke dalam kalimat deskripsi pada hero admin/dashboard; menghapus kicker eyebrow chip terpisah di atas judul.
- **ADDED:** `public/js/a11y-self-audit.mjs` untuk mengecek atribut `src` gambar detail dan floor teks sinopsis/tabel.
- **DELETED:** Tidak ada.
- **QA & Error Check:** `npx impeccable detect public/admin.html public/dashboard.html public/detail.html --json` dan scan `public/css/style.css --json` keduanya menghasilkan `[]`. `node --check` lulus untuk `admin.js`, `dashboard.js`, `detail.js`, dan skrip audit; self-audit DOM ID/import lulus seluruh lima halaman; a11y self-audit melaporkan `failures: []`. Scan tiga URL `http://localhost:3000/...` tidak dapat dilakukan karena koneksi ditolak (server lokal tidak berjalan); live visual QA/browser tidak diklaim selesai.


### [2026-12-15] — Optimasi proxy/cache Jikan & katalog
- **Status:** DONE (sintaks, self-audit, cache browser dan proxy/stale fallback terverifikasi dengan fixture).
- **DONE:** Semua daftar anime, manga, novel, light novel serta detail kategori tersebut dialihkan ke `/api/jikan/catalog` dan `/api/jikan/detail/:category/:id`; tidak ada URL `api.jikan.moe` tersisa di `public/js/api.js`.
- **CHANGED:** Timeout upstream Jikan ditetapkan 8 detik; cache server fresh 5 menit + stale fallback 6 jam, request identik digabung (in-flight dedupe), antrean membatasi rate, cache dibatasi 250 keys, respons menandai hit/miss/stale. Client kini memakai Map + sessionStorage TTL 5 menit dan dedupe inflight, meneruskan error proxy yang spesifik, serta memakai timeout 12 detik untuk Jikan. App memprefetch saat hover/focus tab tanpa menunda katalog awal dan menampilkan status sumber/error yang jelas.
- **ADDED:** Endpoint Jikan proxy generik kategori anime/novel/manga/ln beserta guard kategori dan ID; ekspor `prefetchCatalog(category)`.
- **DELETED:** Ketergantungan fetch langsung browser ke Jikan dan antrian rate Jikan duplikat di client.
- **QA & Error Check:** `node --check server.js`, `public/js/api.js`, `public/js/app.js` lulus; self-audit ID/import halaman lulus. Uji modul API memakai mocked fetch menunjukkan dua pemuatan kategori menghasilkan satu request dan URL proxy saja. Uji HTTP lokal memakai fake upstream membuktikan respons fresh `200`, cache `hit`, stale fallback `200` saat upstream offline, serta invalid-category `400`; dilakukan tanpa memerlukan DB/upstream eksternal. Fetch Jikan real dan UI live belum diklaim terverifikasi.


### [2026-12-15] — Penyelarasan route katalog populer Jikan
- **Status:** CHANGED (route eksplisit dan smoke test mock lulus; real upstream Jikan timeout di environment ini).
- **DONE:** Menambahkan `GET /api/anime/popular`, `/api/manga/popular`, `/api/novel/popular`, `/api/lightnovel/popular` dan alias `/api/ln/popular`, semuanya memakai handler proxy/cache `handleJikanCatalog` dan `sendJikanResponse` yang sama. Query `limit` diteruskan dengan clamp aman 1–25, `type` divalidasi/dipetakan ke tipe Jikan, dan query search tetap memakai `/api/jikan/catalog`.
- **CHANGED:** `public/js/api.js` memakai path populer eksplisit untuk anime/manga/novel/light novel dan tetap memakai path proxy generik untuk pencarian. Cache server 5m/stale 6h, timeout 8s, dedupe dan rate-limit tetap digunakan.
- **ADDED:** `scripts/popular-routes-smoke.mjs` untuk memverifikasi response serta forwarding upstream dengan fixture Jikan lokal.
- **DELETED:** Tidak ada; `/api/jikan/catalog` dipertahankan untuk kompatibilitas.
- **QA & Error Check:** `node --check server.js`, `public/js/api.js`, `public/js/app.js` lulus. Smoke test route Express dengan mock upstream: anime, manga, novel, light novel menghasilkan HTTP 200, `limit` dan `type` sampai ke URL upstream sesuai harapan; type yang tidak cocok menghasilkan 400. Request GET real ke `/api/anime/popular?limit=3` dan `/api/manga/popular?type=manga&limit=3` saat server lokal berjalan mencapai handler, tetapi keduanya merespons 502 dengan pesan timeout upstream Jikan 8 detik (bukan 404). Hal ini mengonfirmasi path tidak lagi missing; akses Jikan real dari environment ini sedang timeout dan perlu dicoba dari jaringan yang dapat menjangkau Jikan.

### [2026-12-15] — Circuit breaker Jikan dan fallback terverifikasi
- **Status:** DONE (node syntax checks dan smoke test memakai upstream mock lulus).
- **DONE:** Semua fetch daftar, pencarian, prefetch tab kategori dan detail Jikan dari browser menggunakan endpoint relatif `/api/...`; audit `public/js/api.js` dan `public/js/app.js` menemukan nol referensi ke `api.jikan.moe`. Host upstream hanya digunakan server-side.
- **CHANGED:** Proxy menetapkan cooldown upstream selama 45 detik setelah timeout 8 detik atau error koneksi/transien termasuk `ETIMEDOUT`, `ECONNREFUSED`, HTTP 429/502/5xx. Selama cooldown tidak dijadwalkan fetch upstream baru; `jikanJson` segera memilih stale cache (maksimal 6 jam) lalu fallback lokal. Cache fresh 5 menit, deduplikasi in-flight dan laju minimal 400ms antar request tetap berjalan.
- **ADDED:** Fallback terstruktur per anime, manga, novel dan lightnovel mengembalikan HTTP 200 dengan `source: 'local-fallback'`, `degraded: true`, data array dan pagination saat cache belum tersedia. Uji smoke kini mensimulasikan AbortError timeout, memeriksa metadata fallback, dan memastikan request populer berikutnya tidak memicu upstream saat cooldown aktif.
- **DELETED:** Tidak ada.
- **QA & Error Check:** Lulus `node --check server.js`, `public/js/api.js`, `public/js/app.js`, `src/jikan-local-fallback.js`, `scripts/popular-routes-smoke.mjs` dan `node scripts/popular-routes-smoke.mjs` (exit code 0). Smoke mencakup route populer keempat kategori, forwarding query, validasi type, kegagalan timeout tanpa cache dan cooldown; tidak menguji koneksi Jikan real. Pemindaian client JS memastikan tidak ada pemanggilan langsung ke host Jikan.

### [2026-12-15] — Detail fallback lokal Jikan
- **Status:** DONE (syntax checks, smoke test HTTP dengan upstream mock, serta pemeriksaan browser pada halaman detail fallback anime dan novel lulus).
- **DONE:** Detail item dengan ID `local-fallback-<kategori>` kini dilayani langsung dari fallback terstruktur server-side. Detail anime, manga, novel, dan light novel mengembalikan objek `data` dengan bentuk item Jikan, serta metadata `source: 'local-fallback'`, `degraded: true`, dan `isLocalFallback: true`; ID kategori yang tidak cocok dikembalikan sebagai 404, bukan diteruskan ke Jikan.
- **CHANGED:** `public/js/api.js` menormalisasi objek detail Jikan dari `payload.data` untuk semua kategori Jikan dan mempertahankan metadata status fallback di hasil item. `public/js/detail.js` menampilkan status informatif ketika detail berasal dari fallback lokal.
- **ADDED:** Smoke test fallback mencakup GET detail lokal anime dan novel sesudah katalog memulangkan fallback, memeriksa HTTP 200, header sumber, ID dan metadata.
- **DELETED:** Tidak ada.
- **QA & Error Check:** `node --check` lulus untuk `server.js`, `public/js/api.js`, `public/js/detail.js`, `src/jikan-local-fallback.js`, dan `scripts/jikan-fallback-smoke.mjs`. `node scripts/jikan-fallback-smoke.mjs` dan `node scripts/popular-routes-smoke.mjs` lulus dengan upstream mock (exit code 0). Halaman `detail.html?cat=anime&id=local-fallback-anime` dan `detail.html?cat=novel&id=local-fallback-novel` dibuka di browser: HTTP 200, banner fallback tampil, tanpa console errors maupun request gagal. `self-audit` seluruh halaman tidak menemukan duplicate/missing ID atau unresolved import; a11y audit menghasilkan `failures: []`. Koneksi ke upstream Jikan real tidak diuji.
