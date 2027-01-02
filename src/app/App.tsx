import React, { useEffect, useState } from "react";
import { RouterProvider } from "react-router-dom";
import { router } from "./routes";
import { persistenceService } from "../services/persistenceService";
import { notificationService } from "../services/notificationService";
import { usePetStore } from "../stores/petStore";
import { useCaregiverStore } from "../stores/caregiverStore";
import { MobileLandscapeGuard } from "../components/ui/MobileLandscapeGuard";
import { MobileApkInstallPrompt } from "../components/ui/MobileApkInstallPrompt";
import { AppUpdateNotificationBanner } from "../components/ui/AppUpdateNotificationBanner";

export const App: React.FC = () => {
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    let scheduleInterval: ReturnType<typeof setInterval> | undefined;
    let isCancelled = false;

    const scheduleLatestAlerts = () => {
      const { hunger, energy, cleanliness, name } = usePetStore.getState();
      void notificationService.scheduleBackgroundAlerts(
        { hunger, energy, cleanliness },
        name
      );
    };

    const handleVisibilityChange = () => {
      const { hunger, energy, cleanliness } = usePetStore.getState();
      if (typeof document !== "undefined" && document.hidden) {
        // Saat aplikasi diminimalkan atau beralih ke latar belakang:
        // Jadwalkan alarm notifikasi mandiri (Android AlarmManager & Web SW)
        scheduleLatestAlerts();
      } else {
        // Saat aplikasi dibuka kembali: perbarui jadwal latar belakang (tanpa spam di foreground)
        void notificationService.cancelScheduledAlerts().then(() => {
          if (!isCancelled) {
            scheduleLatestAlerts();
          }
        });
        void notificationService.checkCriticalNeeds({ hunger, energy, cleanliness });
      }
    };

    const boot = async () => {
      try {
        await persistenceService.initialize();
        await notificationService.initNotificationChannel();

        if (isCancelled) return;

        // Hubungkan kembali listener realtime 2-Player jika ada kamar aktif tersimpan
        const activeRoom = useCaregiverStore.getState().activeRoomCode;
        if (activeRoom) {
          useCaregiverStore.getState().initRealtimeSubscription();
        }
      } catch (err) {
        console.error("Gagal memuat sesi awal Juro:", err);
      } finally {
        if (!isCancelled) {
          setIsHydrated(true);
        }
      }

      if (isCancelled) return;

      // Proaktif jadwalkan alarm latar belakang saat startup dan tiap 5 menit
      // agar notifikasi tetap berbunyi meski aplikasi ditutup paksa (swipe close)
      scheduleLatestAlerts();
      scheduleInterval = setInterval(scheduleLatestAlerts, 5 * 60 * 1000);

      // Periksa status kebutuhan kritis secara berkala saat tab di latar belakang
      const checkNeeds = () => {
        const { hunger, energy, cleanliness } = usePetStore.getState();
        void notificationService.checkCriticalNeeds({ hunger, energy, cleanliness });
      };

      interval = setInterval(checkNeeds, 60_000);

      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", handleVisibilityChange);
      }
      if (typeof window !== "undefined") {
        window.addEventListener("pagehide", scheduleLatestAlerts);
        window.addEventListener("blur", scheduleLatestAlerts);
      }
    };

    void boot();

    return () => {
      isCancelled = true;
      if (interval) clearInterval(interval);
      if (scheduleInterval) clearInterval(scheduleInterval);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("pagehide", scheduleLatestAlerts);
        window.removeEventListener("blur", scheduleLatestAlerts);
      }
    };
  }, []);

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-[#F5F0E4] dark:bg-[#09090B] flex items-center justify-center p-4">
        <div className="bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] rounded-[8px] shadow-[0_4px_0_#18181B] dark:shadow-[0_4px_0_#000000] px-6 py-4 flex items-center gap-3">
          <span className="w-4 h-4 rounded-full border-2 border-juro-orange border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
            Memuat dunia Juro...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <RouterProvider router={router} />
      <MobileLandscapeGuard />
      <MobileApkInstallPrompt />
      <AppUpdateNotificationBanner />
    </>
  );
};
