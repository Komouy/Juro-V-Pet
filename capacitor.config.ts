import type { CapacitorConfig } from '@capacitor/cli';

// Secara default APK memuat URL produksi Vercel agar selalu mengikuti pembaruan website tanpa instal ulang.
// Set VITE_CAPACITOR_LOCAL=1 untuk memuat bundel offline `dist/` lokal, atau VITE_CAPACITOR_LIVE_URL untuk URL debug.
const useLocalBundle = process.env.VITE_CAPACITOR_LOCAL === '1';
const liveUrl = process.env.VITE_CAPACITOR_LIVE_URL || 'https://jurovpet.vercel.app';

const config: CapacitorConfig = {
  appId: 'com.jurovpet.app',
  appName: 'JURO Si Pangsit',
  webDir: 'dist',
  plugins: {
    SystemBars: {
      hidden: true,
      insetsHandling: 'disable',
    },
  },
  server: useLocalBundle
    ? {
        androidScheme: 'https',
        cleartext: false,
      }
    : {
        androidScheme: 'https',
        url: liveUrl,
        cleartext: false,
        errorPath: 'offline.html',
      },
};

export default config;
