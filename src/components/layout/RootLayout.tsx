import React, { Suspense, lazy, useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Navbar } from "./Navbar";
import { PixelToast } from "../ui/PixelToast";
import { HomePage } from "../../pages/HomePage";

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

const OVERLAY_ROUTES = new Set(["/shop", "/mine", "/collection", "/evolution", "/settings"]);

export const RootLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isOverlayOpen = OVERLAY_ROUTES.has(location.pathname);
  const isHubModalOpen = useCaregiverStore((s) => s.isHubModalOpen);
  const closeHubModal = useCaregiverStore((s) => s.closeHubModal);
  const isJournalOpen = useJournalStore((s) => s.isJournalOpen);
  const closeJournal = useJournalStore((s) => s.closeJournal);
  const weather = useUIStore((s) => s.weather);
  const hasSeenIntro = useUIStore((s) => s.hasSeenIntro);
  const isValleyTourActive = useUIStore((s) => s.isValleyTourActive);
  const isIntroActive = !isOverlayOpen && !hasSeenIntro;
  const isFullscreenGuide = isIntroActive || (!isOverlayOpen && isValleyTourActive);

  // Seamless BGM switching per view & day/night phase
  useEffect(() => {
    if (!isOverlayOpen) {
      const isNight = isNightWeather(weather) || isBedtimeHour(new Date());
      soundEffects.setBgmTrack(isNight ? "lullaby" : "meadow");
    } else if (location.pathname === "/shop") {
      soundEffects.setBgmTrack("shop");
    } else if (location.pathname === "/mine") {
      soundEffects.setBgmTrack("mine");
    } else {
      soundEffects.setBgmTrack("cozy");
    }
  }, [isOverlayOpen, location.pathname, weather]);

  // Close active overlay back to Home when pressing Escape (unless Caregiver modal is open)
  useEffect(() => {
    if (!isOverlayOpen || isHubModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        navigate("/");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOverlayOpen, isHubModalOpen, navigate]);

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-[#F4EFE6] text-charcoal dark:bg-[#09090B] dark:text-[#F4F4F5] transition-colors duration-150">
      {!isFullscreenGuide && <Navbar />}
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
        {/* Persistent Live 3D Juro Viewport (pauses WebGL loop while overlay or modal covers screen) */}
        <HomePage isPaused={isOverlayOpen || isHubModalOpen || isJournalOpen} />

        {/* Handheld Expansion Screen Overlay for Toko, Tambang, Evolusi & Pengaturan */}
        {isOverlayOpen && (
          <div
            onClick={() => {
              soundEffects.playDismiss();
              navigate("/");
            }}
            className="absolute inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5 md:p-6 bg-charcoal/55 animate-fade-in"
            role="dialog"
            aria-modal="true"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl max-h-full flex flex-col rounded-[8px] bg-[#F4EFE6] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[6px_6px_0_#18181B] dark:shadow-[6px_6px_0_#000000] overflow-hidden animate-scale-up"
            >
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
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
