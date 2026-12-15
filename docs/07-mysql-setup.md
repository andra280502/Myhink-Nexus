# 07. MySQL, sesi dan dashboard

Dokumen ini menggantikan keputusan penyimpanan akun lokal pada `02-architecture-spec.md`: akun, rating, like, saved list, riwayat, dan sesi sekarang disimpan di MySQL. `sessionStorage` hanya dipakai untuk cache sementara data katalog, bukan data akun.

## Arsitektur & skema

- Node.js + Express dan `mysql2/promise` dengan connection pool di `src/database.js`.
- Skema: `sql/schema.sql` — tabel `users`, `ratings`, `user_collections`, `search_history`. Store sesi `web_sessions` dibuat `express-mysql-session` otomatis.
- Password di-hash dengan `bcryptjs`; `password_hash` tidak masuk pemilihan JSON publik.
- Semua input SQL menggunakan placeholder `?` melalui `pool.execute`. Kolom/identifier query dashboard tetap statis.
- Sesi memakai cookie `myhink.sid` (`HttpOnly`, `SameSite=Lax`); `SESSION_SECRET` harus diatur, minimal 32 karakter di production.
- Role `user`/`admin`; registration selalu menetapkan role `user`. Promosi role dilakukan hanya oleh skrip CLI berakses lokal, bukan endpoint publik.

## Persiapan lokal

1. Pastikan MySQL 8+ hidup. Buat database dan akun aplikasi dengan akses ke schema tersebut; gunakan kredensial database di `.env`, bukan kredensial admin MySQL.
2. Salin `.env.example` ke `.env`, lalu set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, serta nilai acak `SESSION_SECRET` minimal 32 karakter. File `.env` diabaikan Git.
3. Jalankan `npm install`, lalu `npm run db:setup` untuk menerapkan `sql/schema.sql`.
4. Untuk dashboard admin, isi `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (minimal 12 karakter) sementara di `.env`, jalankan `npm run db:admin`, lalu hapus nilai `ADMIN_PASSWORD` dari `.env` setelah skrip berhasil. Skrip hash password dan tidak mencetak nilainya. Admin tidak dapat dibuat melalui form register.
5. Jalankan `npm start`. `/api/health` akan menampilkan `database: connected` bila koneksi berhasil.

## Kontrak API

Semua API mengembalikan JSON; autentikasi memakai cookie sesi same-origin. Endpoint yang perlu login memvalidasi `req.session` serta keberadaan dan role user terhadap DB.

| Method & path | Akses | JSON utama |
|---|---|---|
| `POST /api/auth/register` | Publik | Body `{username,email,password}`; response `{user}` |
| `POST /api/auth/login` | Publik | Body `{identifier,password}`; response `{user}` |
| `GET /api/auth/session` | Publik | `{user: null \| {id,username,email,role,createdAt}}` |
| `POST /api/auth/logout` | Sesi aktif/anonim | `{ok:true}` |
| `GET /api/user/dashboard` | Login | `{user,ratings:[{uid,score,note,updatedAt}],likes:[{uid,createdAt}],saved:[...],history:[{id,query,createdAt}]}` |
| `PUT/DELETE /api/user/ratings/:uid` | Login | PUT body `{score,note}`; `score` 1–10 step 0.5 |
| `PUT/DELETE /api/user/collections/:type/:uid` | Login | `type=like` atau `saved`; PUT/DELETE idempotent |
| `POST/DELETE /api/user/history` | Login | POST body `{query}`; GET dashboard mengembalikan 20 terbaru |
| `GET /api/admin/dashboard` | Admin | `{summary:{totalUsers,totalAdmins,totalRatings,averageScore,totalLikes,totalSaved,totalSearches},recentUsers}` |
| `GET /api/admin/users?limit=&offset=` | Admin | `{users:[{id,username,email,role,createdAt,ratingCount,collectionCount}]}` |
| `PATCH /api/admin/users/:id/role` | Admin | Body `{role:"user"|"admin"}` |
| `DELETE /api/admin/users/:id` | Admin | `{ok:true}`; tidak boleh menghapus akun sendiri |
| `GET /api/games`, `GET /api/stores` | Publik | Proxy/cache CheapShark yang sudah ada |

Sistem role bukan pengganti hardening deployment: gunakan HTTPS di production, rahasiakan `.env`, amankan akun MySQL dan batasi akses jaringan database.
