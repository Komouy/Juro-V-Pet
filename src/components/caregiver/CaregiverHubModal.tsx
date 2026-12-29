import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  RpgBagIcon,
  RpgBathIcon,
  RpgBookIcon,
  RpgCloseIcon,
  RpgCopyIcon,
  RpgFishIcon,
  RpgFoodIcon,
  RpgHandshakeIcon,
  RpgHeartIcon,
  RpgLogoutIcon,
  RpgMoonIcon,
  RpgToyIcon,
  RpgUsersIcon,
} from "../ui/JuroRpgIcons";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import type { CareActionType } from "../../types/caregiver";
import { PixelSegmented } from "../ui/PixelSegmented";
import { PixelInput } from "../ui/PixelInput";
import { HelpHintPopover } from "../ui/HelpHintPopover";
import { Button } from "../ui/Button";

interface CaregiverHubModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function getActionIcon(type: CareActionType) {
  switch (type) {
    case "feed":
      return <RpgFoodIcon size={15} />;
    case "bath":
      return <RpgBathIcon size={15} />;
    case "play":
      return <RpgToyIcon size={15} />;
    case "sleep":
    case "wake":
      return <RpgMoonIcon size={14} />;
    case "pet":
      return <RpgHeartIcon size={14} />;
    case "fishing":
      return <RpgFishIcon size={15} />;
    case "shop":
    case "skin":
    case "accessory":
      return <RpgBagIcon size={14} />;
    default:
      return <RpgHandshakeIcon size={15} />;
  }
}

function formatTimeAgo(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m yang lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}j yang lalu`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay}h yang lalu`;
}

/**
 * Reusable Caregiver profile, 2P pairing, and care log panel.
 * Embedded inline in SettingsPage and reused by CaregiverHubModal.
 */
export const CaregiverHubPanel: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<"pairing" | "logs">("pairing");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState("");
  const avatarInputRef = React.useRef<HTMLInputElement>(null);

  const {
    myProfile,
    activeRoomCode,
    partnerProfile,
    pairingStatus,
    connectionState,
    errorMessage,
    activityLogs,
    setProfile,
    setAvatarDataUrl,
    createRoom,
    joinRoom,
    disconnectRoom,
  } = useCaregiverStore();

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) return;
      const img = new Image();
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
        setAvatarDataUrl(dataUrl);
        soundEffects.playSuccess();
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const isPaired = activeRoomCode !== null;

  const connectionMeta = (() => {
    switch (connectionState) {
      case "connected":
        return {
          textClass: "text-emerald-800 dark:text-emerald-300",
          label: "Tersambung",
        };
      case "connecting":
      case "reconnecting":
        return {
          textClass: "text-amber-700 dark:text-amber-300",
          label: connectionState === "connecting" ? "Menyambungkan..." : "Menyambung kembali...",
        };
      default:
        return {
          textClass: "text-rose-700 dark:text-rose-400",
          label: "Terputus",
        };
    }
  })();

  const handleCopyCode = () => {
    if (!activeRoomCode) return;
    navigator.clipboard.writeText(activeRoomCode);
    setCopiedCode(true);
    soundEffects.playPop();
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleStartCreateRoom = async () => {
    soundEffects.playClick();
    await createRoom();
  };

  const handleStartJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    soundEffects.playClick();
    await joinRoom(joinCodeInput);
  };

  const handleSaveEditName = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editNameValue.trim();
    if (clean.length >= 2 && clean.length <= 20) {
      setProfile(clean);
      setIsEditingName(false);
      soundEffects.playSuccess();
    }
  };

  return (
    <div className="flex flex-col min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between border-b-2 border-[#8B5A2B]/25 dark:border-[#232328] pb-3 mb-3 shrink-0">
        <div className="flex items-center gap-2">
          <RpgUsersIcon size={17} />
          <div>
            <h2 className="font-sans text-xs sm:text-sm font-bold uppercase text-charcoal dark:text-white leading-tight">
              Profil &amp; Perawat
            </h2>
            <p className="font-mono-hud text-[11px] text-neutral-600 dark:text-neutral-400">
              {isPaired ? `Kamar 2P (${activeRoomCode})` : "Perawatan mandiri"}
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="console-btn-bevel w-8 h-8 rounded-[4px] border-2 border-charcoal dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#09090B] shadow-[0_2px_0_#18181B] inline-flex items-center justify-center text-charcoal hover:text-juro-orange dark:text-neutral-200 cursor-pointer"
            aria-label="Tutup dialog"
          >
            <RpgCloseIcon size={15} />
          </button>
        )}
      </div>

      {/* Console Tab Switcher */}
      <div className="mb-3 shrink-0">
        <PixelSegmented
          fullWidth
          className="w-full"
          size="sm"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: "pairing", label: "Profil & 2P" },
            {
              value: "logs",
              label: "Buku Harian",
            },
          ]}
        />
      </div>

      {/* Tab 1: Kemitraan (Pairing) */}
      {activeTab === "pairing" && (
        <div className="space-y-3">
          {/* Profil Saya Card */}
          <div className="p-3 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal/80 dark:border-[#232328]">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="font-sans text-[10px] font-bold uppercase text-neutral-600 dark:text-neutral-400">
                  Profil kamu
                </span>
                {isEditingName ? (
                  <form onSubmit={handleSaveEditName} className="flex items-center gap-2 mt-1.5">
                    <div className="flex-1 min-w-0">
                      <PixelInput
                        compact
                        hideCounter
                        type="text"
                        value={editNameValue}
                        onChange={(e) => setEditNameValue(e.target.value)}
                        autoFocus
                        maxLength={20}
                      />
                    </div>
                    <Button type="submit" label="Simpan" size="sm" variant="accent" />
                  </form>
                ) : (
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <h3 className="font-bold text-charcoal dark:text-white text-sm truncate">
                      {myProfile?.name || "Perawat"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setEditNameValue(myProfile?.name || "");
                        setIsEditingName(true);
                      }}
                      className="font-sans text-[10px] font-bold uppercase text-juro-orange hover:underline cursor-pointer"
                    >
                      Ubah
                    </button>
                    {myProfile?.avatarDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarDataUrl(null);
                          soundEffects.playDismiss();
                        }}
                        className="font-sans text-[10px] font-bold uppercase text-neutral-500 hover:text-rose-600 hover:underline cursor-pointer"
                      >
                        Hapus Foto
                      </button>
                    )}
                  </div>
                )}
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarFileChange}
                className="hidden"
                aria-label="Unggah foto profil"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                title="Klik untuk unggah foto profil"
                aria-label="Unggah foto profil"
                className="w-11 h-11 rounded-[6px] bg-juro-orange text-white border-2 border-charcoal flex items-center justify-center font-sans font-bold text-sm shrink-0 overflow-hidden cursor-pointer hover:ring-2 hover:ring-juro-orange/50 transition-shadow"
              >
                {myProfile?.avatarDataUrl ? (
                  <img
                    src={myProfile.avatarDataUrl}
                    alt={myProfile.name || "Foto profil"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{myProfile?.name?.charAt(0).toUpperCase() || "P"}</span>
                )}
              </button>
            </div>
          </div>

          {/* Status Kemitraan */}
          {isPaired ? (
            <div className="p-3 rounded-[6px] bg-[#FFF5E9] dark:bg-[#231B16] border-2 border-juro-orange shadow-[0_2px_0_#C2410C] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`font-sans text-[11px] font-bold uppercase truncate ${connectionMeta.textClass}`}
                  >
                    Kamar Pairing ({connectionMeta.label})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={disconnectRoom}
                  className="flex items-center gap-1 font-sans text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  <RpgLogoutIcon size={14} />
                  Putuskan
                </button>
              </div>

              {/* Kode Pairing Box */}
              <div className="flex items-center justify-between rounded-[4px] bg-[#FDFBF7] dark:bg-[#09090B] border-2 border-charcoal dark:border-[#232328] p-2.5">
                <div>
                  <span className="font-sans text-[10px] uppercase text-neutral-500 dark:text-neutral-400 block">
                    Kode pairing
                  </span>
                  <span className="font-mono-hud text-base font-bold text-charcoal dark:text-white tracking-wider">
                    {activeRoomCode}
                  </span>
                </div>
                <Button
                  type="button"
                  onClick={handleCopyCode}
                  icon={RpgCopyIcon}
                  label={copiedCode ? "Tersalin" : "Salin"}
                  size="sm"
                  variant="secondary"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-sans text-[11px] font-bold uppercase text-[#2D1A0E]">
                  {partnerProfile ? `${myProfile?.name} & ${partnerProfile.name}` : "Menunggu Pasangan"}
                </span>
                <HelpHintPopover
                  label="Info Kamar Pairing"
                  text={
                    partnerProfile
                      ? `Juro dirawat bersama oleh ${myProfile?.name} dan ${partnerProfile.name}.`
                      : "Bagikan kode di atas agar teman atau pasangan bisa bergabung."
                  }
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Buat Kamar Baru */}
              <div className="p-3 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal/80 dark:border-[#232328] space-y-2">
                <div className="flex items-center gap-1.5">
                  <h4 className="font-sans text-xs font-bold uppercase text-charcoal dark:text-white">
                    Buat Kamar Baru
                  </h4>
                  <HelpHintPopover
                    label="Info Buat Kamar"
                    text="Dapatkan kode untuk merawat Juro bersama secara sinkron."
                  />
                </div>
                <Button
                  type="button"
                  onClick={handleStartCreateRoom}
                  disabled={pairingStatus === "loading"}
                  label={pairingStatus === "loading" ? "Membuat..." : "Buat Kode Pairing"}
                  variant="accent"
                  size="sm"
                  className="w-full"
                />
              </div>

              {/* Gabung Kamar Pasangan */}
              <div className="p-3 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal/80 dark:border-[#232328] space-y-2">
                <h4 className="font-sans text-xs font-bold uppercase text-charcoal dark:text-white">
                  Gabung Kamar
                </h4>
                <form onSubmit={handleStartJoinRoom} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <PixelInput
                      compact
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="Contoh: JURO-5821"
                      className="uppercase"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={pairingStatus === "loading" || !joinCodeInput.trim()}
                    label="Gabung"
                    variant="primary"
                    size="sm"
                  />
                </form>
              </div>

              {errorMessage && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 text-center">
                  {errorMessage}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Buku Harian Asuh */}
      {activeTab === "logs" && (
        <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
          {activityLogs.length === 0 ? (
            <div className="p-5 flex flex-col items-center gap-2 text-neutral-500">
              <RpgBookIcon size={28} className="opacity-60" />
              <div className="flex items-center gap-1.5">
                <p className="font-sans text-xs font-bold uppercase text-charcoal dark:text-neutral-300">
                  Belum ada riwayat
                </p>
                <HelpHintPopover
                  label="Info Buku Harian"
                  text="Aktivitas perawatan Juro akan tercatat di sini."
                  align="center"
                />
              </div>
            </div>
          ) : (
            activityLogs.map((log) => {
              const isMe = log.caregiverId === myProfile?.id;
              return (
                <div
                  key={log.id}
                  className="p-2.5 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal/75 dark:border-[#232328] flex items-start gap-2.5"
                >
                  <span className="p-1.5 rounded-[3px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/60 dark:border-[#232328] shrink-0 mt-0.5">
                    {getActionIcon(log.actionType)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="font-semibold text-xs text-charcoal dark:text-white truncate">
                        {log.caregiverName} {isMe && "(Kamu)"}
                      </span>
                      <span className="font-mono-hud text-[11px] text-neutral-500 shrink-0">
                        {formatTimeAgo(log.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-snug">
                      {log.description}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export const CaregiverHubModal: React.FC<CaregiverHubModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-100 flex items-center justify-center p-3 sm:p-4 bg-charcoal/65 select-none animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ui-wood-shell relative w-full max-w-md rounded-[14px] p-1.5 max-h-[85vh] overflow-y-auto animate-scale-up"
      >
        <div className="ui-parchment-well rounded-[10px] p-4">
          <CaregiverHubPanel onClose={onClose} />
        </div>
      </div>
    </div>,
    document.body
  );
};
