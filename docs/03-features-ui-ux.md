# 03. Features & UI/UX Specification — Myhink Nexus

## 1. Arah Desain: Futuristic Tech

**Myhink Nexus** dirancang dengan gaya **Futuristic Tech / Cyber-Telemetry HUD** yang tegas, fungsional, dan bebas dari gaya visual generik.

### Aturan Visual Wajib

* **Palet Warna:**
  * Latar utama: `#070b12`
  * Permukaan panel / kartu: `#0c1320` dan `#111b2e`
  * Garis batas presisi: `1px solid #1e2f4d`
  * Aksen utama (Cyber Cyan): `#00f0ff`
  * Aksen diskon / harga promo (Emerald): `#10b981`
  * Aksen rating / skor (Amber): `#f59e0b`
  * Aksen peringatan / hapus / error: `#f43f5e`
* **Bentuk & Tipografi:**
  * Sudut tegas (`6px`–`8px` pada panel/kartu/tombol, `4px` pada badge/tag teknis), menghindari sudut membulat `20px+` yang tampak lembek/generik.
  * Gunakan `font-variant-numeric: tabular-nums` dan font monospace (`ui-monospace, SFMono-Regular, Menlo, monospace`) untuk skor rating, persentase diskon, harga (`$`), dan kode kategori.
  * Tanpa gradien ungu-magenta/biru-ungu mencolok, tanpa *blob* dekoratif, dan setiap elemen visual harus melayani fungsi informasi atau aksi pengguna.

## 2. Komponen & Fitur per Halaman

### A. Navbar Global (`index.html`, `search.html`, `detail.html`)

* Brand mark: `MYHINK // NEXUS` (tautan ke `index.html`).
* Navigasi utama: `KATALOG` (`index.html`) dan `PENCARIAN` (`search.html`).
* Panel akun di sisi kanan:
  * Saat belum login: tombol `LOGIN / REGISTER`.
  * Saat sudah login: badge `@username` + tombol `LOGOUT`.

### B. Modal / Panel Register & Login

* Dua tab mode di dalam modal: **Login** dan **Register**.
* **Register:** input `Username` (minimal 3 karakter, unik), `Email`, dan `Password` (minimal 4 karakter). Validasi input jelas bila kosong, duplikat, atau kurang panjang.
* **Login:** input `Username atau Email` dan `Password`. Validasi jelas jika kredensial tidak cocok.
* Setelah register atau login berhasil, sesi server dengan cookie `HttpOnly` aktif dan UI mengambil ulang profil, rating, like, serta saved melalui API MySQL. Detail endpoint dan setup terdapat di `docs/07-mysql-setup.md`.

### C. Halaman Daftar Konten (`public/index.html`)

* **Header Ringkas:** Judul **Myhink Nexus**, deskripsi singkat 7 kategori media, serta tombol cepat ke `Pencarian` dan `Koleksi / Rating`.
* **Tab 7 Kategori:** `Anime`, `Film / Series`, `Game`, `Buku`, `Novel`, `Manga`, `Light Novel` (dapat di-scroll horizontal di layar kecil).
* **Grid Katalog:**
  * Setiap kartu menampilkan poster (`aspect-ratio: 3 / 4`), badge kategori, judul (maksimal 2 baris), rating/harga, meta singkat, serta tombol aksi `Like` dan `Save`.
  * Khusus kategori `Game`: menampilkan badge diskon (`-XX%`), harga promo vs harga normal, serta skor Steam/Metacritic bila ada.
* **Panel Koleksi & Rating Pengguna:**
  * Menampilkan daftar judul yang di-`Like`, di-`Save`, dan yang sudah diberi `Rating` oleh akun yang sedang login, lengkap dengan tombol hapus/buka detail.
* **Dashboard User/Admin:** `dashboard.html` menampilkan ringkasan data akun tersimpan di MySQL. `admin.html` menyediakan ringkasan agregat dan kontrol daftar akun yang hanya dapat diakses role `admin`; setiap operasi admin diperiksa ulang di server.

### D. Halaman Pencarian (`public/search.html`)

* **Form Pencarian:** Input kata kunci, dropdown pilihan kategori (`Semua Kategori` + 7 kategori spesifik), dan tombol `Cari`.
* **Riwayat Pencarian:** Menampilkan chip kata kunci yang pernah dicari (klik untuk langsung mencari ulang, atau tombol hapus riwayat).
* **Grid Hasil Pencarian:** Menampilkan jumlah hasil dan daftar kartu yang dapat di-like, di-save, atau dibuka detailnya.

### E. Halaman Detail Konten (`public/detail.html?cat=...&id=...`)

* **Tombol Kembali:** Mengarah ke halaman sebelumnya (`history.back()`) dengan fallback ke `/index.html`.
* **Informasi Utama:** Poster besar, badge kategori, status, judul, subjudul, rating sumber API, genre, sinopsis bersih, dan spesifikasi tambahan (`extraInfo`).
* **Panel Rating & Catatan Pengguna:**
  * Pilihan skor `1.0` s.d. `10.0` (step `0.5`) + input catatan pribadi singkat + tombol `Simpan Rating` (dan `Hapus Rating` bila sudah ada).
  * Menampilkan skor yang sudah diberikan user aktif (`Skor Kamu: X.X / 10`).
* **Panel Harga & Store (Khusus Kategori `game`):**
  * Menampilkan harga promo, harga normal, diskon, harga terendah tercatat (`cheapestPriceEver` jika ada), serta daftar/tabel penawaran antar store.

## 3. Standar Responsif Mobile

* **Desktop (`> 768px`):** Grid katalog multi-kolom (`minmax(205px, 1fr)`), detail 2 kolom (poster di kiri, info & rating di kanan).
* **Tablet & Mobile (`<= 768px`):** Grid katalog 2 kolom rapi, form pencarian bertumpuk vertikal (`100%` lebar), detail 1 kolom, tab kategori dapat digeser horizontal dengan nyaman.
* **Layar Sangat Sempit (`<= 420px`):** Grid katalog 1 kolom penuh agar poster, harga game, dan tombol `Like`/`Save` mudah di-tap tanpa berdesakan.