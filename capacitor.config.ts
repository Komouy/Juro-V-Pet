import type { CapacitorConfig } from '@capacitor/cli';

// Secara default APK memuat URL produksi Vercel agar selalu mengikuti pembaruan website tanpa instal ulang.
// Variabel VITE_CAPACITOR_LIVE_URL dapat diset untuk menimpa URL saat debugging.
const liveUrl = process.env.VITE_CAPACITOR_LIVE_URL || 'https://jurovpet.vercel.app';

const config: CapacitorConfig = {
  appId: 'com.jurovpet.app',
  appName: 'Juro Virtual Pet',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    url: liveUrl,
    cleartext: false,
    errorPath: 'offline.html',
  },
};

export default config;
