# Panduan Pipeline Aset 3D Blender -> `.glb` (Juro Living)

Dokumen ini menjadi standar jangka panjang saat mengganti prop, bangunan, atau karakter 3D prosedural Juro Living dengan model hasil sculpting **Blender** tanpa menurunkan performa WebGL mobile.

## 1. Struktur Folder Aset

Letakkan file `.glb` terkompresi di dalam `public/models/`:
- `public/models/characters/` — Juro Pangsit, pelanggan manusia, Bibi Flora, Pengelana
- `public/models/pangsit/` — Pangsit mentah, mangkuk pangsit kuah, piring pangsit goreng, alat dapur
- `public/models/landmarks/` — Warung Pak Koko, Portal Pangsit, Kios Bibi Flora, Dermaga
- `public/models/props/` — Dekorasi kecil, tanaman, mainan

## 2. Standar Ekspor di Blender

1. **Skala & Pivot**:
   - Gunakan skala `1 unit = 1 meter`.
   - Letakkan dasar objek tepat di `Z = 0` di Blender (otomatis menjadi `Y = 0` di Three.js).
   - Wajib jalankan **Object -> Apply -> All Transforms** (`Ctrl + A`) sebelum ekspor.
2. **Estetika Soft-Clay & Penghematan Draw Call**:
   - Gabungkan sub-mesh statis menjadi 1 objek bila memungkinkan (`Ctrl + J`) menggunakan **Vertex Color** atau 1 tekstur atlas kecil (`<= 512×512`).
   - Material `Principled BSDF` dengan `Roughness: 0.72–0.85` (clay matte) atau `0.42` (keramik), tanpa normal map 2K/4K berat.
3. **Anggaran Poligon & Ukuran File Mobile**:
   - Prop kecil / pangsit: maksimal `1.500` segitiga, ukuran `< 50 KB`.
   - Karakter: maksimal `3.500` segitiga, ukuran `< 120 KB`.
   - Landmark / bangunan: maksimal `4.500` segitiga, ukuran `< 150 KB` (batas keras audit `250 KB`).
4. **Kompresi Wajib**:
   - Ekspor Blender sebagai **glTF Binary (`.glb`)** dengan centang *Apply Modifiers* dan *Draco/Meshopt* jika tersedia, atau jalankan `gltfpack -i model.glb -o public/models/.../model.glb -cc`.

## 3. Mengaktifkan Model di Kode

1. Validasi ukuran file:
   ```powershell
   npm run assets:check
   ```
2. Buka `src/engine/world/modelRegistry.ts` dan ubah `enabled: true` pada ID aset terkait.
3. Komponen `<SoftClayGltfModel assetId="..." fallback={<ProceduralMesh />} />` otomatis memuat `.glb`, menormalisasi dasar `y = 0`, menerapkan `dispose={null}`, dan tetap menyediakan fallback aman bila gagal dimuat.
