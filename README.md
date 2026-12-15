# Myhink Nexus

**Myhink Nexus** adalah aplikasi web untuk menemukan, menilai, menyimpan, dan mengelola media dari tujuh kategori dalam satu tempat:

**Anime · Film & Series · Game · Buku · Novel · Manga · Light Novel**

Aplikasi dibangun dengan Node.js, Express, MySQL, dan JavaScript murni. Seluruh data akun disimpan di server dengan autentikasi berbasis cookie sesi.

## Tampilan

| Beranda | Detail |
|---|---|
| ![Nexus QA](public/nexus-qa.png) | ![Detail QA](public/detail-qa.png) |

## Fitur Utama

- Pencarian lintas kategori atau dalam kategori tertentu
- Normalisasi hasil dari Jikan, TVMaze, Open Library, dan CheapShark
- Informasi detail, daftar penawaran game, diskon, harga terendah, dan store
- Registrasi dan login dengan cookie sesi `HttpOnly`
- Rating `1.0`–`10.0` dengan interval `0.5` serta catatan pribadi
- Koleksi like dan saved list
- Riwayat pencarian yang tersimpan di MySQL
- Dashboard akun dan dashboard admin berbasis role
- Cache katalog sementara di `sessionStorage`
- Password di-hash dengan bcryptjs
- Pencarian, role, dan pengelolaan data dilindungi secara server-side

## Teknologi

| Bagian | Teknologi |
|---|---|
| Backend | Node.js, Express |
| Database | MySQL 8+, mysql2 |
| Sesi | express-session, express-mysql-session |
| Frontend | HTML5, CSS3, JavaScript ES Modules |
| Keamanan | bcryptjs, cookie HttpOnly, parameterized SQL |
| Sumber data | Jikan v4, TVMaze, Open Library, CheapShark |

## Persyaratan

- Node.js 18 atau lebih baru
- MySQL 8 atau lebih baru
- npm

## Instalasi & Menjalankan

### 1. Instal dependensi

```bash
npm install
```

### 2. Konfigurasi lingkungan

Salin contoh konfigurasi:

```bash
cp .env.example .env
```

Isi nilai database dan rahasia sesi di `.env`:

```dotenv
NODE_ENV=development
PORT=3000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=myhink_nexus

SESSION_SECRET=isi-dengan-rahasia-acak-minimal-32-karakter
BCRYPT_ROUNDS=12
```

> Jangan commit `.env`. Gunakan kredensial database aplikasi, bukan kredensial administrator MySQL.

### 3. Terapkan skema database

```bash
npm run db:setup
```

### 4. Buat akun admin

Opsional. Isi nilai berikut sementara di `.env`:

```dotenv
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=password-minimal-12-karakter
```

Kemudian jalankan:

```bash
npm run db:admin
```

Setelah berhasil, hapus `ADMIN_PASSWORD` dari `.env`.

### 5. Jalankan aplikasi

```bash
npm start
```

Buka `http://localhost:3000`.

## Pemeriksaan Status

Endpoint kesehatan tersedia di:

```text
http://localhost:3000/api/health
```

Endpoint tersebut memeriksa konektivitas ke MySQL.

## Struktur Direktori

```text
Myhink HUB/
├── public/
│   ├── *.html                # Halaman index, pencarian, detail, dashboard, admin
│   ├── css/style.css         # Styling dan responsivitas
│   └── js/                   # Logika frontend dan audit browser
├── src/
│   ├── database.js           # Koneksi MySQL
│   └── jikan-local-fallback.js
├── scripts/                  # Setup database dan smoke test
├── sql/schema.sql            # Skema tabel dan relasi
├── docs/                     # Kebutuhan, arsitektur, QA, dan konfigurasi
├── server.js                 # Entry point backend dan route API
└── .env.example              # Contoh konfigurasi
```

## Perintah Berguna

```bash
npm start                         # Jalankan server
npm run dev                       # Jalankan server dengan auto-restart Node.js
npm run db:setup                  # Terapkan skema MySQL
npm run db:admin                  # Buat atau perbarui akun admin
node public/js/self-audit.mjs     # Jalankan self-audit markup/import
```

## Keamanan

- `SESSION_SECRET` produksi wajib acak dan kuat
- `.env` tidak boleh dicommit
- Password disimpan sebagai bcrypt hash
- Query SQL menggunakan parameter
- Sesi memakai cookie `HttpOnly` dan `SameSite=Lax`
- Endpoint admin memvalidasi sesi serta role user
- Gunakan HTTPS saat deployment produksi
- Batasi akses jaringan dan kredensial MySQL

## Dokumentasi

Dokumentasi teknis tersedia dalam folder [`docs/`](docs/):

- [Requirements](docs/01-requirements.md)
- [Architecture & API](docs/02-architecture-spec.md)
- [Features & UI/UX](docs/03-features-ui-ux.md)
- [Changelog & Audit](docs/05-changelog-audit.md)
- [QA & GitHub Guide](docs/06-qa-github-video-guide.md)
- [MySQL & Session Setup](docs/07-mysql-setup.md)
