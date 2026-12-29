# Juro Living

**Juro Living** adalah gim peliharaan virtual 3D interaktif bergaya retro pixel art. Pemain merawat Juro di lembah 3D terbuka—memberi makan, bermain, memandikan, bercocok tanam bersama Bibi Flora, memasak di Api Unggun, memancing di Dermaga Sungai, berbelanja di WARUNG, menambang kristal di Gua Tambang, hingga berinteraksi secara real-time dalam mode Pairing (Co-Op).

---

## Fitur Utama

- **Lembah 3D Interaktif**: Jelajah bebas dengan navigasi A* (`pathfinding`), klik tanah atau klik MiniMap, serta transisi kamera POV menuju WARUNG dan Gua Tambang.
- **Perawatan & Kepribadian Juro**: Sistem kebutuhan (*hunger*, *energy*, *happiness*, *cleanliness*, *affection*), ritme sirkadian, dialog kontekstual, serta evolusi karakter.
- **Kebun Lembah & Memasak**: Jual-beli benih musiman dengan Bibi Flora, siram dan panen mutasi tanaman, serta olah bahan di Api Unggun dengan kontrol kipas bara dan balik masakan.
- **Memancing & Tambang Kristal**: Mini-game lempar kail dan tarik ikan di Dermaga Sungai, serta penggalian lantai tambang bertingkat menggunakan stamina dan beliung yang dapat ditingkatkan.
- **Pairing Mode (Co-Op) & AI Chat**: Sinkronisasi real-time via Firebase RTDB dan obrolan interaktif dengan Juro melalui endpoint Gemini API.
- **Kualitas Grafis Adaptif**: Profil `auto`, `low`, `balanced`, dan `high` dengan deteksi perangkat mobile maupun desktop.

---

## Menjalankan Proyek

Prasyarat: **Node.js 20+** dan **npm**.

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan server pengembangan (frontend + API lokal)
npm run dev
```

Salin `.env.example` menjadi `.env.local` jika ingin mengaktifkan konfigurasi Firebase atau Gemini API lokal.

---

## Skrip Verifikasi & Build

| Perintah | Fungsi |
| :--- | :--- |
| `npm run lint` | Menjalankan pemeriksaan lint dengan `oxlint` |
| `npm run arch:check` | Memeriksa batas arsitektur & dependensi (`dependency-cruiser`) |
| `npm test` | Menjalankan seluruh unit test dengan `vitest` |
| `npm run build` | Memeriksa tipe TypeScript (`tsc -b`) dan membangun bundle produksi (`vite build`) |
| `npm run cap:build` | Build produksi dan sinkronisasi proyek Android Capacitor |

---

## Struktur Direktori Inti

- `src/app/` — Entry routing dan konfigurasi aplikasi.
- `src/core/` — Event bus terpusat (`domainEvents`, `gameEventBus`).
- `src/domain/` — Aturan bisnis murni (pertanian, kognisi, validator, jadwal sirkadian) tanpa ketergantungan UI/store.
- `src/data/` — Katalog statis (ekonomi, benih, resep, tamu lembah, misi harian, langkah tur).
- `src/engine/` — Mesin 3D/fisika, audio WebAudio, navigasi A*, generator tambang, dan fisika memancing.
- `src/features/` — Model karakter Juro, kostum, navigasi, dan adegan intro.
- `src/stores/` — State management Zustand (`petStore`, `gameStore` + `gameSlices`, `farmStore`, `cookingStore`, `journalStore`, `milestoneStore`, `caregiverStore`).
- `src/components/` & `src/pages/` — Antarmuka retro pixel, modal aktivitas, dan viewport 3D.
- `tests/` — Suite pengujian regresi dan integrasi Vitest.
