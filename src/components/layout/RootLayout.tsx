import React, { Suspense, lazy, useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { PixelToast } from "../ui/PixelToast";
import { PersistentWebGLStageProvider } from "../pet/viewport/PersistentWebGLStage";

const CaregiverHubModal = lazy(() =>
  import("../caregiver/CaregiverHubModal").then((m) => ({ default: m.CaregiverHubModal }))
);
const CaregiverJournalModal = lazy(() =>
  import("../journal/CaregiverJournalModal").then((m) => ({ default: m.CaregiverJournalModal }))
);
import { useCaregiverStore } from "../../stores/caregiverStore";
import { useJournalStore } from "../../stores/journalStore";
import { useUIStore } from "../../stores/uiStore";
import { isNightWeather } from "../../types/ui";
import { soundEffects } from "../../engine/audio/soundEffects";
import { isBedtimeHour } from "../../utils/timeOfDay";

const OVERLAY_ROUTES = new Set(["/shop", "/mine", "/collection", "/evolution", "/settings", "/topup"]);
const STANDALONE_SCENE_ROUTES = new Set(["/pangsit"]);

interface RootLayoutProps {
  HomeComponent: React.ComponentType<{ isPaused?: boolean }>;
}

export const RootLayout: React.FC<RootLayoutProps> = ({ HomeComponent }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const isOverlayOpen = OVERLAY_ROUTES.has(location.pathname);
  const isStandaloneScene = STANDALONE_SCENE_ROUTES.has(location.pathname);
  const isHubModalOpen = useCaregiverStore((s) => s.isHubModalOpen);
  const closeHubModal = useCaregiverStore((s) => s.closeHubModal);
  const isJournalOpen = useJournalStore((s) => s.isJournalOpen);
  const closeJournal = useJournalStore((s) => s.closeJournal);
  const weather = useUIStore((s) => s.weather);

  // Seamless BGM switching per view & day/night phase
  useEffect(() => {
    if (isStandaloneScene) {
      soundEffects.setBgmTrack("shop");
    } else if (!isOverlayOpen) {
      const isNight = isNightWeather(weather) || isBedtimeHour(new Date());
      soundEffects.setBgmTrack(isNight ? "lullaby" : "meadow");
    } else if (location.pathname === "/shop") {
      soundEffects.setBgmTrack("shop");
    } else if (location.pathname === "/mine") {
      soundEffects.setBgmTrack("mine");
    } else {
      soundEffects.setBgmTrack("cozy");
    }
  }, [isOverlayOpen, isStandaloneScene, location.pathname, weather]);

  // Close active overlay back to Home when pressing Escape (unless Caregiver/Journal modal is open)
  useEffect(() => {
    if (!isOverlayOpen || isHubModalOpen || isJournalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        navigate("/");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOverlayOpen, isHubModalOpen, isJournalOpen, navigate]);

  // Handle native Android Back button gracefully: close active modals/routes before minimizing app
  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as { __juroHandleAndroidBack?: () => boolean };
    win.__juroHandleAndroidBack = () => {
      if (isHubModalOpen) {
        soundEffects.playDismiss();
        closeHubModal();
        return true;
      }
      if (isJournalOpen) {
        soundEffects.playDismiss();
        closeJournal();
        return true;
      }
      // Prioritaskan menutup modal/overlay di dalam halaman aktif (mis. modal Toko Pangsit,
      // Ransel, Memancing, Chat, Onboarding) sebelum keluar dari rute saat ini
      if (
        typeof document !== "undefined" &&
        document.querySelector('[data-back-dismissable="true"], [role="dialog"]:not([data-route-overlay="true"])')
      ) {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        return true;
      }
      if (isOverlayOpen || isStandaloneScene) {
        soundEffects.playDismiss();
        navigate("/");
        return true;
      }
      return false;
    };
    return () => {
      delete win.__juroHandleAndroidBack;
    };
  }, [
    isHubModalOpen,
    isJournalOpen,
    isOverlayOpen,
    isStandaloneScene,
    closeHubModal,
    closeJournal,
    navigate,
  ]);

  return (
    <div className="h-dvh pt-[env(safe-area-inset-top)] overflow-hidden flex flex-col bg-[#F4EFE6] text-charcoal dark:bg-[#09090B] dark:text-[#F4F4F5] transition-colors duration-150">
      <PixelToast />
      {isHubModalOpen && (
        <Suspense fallback={null}>
          <CaregiverHubModal isOpen={isHubModalOpen} onClose={closeHubModal} />
        </Suspense>
      )}
      {isJournalOpen && (
        <Suspense fallback={null}>
          <CaregiverJournalModal isOpen={isJournalOpen} onClose={closeJournal} />
        </Suspense>
      )}

      <div className="relative flex-1 min-h-0 w-full flex flex-col">
        <PersistentWebGLStageProvider>
          {isStandaloneScene ? (
            /* Standalone full-screen 3D scene sharing the single persistent WebGL Canvas */
            <div key={location.pathname} className="relative z-10 flex-1 min-h-0 w-full flex flex-col pointer-events-none">
              <Outlet />
            </div>
          ) : (
            /* Persistent Live 3D Juro Viewport (pauses WebGL loop while overlay or modal covers screen) */
            <HomeComponent isPaused={isOverlayOpen || isHubModalOpen || isJournalOpen} />
          )}
        </PersistentWebGLStageProvider>

        {/* Handheld Expansion Screen Overlay for Warung, Tambang, Evolusi & Pengaturan */}
        {isOverlayOpen && (
          <div
            onClick={() => {
              soundEffects.playDismiss();
              navigate("/");
            }}
            className="absolute inset-0 z-40 flex items-center justify-center p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-4 md:p-6 bg-charcoal/55 animate-fade-in"
            role="dialog"
            aria-modal="true"
            data-route-overlay="true"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl max-h-[calc(100dvh-1rem)] flex flex-col rounded-[12px] bg-[#8B5A2B] dark:bg-[#231914] p-[3px] border-[1.5px] border-[#3E2411]/85 dark:border-[#4A3728] shadow-[0_3px_0_rgba(36,20,9,0.45)] dark:shadow-[0_3px_0_rgba(0,0,0,0.6)] overflow-hidden animate-scale-up"
            >
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain rounded-[9px] bg-[#F5EFE2] dark:bg-[#121216] border border-[#3E2411]/25 dark:border-[#232328] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
                <div key={location.pathname} className="animate-page-enter">
                  <Outlet />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
