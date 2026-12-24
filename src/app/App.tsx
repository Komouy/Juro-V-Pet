import React, { useEffect, useState } from "react";
import { RouterProvider } from "react-router-dom";
import { router } from "./routes";
import { persistenceService } from "../services/persistenceService";
import { notificationService } from "../services/notificationService";
import { usePetStore } from "../stores/petStore";
import { useCaregiverStore } from "../stores/caregiverStore";

export const App: React.FC = () => {
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    let isCancelled = false;

    const handleVisibilityChange = () => {
      const { hunger, energy, cleanliness, name } = usePetStore.getState();
      if (typeof document !== "undefined" && document.hidden) {
        // Saat aplikasi diminimalkan atau beralih ke latar belakang:
        // Jadwalkan alarm notifikasi native mandiri
        notificationService.scheduleBackgroundAlerts(
          { hunger, energy, cleanliness },
          name
        );
      } else {
        // Saat aplikasi dibuka kembali: bersihkan jadwal pengingat lama agar tidak berulang
        notificationService.cancelScheduledAlerts();
        notificationService.checkCriticalNeeds({ hunger, energy, cleanliness });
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

      // Periksa status kebutuhan kritis pada startup dan berkala tiap 60 detik saat aktif
      const checkNeeds = () => {
        const { hunger, energy, cleanliness } = usePetStore.getState();
        notificationService.checkCriticalNeeds({ hunger, energy, cleanliness });
      };

      checkNeeds();
      interval = setInterval(checkNeeds, 60_000);

      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", handleVisibilityChange);
      }
      if (typeof window !== "undefined") {
        window.addEventListener("pagehide", handleVisibilityChange);
      }
    };

    void boot();

    return () => {
      isCancelled = true;
      if (interval) clearInterval(interval);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("pagehide", handleVisibilityChange);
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

  return <RouterProvider router={router} />;
};
