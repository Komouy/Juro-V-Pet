---
name: juro-development-standards
description: >-
  Aturan pengembangan, integrasi sistem, standar desain anti-AI-slop, larangan ikon sparkle dan emoji,
  serta pedoman tata bahasa formal Bahasa Indonesia untuk proyek Juro Living.
---

# Juro Development Standards & System Integrity Skill

Gunakan skill ini sebagai acuan saat menambah fitur, memperbaiki bug, memodifikasi map 3D, menyusun copy antarmuka, atau mengintegrasikan state di Juro Living. Untuk panduan detail penataan UI, landscape mobile, dan pembuatan/penempatan model 3D, baca juga skill `juro-ui-3d-craft`.

## Ringkasan Aturan Inti

1. **Sinkronisasi Sistem & Keterhubungan Fitur**:
   - Setiap modifikasi objek atau landmark 3D wajib memperbarui model 3D, konstanta posisi di `mapTerrain.ts`, array `PET_OBSTACLES`, waypoint navigasi di `PetViewport.tsx`, anchoring menu 3D, state store (`usePetStore`, `useGameStore`, `useCaregiverStore`), audio triggers, dan pengujian unit.
   - **Eksklusivitas Klaim di Papan Pengumuman 3D**: Klaim hadiah **Misi Harian**, **Bonus Harian**, pengiriman **Pesanan Lembah**, dan **Tonggak** hanya aktif ketika panel dibuka melalui objek 3D **Papan Pengumuman** (`openedViaNoticeBoard = true`). Tombol Misi di sidebar mini tepi kiri hanya membuka mode pratinjau.

2. **Pedoman Desain Anti-AI Slop & Craft-Driven UI**:
   - Gunakan garis tepi tipis dan rapi (`border` `1px`–`1.5px`, `border-[#3B2314]/65–75`) dengan bayangan ringan (`0_1.5px_0` / `0_2px_0`) dan jarak antar elemen lega (`gap-2` hingga `gap-4`). Hindari menumpuk tombol dalam satu sudut atau memakai stroke terlalu tebal.
   - HUD wajib mengikuti pembagian zona baku: Kiri Atas (`StatBars` 4 stat tanpa `Senang`), Tengah Kiri (sidebar mini `>`), Kanan Atas (Dompet + Peta Mini), Bawah (`ActionDock` / `ActionTray`).
   - Wajib landscape-first di mobile (`env(safe-area-inset-*)`, `max-h-[calc(100dvh-1.25rem)]`, `overflow-x-hidden`, dan breakpoint `max-height: 500px`).
   - **DILARANG MENGGUNAKAN IKON SPARKLE**: Jangan gunakan ikon `Sparkles` dari Lucide.
   - **DILARANG MENGGUNAKAN EMOJI**: Bebas emoji di semua teks antarmuka, kode, komentar, log, dan pesan percakapan.
   - **DILARANG MENAMPILKAN PECAHAN `X/Y`, TANDA KURUNG `()` KETERANGAN, ATAU TEKS `"Kurang"` PADA TOMBOL**: Gunakan progres visual, jumlah tunggal (`×N`), atau `-`.

3. **Identitas Karakter & Standar 3D**:
   - Juro adalah **pet virtual pangsit (dumpling)**, bukan slime.
   - Gunakan `src/engine/world/softDioramaKit.ts` untuk model 3D soft-clay ringan (bukan primitif balok/bola mentah), pastikan tidak melayang/tembus, batasi kamera agar void tidak tampak, dan selalu gunakan `dispose={null}` pada aset geometri/material singleton R3F.

4. **Pemisahan Bahasa Sistem (UI) & Karakter Pet Juro**:
   - **Sistem & Log**: UI, tombol, katalog Warung, dan log pengasuh wajib menggunakan Bahasa Indonesia formal, bersih, dan profesional tanpa gaya alay atau kata-kata bayi.
   - **Karakter Pet Juro**: Boleh berbicara imut (*cute pet voice*), polos, ceria, dan alami (1–2 kalimat pendek). Hindari spam onomatopoeia kaku berulang.

5. **Keseimbangan Audio**:
   - BGM gain dipertahankan pada `0.75` (melodi `0.18 - 0.24`, bass `0.22 - 0.28`).
   - SFX di-route melalui `masterGain` dengan amplitudo `0.25 - 0.70`.

6. **Verifikasi Wajib**:
   - Jalankan `npm run lint`, `npm run arch:check`, `npm test`, dan `npm run build` (semua harus lulus 0 error/warning).
