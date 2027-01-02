# Standar Pengembangan & Panduan Sistem Juro Living (GEMINI.md)

Dokumen ini berisi standar mutlak dan protokol kerja untuk pengembangan, pemeliharaan, serta penambahan fitur dalam proyek **Juro Living**. Semua modifikasi kode sumber, aset, dan sistem wajib mematuhi aturan di bawah ini secara konsisten.

---

## 1. Protokol Keterhubungan & Konsistensi Sistem (System Integration & Consistency)

Setiap kali melakukan modifikasi, pergeseran posisi, penambahan, atau penghapusan objek 3D, landmark, atau fitur gameplay, seluruh komponen sistem yang terkait **WAJIB** diperbarui secara terpadu dalam satu siklus:

1. **Model 3D & Komponen Visual**:
   - Komponen visual di `src/components/pet/environment/` dan definisi medan di `src/engine/world/mapTerrain.ts`.
   - Hindari objek bertumpuk, melayang, atau menembus batas visual (sungai, void, bukit, meja).
2. **Koordinat Dunia & Konstanta**:
   - Perbarui konstanta posisi di `src/engine/world/mapTerrain.ts` (misalnya `JURO_TRAMPOLINE_POS`, `JURO_BED_POS`, `JURO_BENCH_POS`, `JURO_SHOP_POS`, `JURO_MINE_POS`, `JURO_PANGSIT_PORTAL_POS`).
3. **Bounding Box Rintangan & Navigasi**:
   - Sinkronkan array `PET_OBSTACLES` di `mapTerrain.ts` agar Juro tidak menembus objek dan tidak terjebak di dalam geometri 3D.
4. **Waypoint Interaksi & Target Gerak**:
   - Di `src/components/pet/PetViewport.tsx` dan `useLandmarkInteractions.ts`, pastikan titik jalan (`setWalkCommand`), radius deteksi tiba, dan cooldown navigasi selaras dengan posisi fisik objek.
5. **Menu Kontekstual 3D**:
   - Menu aksi 3D wajib terjangkar di posisi dunia nyata objek tersebut (`position={[x, y + offset, z]}`), tidak boleh mengambang sembarangan di kamera atau terlepas dari landmarknya.
6. **Sinkronisasi State Store**:
   - Interaksi dengan landmark wajib memperbarui state terkait secara langsung:
     - `usePetStore`: statistik vital (`hunger`, `energy`, `cleanliness`, `affection`, `happiness`).
     - `useGameStore`: pencatatan log riwayat aktivitas (`addLog`).
     - `useCaregiverStore`: pencatatan aksi pengasuh terpadu (`recordAction`).
7. **Pemicu Audio & Efek Suara**:
   - Setiap interaksi landmark dan perubahan status harus memiliki umpan balik audio yang sesuai melalui `soundEffects`.
8. **Pengujian & Validasi Build**:
   - `npm run lint` (0 warning, 0 error), `npm run arch:check` (0 pelanggaran), `npm test` (100% lulus), dan `npm run build` (0 error).

---

## 2. Pedoman Desain Anti-AI Slop, Penataan UI & Landscape Mobile

Desain antarmuka Juro Living mengusung gaya hangat craft-driven retro-cozy yang ringan, lapang, hyper-interaktif, dan bebas tumpukan.

1. **Garis Tepi Tipis, Tombol Ramping & Jarak Lega**:
   - Gunakan garis tepi tipis dan bersih (`border` `1px`–`1.5px`, `border-[#3B2314]/65–75`) dengan bayangan ringan (`0_1.5px_0` / `0_2px_0`), hindari `border-2` tebal atau tombol yang terlalu gemuk (terutama pada Pengaturan dan HUD).
   - Beri jarak lega (`gap-2` hingga `gap-4`) antar tombol, grid kartu, dan bagian Pengaturan. Jangan pernah menumpuk banyak tombol di satu sudut layar.
2. **Zona HUD Baku**:
   - **Kiri Atas**: `StatBars` hanya menampilkan **4 stat** (`Kenyang`, `Energi`, `Bersih`, `Sayang` — tanpa `Senang`), dengan lebar strip atas dan popover detail yang sejajar rata.
   - **Tengah Kiri**: Sidebar mini tipis dengan tombol panah `>` untuk Misi Harian, Notifikasi, dan Pengaturan.
   - **Kanan Atas**: Hanya Dompet (Koin + Berlian) dan Peta Mini.
   - **Bawah**: `ActionDock` dan `ActionTray` dengan jarak aman dari sidebar kiri dan obrolan pairing.
3. **Hyper-Interaktif & Minim Teks**:
   - Utamakan interaksi langsung 1-ketuk (landmark 3D, `InteractiveShelfSlot` tekan-tahan, tab berbasis ikon, minigame sentuh langsung).
   - Jangan memasang ikon `?` berulang di dalam kartu grid item (misalnya kartu Benih atau Ramuan) karena memicu clutter dan overflow horizontal; cukup gunakan informasi ringkas atau `title`.
   - Dilarang menampilkan tanda kurung `()` keterangan pada teks UI, badge status generik berulang (`SIAP`), pil/badge bonus berlatar warna pastel di dalam kartu (misalnya `bg-[#FEF3C7] border border-[#D97706]/50` untuk `+200 Koin`), atau kata `"Kurang"` pada tombol (gunakan `-`). Bila informasi bonus diperlukan, tampilkan sebagai teks ringkas polos tanpa kotak atau hilangkan jika jumlah total sudah jelas.
4. **DILARANG MENGGUNAKAN IKON SPARKLE & EMOJI**:
   - Dilarang keras mengimpor `Sparkles` dari `lucide-react` maupun menyisipkan emoji Unicode di UI, kode sumber, komentar, log, atau respons AI.
5. **DILARANG MENAMPILKAN RASIO PECAHAN `X/Y` PADA UI**:
   - Jangan gunakan label mentah seperti `7/7`, `0/1`, `2/12`, atau `12/20`; gunakan bilah/titik progres visual, status ringkas, jumlah tunggal (`×N`), atau angka utama saja.
6. **EKSKLUSIVITAS KLAIM DI PAPAN PENGUMUMAN**:
   - Klaim hadiah Misi Harian, pengiriman Pesanan Lembah, dan klaim Tonggak hanya diizinkan melalui interaksi 3D di **Papan Pengumuman**; tombol Misi di sidebar mini kiri hanya membuka tampilan pratinjau.
7. **Mobile Landscape-First & Safe Area**:
   - Aplikasi dimainkan secara **landscape di mobile** (auto-landscape + `MobileLandscapeGuard`).
   - Seluruh sudut HUD wajib memakai `env(safe-area-inset-left/right/bottom)`.
   - Seluruh modal dan popover wajib dibatasi `max-h-[calc(100dvh-1.25rem)] overflow-y-auto overflow-x-hidden` serta memanfaatkan utilitas `@media (max-height: 500px)` di `src/styles/globals.css`.

---

## 3. Standar Model 3D Soft-Clay & Performa WebGL Mobile

1. **Estetika Soft-Clay (Anti Primitif Kasar)**:
   - Dilarang membangun prop 3D dari balok/bola mentah tanpa detail; gunakan `src/engine/world/softDioramaKit.ts` (bevel lembut, `LatheGeometry`, `ExtrudeGeometry`, `TubeGeometry`, warna clay hangat, serta penggabungan mesh dengan vertex color agar draw call minimal).
2. **Identitas Visual & Animasi Juro**:
   - Juro adalah **pet virtual pangsit (dumpling)** — bukan slime.
   - Model Juro tidak memakai alis; animasi kekenyangan cukup berupa gelengan tubuh halus ke kanan-kiri; ekspresi harus konsisten dengan stats.
3. **Presisi Fisik, Kamera Anti-Void & Manajemen Memori GPU**:
   - Setiap objek harus menapak pas di permukaan (tidak melayang atau tembus meja/tanah/buku).
   - Batasi sudut orbit dan zoom kamera agar area void di luar diorama tidak terlihat.
   - Geometri/material singleton yang dipakai bersama wajib memakai `dispose={null}` pada `<mesh>` R3F agar tidak ter-dispose saat komponen unmount/remount.
4. **Stabilitas WebGL Mobile**:
   - Di perangkat mobile: nonaktifkan shadow map & MSAA berat, batasi DPR `<= 1.5`, gunakan `failIfMajorPerformanceCaveat: false`, hindari lebih dari 1 `<Canvas>` WebGL aktif bersamaan, dan sediakan pemulihan aman untuk `webglcontextlost`.

---

## 4. Standar Bahasa: Pemisahan Sistem (UI) dan Karakter Pet Juro

1. **Sistem, Antarmuka & Log Pengasuh (Clean Software Copywriting)**:
   - Menu, tombol, panel pengaturan, katalog Warung, inventori, dan **log riwayat pengasuh** wajib menggunakan Bahasa Indonesia baku, bersih, formal, dan profesional tanpa kata alay, baby-talk, atau emoji.
2. **Karakter & Balon Dialog Pet Juro (Imut, Polos & Alami)**:
   - Juro adalah pet virtual pangsit yang lucu dan menggemaskan. Gaya bicaranya boleh imut (*cute pet voice*), polos, hangat, dan ringkas (1–2 kalimat pendek).
   - Hindari spam onomatopoeia kaku berulang (`"Uwuu~"`, `"Boing boing~"`) dan hindari cadel buatan berlebihan.
   - Di mode pairing, obrolan default ditujukan ke `"caregiver"` (`Perawat`) agar Juro tidak terlalu cerewet kecuali dipanggil namanya.
3. **Perkembangan Karakter Berdasarkan Level**:
   - **Level 1–4**: Polos, menggemaskan, kalimat pendek sederhana.
   - **Level 5–9**: Ceria, aktif, ekspresif, suka mengamati lembah.
   - **Level 10+**: Hangat, tenang, bijak, dan setia mendampingi pengguna.

---

## 5. Standar Arsitektur Audio & Volume

1. **BGM**: Nilai `bgmGain` dijaga pada `0.75` (melodi `0.18 - 0.24`, bass `0.22 - 0.28`).
2. **SFX**: Seluruh metode efek suara di-route melalui `getSfxDestination()` menuju `masterGain` (amplitudo puncak `0.25 - 0.70`).

---

## 6. Kriteria Penerimaan & Verifikasi

Sebelum menandai tugas selesai:
1. `npm run lint` -> 0 warning, 0 error.
2. `npm run arch:check` -> 0 pelanggaran arsitektur.
3. `npm test` -> 100% lulus.
4. `npm run build` -> 0 error.
5. Pastikan tidak ada emoji, ikon `Sparkles`, atau rasio pecahan `X/Y` yang ditambahkan.


---

## 7. Rilis, CI & APK Android

1. Jangan commit konfigurasi yang bergantung pada mesin lokal (misalnya `org.gradle.java.home`, `local.properties`, path `C:\`) ke `android/`. CI berjalan di Linux.
2. Setelah push yang bertujuan memicu rilis (APK, GitHub Actions), cek hasilnya lewat GitHub API: konklusi workflow dan waktu update aset rilis `latest`. Jangan menyatakan "sudah terbit" sebelum terverifikasi.
3. Untuk publikasi rilis di `build-apk.yml`, pakai `gh release` CLI, bukan action pihak ketiga.
4. Tautan unduhan APK memakai `releases/latest/download/Juro-Virtual-Pet.apk`.