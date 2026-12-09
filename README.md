# RP Chat Frontend

Frontend untuk [rp-chat-backend](https://github.com/badruti94/rp-chat-backend) — antarmuka percakapan roleplay dengan karakter.

**React + Vite**, dipasang sebagai PWA (manifest + service worker).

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

Backend dijalankan terpisah di `http://localhost:3000`. Proxy dev sudah diatur di
`vite.config.js` untuk `/health`, `/models`, `/characters`, `/chats`, dan `/api-docs`.

## Konfigurasi

Tidak ada file env: seluruh request memakai path relatif yang diteruskan proxy Vite ke backend.
Kalau frontend dan backend di host berbeda, ubah target proxy di `vite.config.js`.

> Proyek portofolio/belajar, bukan sistem produksi.