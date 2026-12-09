# RP Chat Frontend

Frontend untuk [rp-chat-backend](https://github.com/badruti94/rp-chat-backend) — antarmuka percakapan roleplay dengan karakter.

**React + Vite**, dipasang sebagai PWA (manifest + service worker).

## Demo live

| Bagian | URL |
| --- | --- |
| Demo aplikasi | https://rp-chat-frontend.vercel.app/ |
| Backend yang dipakai | https://rp-chat-backend.vercel.app (nilai `VITE_API_URL` saat build) |
| Halaman portofolio | https://badruti94.github.io/ |

Indikator status backend di aplikasi memakai `GET /health`, jadi kalau backend tidak aktif
aplikasi akan menampilkan status offline alih-alih memuat daftar karakter.


## Fitur

- Daftar karakter dengan avatar
- Membuat dan membuka sesi chat
- Mengirim pesan dan menampilkan balasan model
- Indikator status backend (`/health`)
- PWA: bisa dipasang di layar utama (`public/manifest.webmanifest`, `public/sw.js`, ikon 192/512)

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # hasil produksi di dist/
```

Backend dijalankan terpisah di `http://localhost:3000`. Semua request API lewat satu Axios
instance di `src/api/axios.js`, jadi `vite.config.js` tidak lagi memakai proxy dev.

## Konfigurasi

| Variabel | Keterangan |
|---|---|
| `VITE_API_URL` | base URL backend, mis. `http://localhost:3000` |

Salin `.env.example` menjadi `.env` lalu sesuaikan nilainya.

## Auth

- `src/api/axios.js` — Axios instance + interceptor: menempelkan `Authorization: Bearer <token>`
  di tiap request, dan saat respons `401` menukar refresh token sekali (single-flight) lewat
  `POST /auth/refresh`, lalu mengulang request asal. Kalau refresh gagal, sesi dibersihkan dan
  event `rp:logout` dipancarkan.
- `src/api/auth.js` — helper sesi: simpan/baca/hapus `token`, `refreshToken`, dan `user` di
  `localStorage`.
- Endpoint SSE `POST /chats/:id/reply` tetap memakai `fetch` + `ReadableStream` (Axios di browser
  tidak bisa membaca body bertahap), tapi token & refresh-nya memakai helper yang sama.

> Proyek portofolio/belajar, bukan sistem produksi.