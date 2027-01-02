import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { PixelInput } from "../components/ui/PixelInput";
import { CaregiverHubPanel } from "../components/caregiver/CaregiverHubModal";
import { usePetStore } from "../stores/petStore";
import { useUIStore } from "../stores/uiStore";
import { soundEffects } from "../engine/audio/soundEffects";
import { triggerHaptic } from "../utils/haptics";
import { persistenceService } from "../services/persistenceService";
import {
  RpgAlertIcon,
  RpgChatIcon,
  RpgCloseIcon,
  RpgDockIcon,
  RpgDownloadIcon,
  RpgGearIcon,
  RpgPhoneIcon,
  RpgPlayIcon,
  RpgResetIcon,
  RpgShareIcon,
  RpgSoundOffIcon,
  RpgSoundOnIcon,
  RpgUserIcon,
} from "../components/ui/JuroRpgIcons";
import { APK_DOWNLOAD_URL } from "../components/ui/MobileApkInstallPrompt";
import { isNativeCapacitorApp } from "../utils/deviceInput";
import {
  APP_VERSION,
  DEFAULT_RELEASES_PAGE_URL,
  checkForAppUpdate,
  type AppUpdateResult,
} from "../services/appUpdateService";

export const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const name = usePetStore((s) => s.name);
  const actionMenuStyle = useUIStore((s) => s.actionMenuStyle);
  const setActionMenuStyle = useUIStore((s) => s.setActionMenuStyle);
  const graphicsQuality = useUIStore((s) => s.graphicsQuality);
  const setGraphicsQuality = useUIStore((s) => s.setGraphicsQuality);
  const soundEnabled = useUIStore((s) => s.soundEnabled);
  const hapticsEnabled = useUIStore((s) => s.hapticsEnabled);
  const masterVolume = useUIStore((s) => s.masterVolume);
  const bgmVolume = useUIStore((s) => s.bgmVolume);
  const sfxVolume = useUIStore((s) => s.sfxVolume);
  const toggleSound = useUIStore((s) => s.toggleSound);
  const toggleHaptics = useUIStore((s) => s.toggleHaptics);
  const setMasterVolume = useUIStore((s) => s.setMasterVolume);
  const setBgmVolume = useUIStore((s) => s.setBgmVolume);
  const setSfxVolume = useUIStore((s) => s.setSfxVolume);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [hydrationError, setHydrationError] = useState(() =>
    persistenceService.hasHydrationError()
  );
  const [isNativeApp] = useState(isNativeCapacitorApp);
  const [updateCheckState, setUpdateCheckState] = useState<
    "idle" | "checking" | AppUpdateResult["status"]
  >("idle");
  const [updateInfo, setUpdateInfo] = useState<AppUpdateResult | null>(null);

  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isNativeApp) return;
    let active = true;
    void checkForAppUpdate().then((res) => {
      if (!active) return;
      setUpdateInfo(res);
      setUpdateCheckState(res.status);
    });
    return () => {
      active = false;
    };
  }, [isNativeApp]);

  const handleManualCheckUpdate = async () => {
    soundEffects.playClick();
    setUpdateCheckState("checking");
    const res = await checkForAppUpdate({ force: true });
    setUpdateInfo(res);
    setUpdateCheckState(res.status);
    if (res.status === "update-available") {
      soundEffects.playSuccess();
    }
  };

  const handleToggleMute = () => {
    soundEffects.unlockAudio();
    if (!soundEnabled) {
      toggleSound();
      soundEffects.playToggle(true);
    } else {
      soundEffects.playToggle(false);
      toggleSound();
    }
  };

  const RELEASES_PAGE_URL = DEFAULT_RELEASES_PAGE_URL;

  const openExternalUrl = (url: string) => {
    if (typeof document !== "undefined" && isNativeApp) {
      // Pada Android System WebView (supportMultipleWindows=false), klik anchor target=_blank
      // lebih andal memicu intent browser/downloader eksternal daripada window.open(..., noopener)
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleDownloadApk = () => {
    soundEffects.playClick();
    openExternalUrl(APK_DOWNLOAD_URL);
  };

  const handleShareApk = async () => {
    soundEffects.playClick();
    const shareData = {
      title: "JURO Si Pangsit",
      text: "Ayo rawat JURO Si Pangsit bersama di perangkat Android Anda. Unduh APK resminya di sini:",
      url: APK_DOWNLOAD_URL,
    };

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        // Jika pengguna sengaja membatalkan dialog share native, jangan alihkan ke WhatsApp
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    const waText = encodeURIComponent(`${shareData.text} ${APK_DOWNLOAD_URL}`);
    openExternalUrl(`https://api.whatsapp.com/send?text=${waText}`);
  };

  const petNameInput = draftName ?? name;
  const trimmedName = petNameInput.trim();
  const canSaveName = trimmedName.length > 0 && trimmedName !== name;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSaveName) return;
    usePetStore.setState({ name: trimmedName });
    setDraftName(null);
    persistenceService.saveNow();
    setSavedSuccess(true);
    soundEffects.playSuccess();
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => {
      setSavedSuccess(false);
      savedTimerRef.current = null;
    }, 2200);
  };

  const handleConfirmReset = async () => {
    await persistenceService.resetAll();
    setDraftName(null);
    setConfirmingReset(false);
    setHydrationError(false);
    soundEffects.playWarning();
    navigate("/");
  };

  const handleReplayIntro = () => {
    soundEffects.playClick();
    useUIStore.getState().resetIntro();
    navigate("/");
  };

  const handleOpenValleyGuide = () => {
    soundEffects.playClick();
    useUIStore.getState().markIntroSeen();
    useUIStore.getState().startValleyTour();
    navigate("/");
  };

  return (
    <section className="w-full space-y-4 land-short:space-y-2">
      <div className="ui-wood-header juro-page-header px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        <h1 className="font-sans text-sm sm:text-base font-bold uppercase text-[#FFFBEB] tracking-wide flex items-center gap-2 shrink-0">
          <span className="w-7 h-7 rounded-[7px] bg-[#5C3A21] border border-[#2A180B] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] flex items-center justify-center shrink-0">
            <RpgGearIcon size={16} />
          </span>
          <span>Pengaturan</span>
        </h1>
        <button
          type="button"
          onClick={() => {
            soundEffects.playDismiss();
            navigate("/");
          }}
          className="rpg-slot w-8 h-8 rounded-[7px] border border-[#3B2314]/75 bg-[#FFF9ED] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.45)] inline-flex items-center justify-center text-[#2B190E] hover:bg-[#FFF0D8] hover:text-[#C85310] cursor-pointer"
          aria-label="Tutup dan kembali ke Home"
          title="Kembali ke Home"
        >
          <RpgCloseIcon size={14} />
        </button>
      </div>

      <div className="juro-page-body px-4 sm:px-6 pb-6 land-short:pb-3 grid grid-cols-1 md:grid-cols-2 land-short:grid-cols-2 gap-4 sm:gap-5 land-short:gap-2.5 items-stretch">
        {/* Column 1: Profil & Pairing (Unified Cloud + 2P + Buku Harian) */}
        <Card shadowOffset="sm" className="p-4 sm:p-5 land-short:p-2.5 h-full flex flex-col">
          <CaregiverHubPanel />
        </Card>

        {/* Column 2: Nama Juro + Gaya Menu Interaksi + Volume Audio + Panduan & Reset */}
        <div className="flex flex-col gap-4 sm:gap-5 land-short:gap-2.5 h-full">
          {/* Pet Name */}
          <Card shadowOffset="sm" className="p-4 land-short:p-2.5 space-y-2.5 land-short:space-y-1.5">
            <h2 className="font-sans text-xs font-bold uppercase text-charcoal flex items-center gap-2">
              <RpgUserIcon size={15} />
              <span>Nama Juro</span>
            </h2>
            <form onSubmit={handleSaveName} className="flex items-center gap-2.5">
              <div className="flex-1 min-w-0">
                <PixelInput
                  compact
                  hideCounter
                  value={petNameInput}
                  onChange={(e) => setDraftName(e.target.value)}
                  onClear={() => setDraftName("")}
                  placeholder="Nama pet..."
                  isSuccess={savedSuccess}
                />
              </div>
              <Button
                label={savedSuccess ? "Tersimpan" : "Simpan"}
                size="sm"
                variant="primary"
                type="submit"
                disabled={!canSaveName && !savedSuccess}
                className="shrink-0"
              />
            </form>
          </Card>

          {/* Interaction Style */}
          <Card shadowOffset="sm" className="p-4 land-short:p-2.5 space-y-3 land-short:space-y-2">
            <h2 className="font-sans text-xs font-bold uppercase text-charcoal flex items-center gap-2">
              <RpgGearIcon size={15} />
              <span>Gaya Menu Interaksi</span>
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setActionMenuStyle("floating");
                  soundEffects.playPop();
                }}
                className={`console-btn-bevel px-2.5 py-1.5 min-h-[34px] rounded-[7px] border cursor-pointer flex items-center justify-center gap-1.5 ${
                  actionMenuStyle === "floating"
                    ? "bg-[#FFF0DC] border-[#E86A17] text-[#B94D0C] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(154,61,8,0.45)]"
                    : "bg-[#EFE4CE] border-[#3B2314]/60 text-[#2B190E] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1.5px_0_rgba(36,20,9,0.32)] hover:bg-[#E7D8BD] hover:border-[#3B2314]"
                }`}
              >
                <RpgChatIcon size={14} />
                <span className="font-sans text-[11px] font-bold uppercase text-charcoal whitespace-nowrap">
                  Melayang
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActionMenuStyle("dock");
                  soundEffects.playPop();
                }}
                className={`console-btn-bevel px-2.5 py-1.5 min-h-[34px] rounded-[7px] border cursor-pointer flex items-center justify-center gap-1.5 ${
                  actionMenuStyle === "dock"
                    ? "bg-[#FFF0DC] border-[#E86A17] text-[#B94D0C] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(154,61,8,0.45)]"
                    : "bg-[#EFE4CE] border-[#3B2314]/60 text-[#2B190E] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1.5px_0_rgba(36,20,9,0.32)] hover:bg-[#E7D8BD] hover:border-[#3B2314]"
                }`}
              >
                <RpgDockIcon size={14} />
                <span className="font-sans text-[11px] font-bold uppercase text-charcoal whitespace-nowrap">
                  Bilah Bawah
                </span>
              </button>
            </div>

            <div className="pt-2.5 land-short:pt-1.5 border-t border-[#3B2314]/15 space-y-2 land-short:space-y-1.5">
              <h3 className="font-sans text-[11px] font-bold uppercase text-[#5C3D23]">
                Kualitas Grafis 3D
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 land-short:grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "auto", label: "Otomatis" },
                    { id: "low", label: "Ringan" },
                    { id: "balanced", label: "Seimbang" },
                    { id: "high", label: "Tinggi" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setGraphicsQuality(opt.id);
                      soundEffects.playPop();
                    }}
                    className={`console-btn-bevel px-1.5 py-1.5 min-h-[32px] rounded-[7px] border cursor-pointer font-sans text-[10px] font-bold uppercase whitespace-nowrap ${
                      graphicsQuality === opt.id
                        ? "bg-[#FFF0DC] border-[#E86A17] text-[#B94D0C] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(154,61,8,0.45)]"
                        : "bg-[#EFE4CE] border-[#3B2314]/60 text-[#2B190E] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1.5px_0_rgba(36,20,9,0.32)] hover:bg-[#E7D8BD] hover:border-[#3B2314]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {/* Audio & Volume Sliders */}
          <Card shadowOffset="sm" className="p-4 land-short:p-2.5 space-y-3 land-short:space-y-2">
            <div className="flex items-center justify-between gap-2.5">
              <h2 className="font-sans text-xs font-bold uppercase text-charcoal flex items-center gap-2">
                {soundEnabled ? (
                  <RpgSoundOnIcon size={15} />
                ) : (
                  <RpgSoundOffIcon size={15} />
                )}
                <span>Volume Audio</span>
              </h2>
              <Button
                label={soundEnabled ? "Bisukan" : "Aktifkan"}
                size="sm"
                variant="secondary"
                onClick={handleToggleMute}
              />
            </div>

            <div className="pt-2.5 border-t border-[#3B2314]/15 space-y-2.5">
              {[
                {
                  id: "vol-master",
                  label: "Master",
                  value: soundEnabled ? masterVolume : 0,
                  onChange: (val: number) => {
                    soundEffects.unlockAudio();
                    setMasterVolume(val);
                  },
                },
                {
                  id: "vol-bgm",
                  label: "BGM",
                  value: bgmVolume,
                  onChange: (val: number) => {
                    soundEffects.unlockAudio();
                    setBgmVolume(val);
                  },
                },
                {
                  id: "vol-sfx",
                  label: "SFX",
                  value: sfxVolume,
                  onChange: (val: number) => {
                    soundEffects.unlockAudio();
                    setSfxVolume(val);
                  },
                  onCommit: () => {
                    if (useUIStore.getState().soundEnabled) {
                      soundEffects.playClick();
                    }
                  },
                },
              ].map((row) => (
                <div key={row.id} className="flex items-center gap-2.5">
                  <label
                    htmlFor={row.id}
                    className="w-14 shrink-0 font-sans text-xs font-semibold text-[#2D1A0E]"
                  >
                    {row.label}
                  </label>
                  <input
                    id={row.id}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={row.value}
                    onChange={(e) => row.onChange(Number(e.target.value))}
                    onPointerUp={row.onCommit}
                    onKeyUp={row.onCommit}
                    className="flex-1 min-w-0 h-2.5 rounded-[4px] bg-[#E5D8BF] border border-[#3B2314]/60 accent-[#E86A17] cursor-pointer"
                  />
                  <span className="font-mono-hud text-[11px] font-bold text-[#5C3D23] w-9 text-right shrink-0">
                    {row.value}%
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2.5 border-t border-[#3B2314]/15 flex items-center justify-between gap-2.5">
              <span className="font-sans text-xs font-bold uppercase text-[#5C3D23]">
                Getaran Sentuh
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={hapticsEnabled}
                onClick={() => {
                  toggleHaptics();
                  const nextOn = !hapticsEnabled;
                  soundEffects.playToggle(nextOn);
                  if (nextOn) triggerHaptic("confirm");
                }}
                className={`console-btn-bevel px-3 py-1 min-h-[30px] rounded-[7px] border cursor-pointer font-sans text-[11px] font-bold uppercase transition-colors ${
                  hapticsEnabled
                    ? "bg-[#FFF0DC] border-[#E86A17] text-[#B94D0C] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(154,61,8,0.45)]"
                    : "bg-[#EFE4CE] border-[#3B2314]/60 text-[#5C3D23] hover:border-[#3B2314]"
                }`}
              >
                {hapticsEnabled ? "Aktif" : "Nonaktif"}
              </button>
            </div>
          </Card>

          {/* Guide & Reset */}
          <Card shadowOffset="sm" className="p-4 land-short:p-2.5 flex-1 flex flex-col justify-between gap-3.5 land-short:gap-2">
            {hydrationError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-2.5 rounded-[7px] bg-[#FEF3C7] border border-[#9A5B13]/80 shadow-[0_1.5px_0_rgba(120,53,15,0.35)] text-[#78350F]"
              >
                <RpgAlertIcon size={16} className="shrink-0 mt-0.5" />
                <p className="text-[11px] font-semibold leading-snug">
                  Database lokal sedang terkunci untuk mencegah kehilangan data. Muat ulang halaman untuk memulihkan otomatis.
                </p>
              </div>
            )}

            <div className="space-y-2.5">
              <h2 className="font-sans text-xs font-bold uppercase text-charcoal flex items-center gap-2">
                <RpgPlayIcon size={14} />
                <span>Intro & Panduan</span>
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  label="Ulangi Intro"
                  icon={RpgPlayIcon}
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={handleReplayIntro}
                />
                <Button
                  label="Panduan Lembah"
                  icon={RpgPlayIcon}
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={handleOpenValleyGuide}
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#3B2314]/15 flex items-center justify-between gap-2.5">
              <span className="text-xs font-semibold text-[#9E353A] flex items-center gap-1.5">
                <RpgResetIcon size={14} />
                <span>Reset Progres</span>
              </span>

              {confirmingReset ? (
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    label="Yakin"
                    size="sm"
                    variant="danger"
                    onClick={handleConfirmReset}
                  />
                  <Button
                    label="Batal"
                    size="sm"
                    variant="secondary"
                    onClick={() => setConfirmingReset(false)}
                  />
                </div>
              ) : (
                <Button
                  label="Reset Data"
                  size="sm"
                  variant="danger"
                  onClick={() => setConfirmingReset(true)}
                />
              )}
            </div>
          </Card>
        </div>

        {/* Full-width slim footer bar: Android App (.apk) */}
        <Card
          shadowOffset="sm"
          className="md:col-span-2 land-short:col-span-2 p-4 land-short:p-2.5 flex flex-wrap items-center justify-between gap-3.5 land-short:gap-2"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <RpgPhoneIcon size={18} />
            <div className="min-w-0">
              <div className="font-sans text-xs font-bold uppercase text-charcoal leading-tight flex items-center gap-2">
                <span>Aplikasi Android</span>
                {isNativeApp && updateInfo?.status === "update-available" && (
                  <span className="px-1.5 py-0.5 rounded-[5px] bg-[#FFF0DC] border border-[#E86A17] text-[#B94D0C] font-mono-hud text-[10px] font-bold normal-case">
                    v{updateInfo.latestVersion} tersedia
                  </span>
                )}
              </div>
              <div className="font-mono-hud text-[11px] text-[#5C3D23] truncate">
                {isNativeApp ? (
                  <span>
                    v{APP_VERSION} ·{" "}
                    {updateCheckState === "checking"
                      ? "Memeriksa pembaruan..."
                      : updateInfo?.status === "update-available"
                      ? "Pembaruan offline siap diunduh"
                      : updateInfo?.status === "up-to-date"
                      ? "Versi terbaru terpasang"
                      : updateCheckState === "offline"
                      ? "Mode offline aktif"
                      : "Mode Offline & Lanskap Otomatis"}
                  </span>
                ) : (
                  <>
                    Juro-Virtual-Pet.apk · v{APP_VERSION} ·{" "}
                    <a
                      href={RELEASES_PAGE_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-juro-orange"
                    >
                      Rilis GitHub
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isNativeApp ? (
              updateInfo?.status === "update-available" ? (
                <Button
                  label="Unduh Update"
                  icon={RpgDownloadIcon}
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    soundEffects.playClick();
                    openExternalUrl(updateInfo.downloadUrl);
                  }}
                />
              ) : (
                <Button
                  label={updateCheckState === "checking" ? "Memeriksa..." : "Cek Update"}
                  size="sm"
                  variant="secondary"
                  disabled={updateCheckState === "checking"}
                  onClick={() => {
                    void handleManualCheckUpdate();
                  }}
                />
              )
            ) : (
              <Button
                label="Unduh APK"
                icon={RpgDownloadIcon}
                size="sm"
                variant="primary"
                onClick={handleDownloadApk}
              />
            )}
            <Button
              label="Bagikan"
              icon={RpgShareIcon}
              size="sm"
              variant="secondary"
              onClick={handleShareApk}
            />
          </div>
        </Card>
      </div>
    </section>
  );
};
