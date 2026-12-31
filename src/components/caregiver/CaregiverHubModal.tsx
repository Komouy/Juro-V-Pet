import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  RpgAlertIcon,
  RpgBagIcon,
  RpgBathIcon,
  RpgBookIcon,
  RpgCloseIcon,
  RpgCopyIcon,
  RpgFishIcon,
  RpgFoodIcon,
  RpgHandshakeIcon,
  RpgHeartIcon,
  RpgLockIcon,
  RpgLogoutIcon,
  RpgMoonIcon,
  RpgResetIcon,
  RpgToyIcon,
  RpgUsersIcon,
} from "../ui/JuroRpgIcons";
import { useShallow } from "zustand/react/shallow";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import type { CareActionType } from "../../types/caregiver";
import { PixelSegmented } from "../ui/PixelSegmented";
import { PixelInput } from "../ui/PixelInput";
import { HelpHintPopover } from "../ui/HelpHintPopover";
import { Button } from "../ui/Button";
import {
  checkDisplayNameAvailable,
  claimUniqueDisplayName,
  getCloudAccountSnapshot,
  linkAccountWithEmail,
  subscribeCloudAccount,
  type CloudAccountSnapshot,
} from "../../services/supabase/cloudSaveService";
import { persistenceService } from "../../services/persistenceService";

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
  const [nameFeedback, setNameFeedback] = useState<{
    kind: "ok" | "error" | "info";
    text: string;
  } | null>(null);
  const [checkingName, setCheckingName] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkEmail, setLinkEmail] = useState("");
  const [linkPassword, setLinkPassword] = useState("");
  const [linking, setLinking] = useState(false);
  const [linkFeedback, setLinkFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const [cloud, setCloud] = useState<CloudAccountSnapshot>(() =>
    getCloudAccountSnapshot()
  );
  const avatarInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    return subscribeCloudAccount((next) => setCloud(next));
  }, []);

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
  } = useCaregiverStore(
    useShallow((s) => ({
      myProfile: s.myProfile,
      activeRoomCode: s.activeRoomCode,
      partnerProfile: s.partnerProfile,
      pairingStatus: s.pairingStatus,
      connectionState: s.connectionState,
      errorMessage: s.errorMessage,
      activityLogs: s.activityLogs,
      setProfile: s.setProfile,
      setAvatarDataUrl: s.setAvatarDataUrl,
      createRoom: s.createRoom,
      joinRoom: s.joinRoom,
      disconnectRoom: s.disconnectRoom,
    }))
  );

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
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      return;
    }
    void navigator.clipboard
      .writeText(activeRoomCode)
      .then(() => {
        setCopiedCode(true);
        soundEffects.playPop();
        setTimeout(() => setCopiedCode(false), 2000);
      })
      .catch(() => {
        // Clipboard tidak tersedia pada konteks WebView terbatas
      });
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

  const effectiveDisplayName = cloud.displayName.trim() || myProfile?.name || "Perawat";

  const handleSyncCloudNow = async () => {
    soundEffects.playClick();
    setSyncingCloud(true);
    const ok = await persistenceService.syncCloudNow();
    setSyncingCloud(false);
    if (ok) soundEffects.playSuccess();
    else soundEffects.playWarning();
  };

  const handleCheckUniqueName = async () => {
    soundEffects.playClick();
    setCheckingName(true);
    const res = await checkDisplayNameAvailable(editNameValue);
    setCheckingName(false);
    setNameFeedback({
      kind: res.available ? "info" : "error",
      text: res.message,
    });
    if (res.available) soundEffects.playPop();
    else soundEffects.playWarning();
  };

  const handleSaveEditName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editNameValue.trim();
    if (!clean) return;

    if (cloud.configured) {
      soundEffects.playClick();
      setSavingName(true);
      const res = await claimUniqueDisplayName(clean);
      setSavingName(false);
      setNameFeedback({
        kind: res.ok ? "ok" : "error",
        text: res.message,
      });
      if (res.ok && res.displayName) {
        setProfile(res.displayName);
        setIsEditingName(false);
        soundEffects.playSuccess();
      } else {
        soundEffects.playWarning();
      }
      return;
    }

    if (clean.length >= 2 && clean.length <= 20) {
      setProfile(clean);
      setIsEditingName(false);
      setNameFeedback(null);
      soundEffects.playSuccess();
    }
  };

  const handleLinkEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEffects.playClick();
    setLinking(true);
    const res = await linkAccountWithEmail(linkEmail, linkPassword);
    setLinking(false);
    setLinkFeedback({
      kind: res.ok ? "ok" : "error",
      text: res.message,
    });
    if (res.ok) {
      setLinkPassword("");
      setShowLinkForm(false);
      soundEffects.playSuccess();
    } else {
      soundEffects.playWarning();
    }
  };

  return (
    <div className="flex flex-col min-h-0">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#3B2314]/15 dark:border-[#2D2A27] pb-3 mb-3.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <RpgUsersIcon size={16} />
          <div className="min-w-0">
            <h2 className="font-sans text-xs sm:text-sm font-bold uppercase text-charcoal dark:text-white leading-tight truncate">
              Profil &amp; Pairing
            </h2>
            <p className="font-mono-hud text-[11px] text-neutral-600 dark:text-neutral-400 truncate">
              {isPaired ? `Kamar 2P ${activeRoomCode}` : "Perawatan mandiri"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {cloud.configured && (
            <button
              type="button"
              disabled={syncingCloud}
              onClick={handleSyncCloudNow}
              title="Sinkronkan save ke Cloud"
              aria-label="Sinkronkan save ke Cloud"
              className="console-btn-bevel w-7 h-7 rounded-[7px] border border-[#3B2314]/70 bg-[#FFF9ED] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center text-[#2B190E] hover:bg-[#FFF0D8] hover:text-[#C85310] cursor-pointer disabled:opacity-60"
            >
              <RpgResetIcon size={13} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="console-btn-bevel w-7 h-7 rounded-[7px] border border-[#3B2314]/70 dark:border-[#3A3530] bg-[#FFF9ED] dark:bg-[#1C1917] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center text-[#2B190E] hover:bg-[#FFF0D8] hover:text-[#C85310] dark:text-neutral-200 cursor-pointer"
              aria-label="Tutup dialog"
            >
              <RpgCloseIcon size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Console Tab Switcher */}
      <div className="mb-3.5 shrink-0">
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
          {/* Profil Saya & Identitas Cloud (Unboxed, divider-separated) */}
          <div className="space-y-2.5">
            {cloud.errorMessage && (
              <div className="flex items-start gap-2 p-2 rounded-[7px] bg-[#FEF3C7] border-2 border-[#9A5B13] text-[#78350F] shadow-[0_2px_0_#78350F]">
                <RpgAlertIcon size={14} className="shrink-0 mt-0.5" />
                <p className="text-[11px] font-semibold leading-snug">{cloud.errorMessage}</p>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-sans text-[10px] font-bold uppercase text-neutral-500 dark:text-neutral-400">
                    {cloud.configured ? "Nama Pemain" : "Profil Kamu"}
                  </span>
                  {cloud.lastSyncedAt && (
                    <span className="font-mono-hud text-[10px] text-[#6E492B]/80">
                      {new Date(cloud.lastSyncedAt).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  )}
                </div>

                {!isEditingName && (
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <h3 className="font-bold text-charcoal dark:text-white text-sm truncate">
                      {effectiveDisplayName}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setEditNameValue(effectiveDisplayName);
                        setNameFeedback(null);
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
                className="w-10 h-10 rounded-[8px] bg-[#E86A17] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.45)] flex items-center justify-center font-sans font-bold text-sm shrink-0 overflow-hidden cursor-pointer hover:bg-[#D45B0E] transition-colors"
              >
                {myProfile?.avatarDataUrl ? (
                  <img
                    src={myProfile.avatarDataUrl}
                    alt={effectiveDisplayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{effectiveDisplayName.charAt(0).toUpperCase() || "P"}</span>
                )}
              </button>
            </div>

            {isEditingName && (
              <form onSubmit={handleSaveEditName} className="space-y-2">
                <PixelInput
                  compact
                  hideCounter
                  type="text"
                  value={editNameValue}
                  onChange={(e) => {
                    setEditNameValue(e.target.value);
                    setNameFeedback(null);
                  }}
                  placeholder="Nama unik (3-20 karakter)"
                  autoFocus
                  maxLength={20}
                  isSuccess={nameFeedback?.kind === "ok"}
                />
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <Button
                    type="button"
                    label="Batal"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setIsEditingName(false);
                      setNameFeedback(null);
                    }}
                  />
                  {cloud.configured && (
                    <Button
                      type="button"
                      label={checkingName ? "Cek..." : "Cek"}
                      size="sm"
                      variant="secondary"
                      disabled={checkingName || editNameValue.trim().length < 3}
                      onClick={handleCheckUniqueName}
                    />
                  )}
                  <Button
                    type="submit"
                    label={savingName ? "Simpan..." : "Simpan"}
                    size="sm"
                    variant="primary"
                    disabled={savingName || editNameValue.trim().length < 3}
                  />
                </div>
              </form>
            )}

            {nameFeedback && (
              <p
                className={`text-[11px] font-semibold ${
                  nameFeedback.kind === "error"
                    ? "text-rose-700"
                    : nameFeedback.kind === "ok"
                    ? "text-[#15803D]"
                    : "text-[#5C3D23]"
                }`}
              >
                {nameFeedback.text}
              </p>
            )}

            {cloud.configured && (
              <div className="pt-1.5 space-y-2">
                {cloud.isAnonymous ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#6E492B] flex items-center gap-1.5">
                        <RpgLockIcon size={12} />
                        <span>Akun Tamu Otomatis</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          soundEffects.playClick();
                          setShowLinkForm((prev) => !prev);
                          setLinkFeedback(null);
                        }}
                        className="font-sans text-[10px] font-bold uppercase text-juro-orange hover:underline cursor-pointer shrink-0"
                      >
                        {showLinkForm ? "Tutup" : "Tautkan Email"}
                      </button>
                    </div>
                    {showLinkForm && (
                      <form onSubmit={handleLinkEmail} className="space-y-2">
                        <PixelInput
                          compact
                          hideCounter
                          type="email"
                          value={linkEmail}
                          onChange={(e) => setLinkEmail(e.target.value)}
                          placeholder="Email..."
                        />
                        <PixelInput
                          compact
                          hideCounter
                          type="password"
                          value={linkPassword}
                          onChange={(e) => setLinkPassword(e.target.value)}
                          placeholder="Kata sandi (min. 6)"
                        />
                        <div className="flex justify-end">
                          <Button
                            type="submit"
                            label={linking ? "Menautkan..." : "Simpan Akun"}
                            size="sm"
                            variant="primary"
                            disabled={linking || !linkEmail.trim() || linkPassword.length < 6}
                          />
                        </div>
                      </form>
                    )}
                    {linkFeedback && (
                      <p
                        className={`text-[11px] font-semibold ${
                          linkFeedback.kind === "error" ? "text-rose-700" : "text-[#15803D]"
                        }`}
                      >
                        {linkFeedback.text}
                      </p>
                    )}
                  </>
                ) : (
                  cloud.email && (
                    <div className="text-[11px] font-semibold text-[#5C3D23] truncate">
                      Email: <span className="font-mono-hud text-[#2D1A0E]">{cloud.email}</span>
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          {/* Status Kemitraan */}
          {isPaired ? (
            <div className="p-3 rounded-[8px] bg-[#FFF5E9] dark:bg-[#231B16] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`font-sans text-[11px] font-bold uppercase truncate ${connectionMeta.textClass}`}
                  >
                    Kamar Pairing · {connectionMeta.label}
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
              <div className="flex items-center justify-between rounded-[7px] bg-[#FFF9ED] dark:bg-[#1C1917] border-2 border-[#3B2314] dark:border-[#3A3530] shadow-[inset_0_2px_0_#FFFFFF,0_2px_0_#241409] p-2.5">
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
              <div className="pt-3 border-t-2 border-[#3B2314]/20 space-y-2">
                <div className="flex items-center gap-1.5">
                  <h4 className="font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white">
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
              <div className="pt-3 border-t-2 border-[#3B2314]/20 space-y-2">
                <h4 className="font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white">
                  Gabung Kamar
                </h4>
                <form onSubmit={handleStartJoinRoom} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <PixelInput
                      compact
                      hideCounter
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="Kode Pairing..."
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={pairingStatus === "loading" || !joinCodeInput.trim()}
                    label="Gabung"
                    variant="primary"
                    size="sm"
                    className="shrink-0"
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
                  className="p-2.5 rounded-[8px] bg-[#EFE4CE] dark:bg-[#141210] border-2 border-[#3B2314]/85 dark:border-[#3A3530] shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_2px_0_#241409] flex items-start gap-2.5"
                >
                  <span className="p-1.5 rounded-[6px] bg-[#FFF9ED] dark:bg-[#1C1917] border-2 border-[#3B2314] dark:border-[#3A3530] shrink-0 mt-0.5">
                    {getActionIcon(log.actionType)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="font-semibold text-xs text-charcoal dark:text-white truncate inline-flex items-center gap-1.5">
                        <span className="truncate">{log.caregiverName}</span>
                        {isMe && (
                          <span className="px-1 py-0.2 rounded-[4px] bg-[#FFF0DC] border border-[#E86A17]/60 text-[9px] font-bold uppercase text-[#B94D0C] shrink-0">
                            Kamu
                          </span>
                        )}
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
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Profil dan Pairing Pengasuh"
      onClick={onClose}
      className="fixed inset-0 z-100 flex items-center justify-center p-3 sm:p-4 bg-[#1A1008]/60 select-none animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ui-wood-shell juro-modal-shell relative w-full max-w-md land-short:max-w-lg rounded-[12px] p-1.5 land-short:p-1 max-h-[calc(100dvh-1.25rem)] overflow-y-auto overflow-x-hidden animate-scale-up"
      >
        <div className="ui-parchment-well rounded-[8px] p-4">
          <CaregiverHubPanel onClose={onClose} />
        </div>
      </div>
    </div>,
    document.body
  );
};
