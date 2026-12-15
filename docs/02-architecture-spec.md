# 02. Architecture, API & Data Specification — Myhink Nexus

## 1. Arsitektur Sistem

**Myhink Nexus** menggunakan arsitektur **Node.js + Express + MySQL**. Express melayani file statis Vanilla HTML/CSS/JS dari `public/`, endpoint sesi/akun/dashboard, dan proxy/cache data game. Detail setup dan kontrak storage terdapat di `docs/07-mysql-setup.md`.

```text
[Browser / Mobile Client]
   ├── public/index.html        ──▶ public/js/app.js
   ├── public/search.html       ──▶ public/js/search.js
   ├── public/detail.html       ──▶ public/js/detail.js
   ├── public/css/style.css     (Futuristic Tech HUD)
   ├── public/js/api.js         (Normalizer 7 Kategori + Cache sessionStorage)
   ├── public/js/auth-rating.js (API client akun/rating/koleksi)
   ├── public/js/dashboard.js   (Dashboard User)
   └── public/js/admin.js       (Dashboard Admin)
          │
          ▼
[Node.js + Express (server.js)] ─── cookie sesi HttpOnly
   ├── /api/auth/*, /api/user/*, /api/admin/*
   ├── GET /api/health
   └── GET /api/games, /api/stores (CheapShark)
          │
          ▼
[MySQL via mysql2/promise]         [Public APIs: Jikan, TVMaze, Open Library, CheapShark]
   ├── users / ratings / user_collections / search_history
   └── web_sessions
```

## 2. Keputusan Penyimpanan Data (Dikunci)

1. **Data Katalog & Detail:** Diambil dari Public Web API dan endpoint `/api/games`, lalu di-cache sementara di `sessionStorage`. Cache ini bukan penyimpanan akun.
2. **Akun, rating, like, saved list, riwayat dan sesi:** Disimpan di MySQL; skema di `sql/schema.sql`, query parameterized dengan `mysql2/promise`, sesi server di `web_sessions` melalui `express-mysql-session` dan cookie `HttpOnly`.
3. **Password:** Hash `bcryptjs` di server sebelum ditulis. Field `password_hash` tidak dikembalikan pada response API.
4. **Setup DB:** Wajib mengisi `.env` dari `.env.example` dan menerapkan `npm run db:setup`; aplikasi tidak mengasumsikan database sudah tersedia.

## 3. Pemetaan Sumber API & Endpoint (7 Kategori)

| Kategori | Kode (`cat`) | Sumber API | Endpoint List / Populer | Endpoint Pencarian | Endpoint Detail |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Anime | `anime` | Jikan v4 | `https://api.jikan.moe/v4/top/anime?limit=16` | `https://api.jikan.moe/v4/anime?q={q}&limit=16` | `https://api.jikan.moe/v4/anime/{id}` |
| Film / Series | `film` | TVMaze | `https://api.tvmaze.com/shows?page=0` | `https://api.tvmaze.com/search/shows?q={q}` | `https://api.tvmaze.com/shows/{id}` |
| Game | `game` | CheapShark (via `/api/games`) | `GET /api/games?mode=deals` | `GET /api/games?q={q}` | `GET /api/games?id={id}` |
| Buku | `buku` | Open Library | `https://openlibrary.org/search.json?q=subject:fiction&limit=16` | `https://openlibrary.org/search.json?q={q}&limit=16` | `https://openlibrary.org/works/{id}.json` |
| Novel | `novel` | Jikan v4 | `https://api.jikan.moe/v4/top/manga?type=novel&limit=16` | `https://api.jikan.moe/v4/manga?type=novel&q={q}&limit=16` | `https://api.jikan.moe/v4/manga/{id}` |
| Manga | `manga` | Jikan v4 | `https://api.jikan.moe/v4/top/manga?type=manga&limit=16` | `https://api.jikan.moe/v4/manga?type=manga&q={q}&limit=16` | `https://api.jikan.moe/v4/manga/{id}` |
| Light Novel | `ln` | Jikan v4 | `https://api.jikan.moe/v4/top/manga?type=lightnovel&limit=16` | `https://api.jikan.moe/v4/manga?type=lightnovel&q={q}&limit=16` | `https://api.jikan.moe/v4/manga/{id}` |

## 4. Catatan Teknis Respons API & Mitigasi Error / Rate-Limit

* **CheapShark `/api/1.0/deals`:** Mengembalikan objek dengan `gameID`, `title`, `salePrice`, `normalPrice`, `savings` (misal `"75.000000"`), `steamRatingPercent`, `metacriticScore`, `thumb`.
* **CheapShark `/api/1.0/games?title={q}`:** Mengembalikan objek dengan `gameID`, `external`, `cheapest`, `thumb`.
* **CheapShark `/api/1.0/games?id={id}`:** Mengembalikan objek `{ info: { title, thumb }, cheapestPriceEver: { price, date }, deals: [{ storeID, price, retailPrice, savings }] }`.
* **TVMaze `summary` & Open Library `description`:** `summary` dapat berisi tag HTML (`<p>`, `<b>`) yang harus dibersihkan menjadi teks polos; `description` pada Open Library bisa berupa `string` atau objek `{ value: "..." }`.
* **Jikan API Rate-Limit:** Hindari menembak banyak request Jikan sekaligus tanpa jeda/cache. Pada pencarian `Semua Kategori` (`all`), gunakan `Promise.allSettled()` agar kegagalan satu sumber tidak menggagalkan kategori lain.
* **Fallback Gambar:** Jika URL gambar gagal dimuat (`onerror`), alihkan otomatis ke gambar placeholder yang aman agar kartu/detail tidak rusak.

## 5. Skema Data Normalisasi (`public/js/api.js`)

### Item Katalog & Hasil Pencarian

```json
{
  "uid": "game:128",
  "id": "128",
  "category": "game",
  "badge": "GAME",
  "title": "Judul Konten",
  "image": "https://...",
  "rating": "94% Steam",
  "meta": "-75% · $4.99",
  "gameTelemetry": {
    "currentPrice": "$4.99",
    "normalPrice": "$19.99",
    "discountPercent": "-75%",
    "steamRating": "94%",
    "metacritic": "88"
  }
}
```

### Detail Item (`detail.html`)

```json
{
  "uid": "game:128",
  "id": "128",
  "category": "game",
  "badge": "GAME",
  "title": "Judul Konten",
  "subtitle": "Subjudul / Studio / Penulis / Store",
  "image": "https://...",
  "rating": "$4.99",
  "status": "Discounted / Available",
  "genres": ["Action", "RPG"],
  "synopsis": "Deskripsi teks bersih tanpa tag HTML.",
  "extraInfo": [
    { "label": "Label", "value": "Nilai" }
  ],
  "gameDeals": [
    {
      "storeId": "1",
      "price": "$4.99",
      "retailPrice": "$19.99",
      "savings": "-75%"
    }
  ]
}
```

## 6. Storage akun dan kontrak endpoint

Data user/rating/koleksi/riwayat/session berada di MySQL, bukan `localStorage`. Skema SQL, field response, daftar endpoint user/admin, proses setup DB, dan prosedur bootstrap admin dipusatkan pada `docs/07-mysql-setup.md` serta `sql/schema.sql`.