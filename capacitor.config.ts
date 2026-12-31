import type { CapacitorConfig } from '@capacitor/cli';

// Secara default APK memuat bundel offline `dist/` lokal agar bisa dimainkan 100% offline,
// startup instan, dan terkunci lanskap otomatis penuh lewat MainActivity.java.
// Set VITE_CAPACITOR_LIVE_URL hanya jika ingin mode debug memuat URL live tertentu.
const liveUrl = process.env.VITE_CAPACITOR_LIVE_URL?.trim();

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
  server: liveUrl
    ? {
        androidScheme: 'https',
        url: liveUrl,
        cleartext: false,
        errorPath: 'offline.html',
      }
    : {
        androidScheme: 'https',
        cleartext: false,
      },
};

export default config;
