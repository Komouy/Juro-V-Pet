---
name: juro-ui-3d-craft
description: >-
  Panduan praktis menata UI (spacing lega, border tipis, minim teks, layout landscape mobile)
  dan membangun serta menempatkan model 3D soft-clay ramah performa mobile di Juro Living.
  Gunakan saat merancang, merapikan, atau mengaudit komponen UI, HUD, modal, minigame, atau objek 3D.
---

# Juro UI & 3D Craft Playbook

Gunakan panduan ini setiap kali menyusun antarmuka baru, merapikan HUD/modal/pengaturan, atau membuat dan menempatkan model 3D di **Juro Living**.

---

## Bagian A: Standar Penataan UI (Ringan, Lega & Hyper-Interaktif)

### 1. Token Border, Shadow, Tinggi Tombol & Jarak
- **Ketebalan Garis**: Gunakan `border` (`1px`) dengan warna hangat semi-transparan (`border-[#3B2314]/65` atau `border-[#3B2314]/75`) untuk tombol, kartu, tab, dan input. Gunakan `border: 1.5px` hanya untuk shell kayu utama (`.ui-wood-shell`, `.console-surface`). Hindari `border-2` berat yang membuat tombol terlihat gemuk.
- **Bayangan Tekan**: Gunakan shadow tipis `shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)]` dengan efek tekan `translateY(1px)`.
- **Tinggi Tombol**: Ramping dan proporsional (`sm: 30px`, `md: 34px`, `lg: 38px`; tab segmen `min-h-[32px]`–`min-h-[36px]`).
- **Jarak Anti-Tumpuk**:
  - Elemen HUD: `gap-2` (`8px`).
  - Grid kartu item / toko / modal: `gap-2.5` sampai `gap-3` (`10px–12px`).
  - Grup pengaturan & halaman formulir: `gap-4` sampai `gap-5`, padding kontainer `p-4 sm:p-5`, garis pemisah halus `border-t border-[#3B2314]/15`.

### 2. Pembagian Zona HUD Baku (Anti-Tabrakan)
- **Kiri Atas**: `StatBars` (hanya 4 stat: `Kenyang`, `Energi`, `Bersih`, `Sayang` — tanpa `Senang`). Lebar strip utama dan popover detail wajib sama persis (`w-[228px] sm:w-[244px]`).
- **Tepi Tengah Kiri**: Sidebar mini tipis (`w-5 h-11`) dengan panah `>` (`left-[env(safe-area-inset-left,0px)] top-1/2 -translate-y-1/2`) yang memuat Misi Harian (pratinjau), Notifikasi, dan Pengaturan.
- **Kanan Atas**: Hanya Dompet (Koin + Berlian) dan `MiniMap` (`right-[max(0.75rem,env(safe-area-inset-right))]`).
- **Bawah**: `ActionDock` (`bottom-[max(0.5rem,env(safe-area-inset-bottom))]`), `ActionTray` (di atas dock via `.juro-dock-offset`), dan `PairingChatOverlay` (berjarak dari tepi kiri `left-[max(2.25rem,env(safe-area-inset-left))]` agar tidak menabrak sidebar `>`).

### 3. Antarmuka Minim Teks & Hyper-Interaktif
- Gunakan `InteractiveShelfSlot` untuk rak item 1-ketuk + tekan-tahan (`enableHoldRepeat`) dan `PixelSegmented` berbasis ikon untuk navigasi tab.
- **Jangan pasang ikon `?` (`HelpHintPopover`) di dalam kartu grid** (seperti kartu Benih Bibi Flora atau Ramuan Pengelana Musim) karena menimbulkan clutter dan memicu scrollbar horizontal di dalam kontainer modal. Gunakan `title` atau tampilkan `?` hanya di tajuk bagian bila benar-benar diperlukan.
- Dilarang menampilkan: emoji Unicode, ikon `Sparkles`, rasio pecahan `X/Y`, tanda kurung `()` keterangan teks, teks `"Kurang"` pada tombol (ganti `-`), dan badge status generik berulang (`SIAP`).

### 4. Adaptasi Landscape Mobile (`max-height: 500px`)
- Seluruh modal, dialog, dan popover wajib memakai:
  `max-h-[calc(100dvh-1.25rem)] flex flex-col` pada kerangka luar dan `flex-1 min-h-0 overflow-y-auto overflow-x-hidden` pada konten dalam.
- Manfaatkan class responsif landscape yang sudah tersedia di `src/styles/globals.css`:
  - `.juro-minimap-canvas` (`64×64px` saat layar pendek)
  - `.juro-expanded-map` (lebar peta besar dibatasi `calc(100dvh - 5.5rem)`)
  - `.juro-dock-offset` (`bottom: 62px` agar tray, chat, dan cast bar tidak menyentuh tengah layar)
  - `.juro-chat-scroll` (`max-height: 112px` untuk daftar pesan obrolan)
  - `.juro-fishing-rod` & `.juro-fishing-tube` (skala tinggi minigame memancing agar tidak terpotong vertikal)

---

## Bagian B: Standar Pembuatan & Penataan Model 3D

### 1. Geometri Soft-Clay & Penghematan Draw Call
- Gunakan helper di `src/engine/world/softDioramaKit.ts`:
  - `createSoftBoxGeometry` (bevel halus pengganti `BoxGeometry` tajam)
  - `createLatheVesselGeometry` (mangkuk, panci, wajan, pot, bahan organik)
  - `createTaperedLimbGeometry` (lengan/tangan karakter yang menyambung mulus)
  - `mergeDioramaParts` (menggabungkan banyak bagian multi-warna ber-AO menjadi **1 `BufferGeometry` = 1 draw call**)
  - `getSharedSoftClayMaterial` (`"matte"`, `"ceramic"`, `"metal"`, `"emissiveWarm"`) dan `getSharedContactShadowAssets` (bayangan kontak instan tanpa shadow map mahal).
- **Wajib `dispose={null}` pada aset singleton**: Setiap `<mesh geometry={sharedGeo} material={sharedMat}>` di React Three Fiber yang memakai geometri/material cache level modul **wajib** diberi `dispose={null}` agar R3F tidak membuang buffer WebGL saat komponen unmount/remount.

### 2. Identitas Karakter Juro (Pangsit) & Animasi
- Juro bertema **pangsit (dumpling)** dengan siluet lembut dan lipatan khas di puncak kepala; bukan slime.
- Jangan menambahkan alis pada wajah Juro.
- Animasi kekenyangan cukup gelengan tubuh ringan ke kanan-kiri.
- Di Toko Pangsit (`PangsitShopScene3D.tsx`), tangan karakter memiliki telapak bulat yang menyambung rapi ke lengan: tangan kiri untuk mengambil bahan, dua tangan untuk mengaduk/melipat, dan tangan kanan untuk memasak.

### 3. Presisi Penempatan, Kamera Anti-Void & Sistem Terpadu
- **Menapak Sempurna**: Selalu hitung `y` permukaan dari `groundHeightAt(x, z)` atau tinggi puncak meja aktual agar objek tidak melayang atau menembus lantai/meja/buku.
- **Pembatasan Kamera**: Batasi `minPolarAngle`, `maxPolarAngle`, `minDistance`, `maxDistance`, serta sudut azimuth pada scene ruangan/alun-alun agar pemain tidak dapat melihat area void kosong.
- **Sinkronisasi 3D**: Setiap perubahan posisi/ukuran landmark di Lembah wajib menyinkronkan `mapTerrain.ts` (konstanta posisi + `PET_OBSTACLES`), `PetViewport.tsx` (waypoint & arrival), `WorldOverlay` anchor, store, dan `soundEffects`.

### 4. Performa & Stabilitas WebGL Mobile
- Jaga agar hanya **1 konteks WebGL (`<Canvas>`)** aktif pada satu waktu.
- Di perangkat mobile (`isMobileTouch`): matikan real-time `shadows`, matikan `antialias`, batasi `dpr <= 1.5`, gunakan `powerPreference: "low-power"` dan `failIfMajorPerformanceCaveat: false`.
- Hindari membangun ulang seluruh dunia 3D secara sinkron saat tier grafis berubah atau saat `webglcontextlost` terjadi; pisahkan aset statis dari properti kualitas dinamis (DPR, visibility bayangan, jumlah partikel).

---

## Bagian C: Verifikasi Wajib (PowerShell 5.1)

Jalankan rangkaian satu kali (jangan menjalankan dev server atau watcher di background):

```powershell
npm run lint; if ($LASTEXITCODE -eq 0) { npm run arch:check }; if ($LASTEXITCODE -eq 0) { npm test }; if ($LASTEXITCODE -eq 0) { npm run build }
```
