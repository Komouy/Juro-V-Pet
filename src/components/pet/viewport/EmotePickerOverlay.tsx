import React, { useEffect } from "react";
import { X } from "lucide-react";
import {
  ALL_EMOTES,
  getEmoteById,
  type EmoteId,
} from "../../../data/emoteCatalog";
import {
  PAIR_EMOTE_INVITE_TTL_MS,
  type PairEmoteInvite,
} from "../../../domain/pet/emoteEngine";

interface EmotePickerOverlayProps {
  open: boolean;
  anchorPos?: { x: number; y: number };
  isPaired: boolean;
  isPartnerOnline: boolean;
  activeEmoteId: EmoteId | null;
  onSelectEmote: (emoteId: EmoteId) => void;
  onClose: () => void;
}

const DumplingBase: React.FC<{ fill?: string; shade?: string }> = ({
  fill = "#FFF7ED",
  shade = "#FDE6C4",
}) => (
  <>
    {/* Dumpling top pleat */}
    <path
      d="M10.2 6.8c.5-1.5 1.1-2.2 1.8-2.2s1.3.7 1.8 2.2"
      fill={fill}
      stroke="#3B2314"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Soft round dumpling body */}
    <path
      d="M4.2 14.8c0-4.4 3.4-8.1 7.8-8.1s7.8 3.7 7.8 8.1c0 2.9-2.5 4.7-7.8 4.7s-7.8-1.8-7.8-4.7Z"
      fill={fill}
      stroke="#3B2314"
      strokeWidth="1.5"
    />
    {/* Subtle warm bottom shading */}
    <path
      d="M5.5 16.5c1.4 1.6 3.8 2.2 6.5 2.2s5.1-.6 6.5-2.2"
      stroke={shade}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </>
);

const EmoteGlyph: React.FC<{ id: EmoteId }> = ({ id }) => {
  switch (id) {
    case "cheer":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" aria-hidden="true">
          <DumplingBase />
          {/* Happy curved eyes */}
          <path d="M7.8 13.1c.6-1 1.6-1 2.2 0m4 0c.6-1 1.6-1 2.2 0" stroke="#3B2314" strokeWidth="1.55" strokeLinecap="round" />
          {/* Warm blush */}
          <ellipse cx="7.2" cy="14.7" rx="1.35" ry="0.85" fill="#F48FA6" opacity="0.85" />
          <ellipse cx="16.8" cy="14.7" rx="1.35" ry="0.85" fill="#F48FA6" opacity="0.85" />
          {/* Open joyful smile */}
          <path d="M10.1 14.9c.5 1.3 3.3 1.3 3.8 0Z" fill="#FB7185" stroke="#3B2314" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
    case "shy":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" aria-hidden="true">
          <DumplingBase fill="#FFF5F7" shade="#FBCFE8" />
          {/* Soft shiny eyes */}
          <circle cx="9.2" cy="12.9" r="1.25" fill="#3B2314" />
          <circle cx="8.8" cy="12.4" r="0.45" fill="#FFFFFF" />
          <circle cx="14.8" cy="12.9" r="1.25" fill="#3B2314" />
          <circle cx="14.4" cy="12.4" r="0.45" fill="#FFFFFF" />
          {/* Deep rosy blush ovals with shy hash marks */}
          <ellipse cx="7.1" cy="14.8" rx="1.7" ry="1.05" fill="#F472B6" opacity="0.85" />
          <ellipse cx="16.9" cy="14.8" rx="1.7" ry="1.05" fill="#F472B6" opacity="0.85" />
          {/* Tiny bashful w-smile */}
          <path d="M10.7 15.2c.35.4.95.4 1.3 0 .35.4.95.4 1.3 0" stroke="#3B2314" strokeWidth="1.35" strokeLinecap="round" />
        </svg>
      );
    case "surprised":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" aria-hidden="true">
          <DumplingBase />
          {/* Wide startled eyes with bright catchlights */}
          <circle cx="9.1" cy="12.6" r="1.55" fill="#3B2314" />
          <circle cx="8.6" cy="12.0" r="0.55" fill="#FFFFFF" />
          <circle cx="14.9" cy="12.6" r="1.55" fill="#3B2314" />
          <circle cx="14.4" cy="12.0" r="0.55" fill="#FFFFFF" />
          {/* Startled O mouth */}
          <ellipse cx="12" cy="15.8" rx="1.25" ry="1.6" fill="#EA580C" stroke="#3B2314" strokeWidth="1.25" />
          {/* Glistening sweat drop */}
          <path d="M18.6 7.4c.9 1.3.9 2.5 0 3a1.25 1.25 0 0 1-1.6-1.1c0-.7.7-1.3 1.6-1.9Z" fill="#38BDF8" stroke="#3B2314" strokeWidth="1.15" />
          <circle cx="18.1" cy="9.1" r="0.35" fill="#FFFFFF" />
        </svg>
      );
    case "grumpy":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" aria-hidden="true">
          <DumplingBase fill="#FFF5F2" shade="#FECACA" />
          {/* Fierce slanted eyes */}
          <path d="M7.6 11.9 10.4 13.1M16.4 11.9 13.6 13.1" stroke="#3B2314" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="9.2" cy="13.2" r="0.9" fill="#3B2314" />
          <circle cx="14.8" cy="13.2" r="0.9" fill="#3B2314" />
          {/* Flushed red cheeks */}
          <ellipse cx="7.2" cy="14.8" rx="1.35" ry="0.85" fill="#EF4444" opacity="0.72" />
          <ellipse cx="16.8" cy="14.8" rx="1.35" ry="0.85" fill="#EF4444" opacity="0.72" />
          {/* Pouty frown */}
          <path d="M10.1 16.1a2.4 2.4 0 0 1 3.8 0" stroke="#3B2314" strokeWidth="1.45" strokeLinecap="round" />
          {/* Anger puff mark */}
          <path d="M17.5 6.4 18.8 7.7M19.2 6.2 17.8 7.8" stroke="#EF4444" strokeWidth="1.35" strokeLinecap="round" />
        </svg>
      );
    case "pair-highfive":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" aria-hidden="true">
          {/* Two little clapping hands + impact rays */}
          <path
            d="M5.6 19.2 9.4 10.8a1.55 1.55 0 0 1 2.8 1.3l-1.9 4.5"
            fill="#FEF3C7"
            stroke="#3B2314"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18.4 19.2 14.6 10.8a1.55 1.55 0 0 0-2.8 1.3l1.9 4.5"
            fill="#FED7AA"
            stroke="#3B2314"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12 3.8v2.5M7.8 5.4l1.4 1.8M16.2 5.4l-1.4 1.8" stroke="#EA580C" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case "pair-hug":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M12 20s-7.4-4.5-7.4-9.5a4.1 4.1 0 0 1 7.4-2.4 4.1 4.1 0 0 1 7.4 2.4C19.4 15.5 12 20 12 20Z"
            fill="#FDA4AF"
            stroke="#3B2314"
            strokeWidth="1.55"
            strokeLinejoin="round"
          />
          <path d="M8.8 11.4c.5-.7 1.3-.7 1.8 0m2.8 0c.5-.7 1.3-.7 1.8 0" stroke="#3B2314" strokeWidth="1.35" strokeLinecap="round" />
          <path d="M10.8 13.8a1.6 1.6 0 0 0 2.4 0" stroke="#3B2314" strokeWidth="1.25" strokeLinecap="round" />
        </svg>
      );
  }
};

export const EmotePickerOverlay: React.FC<EmotePickerOverlayProps> = ({
  open,
  isPaired,
  isPartnerOnline,
  activeEmoteId,
  onSelectEmote,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const pairingReady = isPaired && isPartnerOnline;

  return (
    <div
      className="fixed inset-0 z-[72] pointer-events-auto"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        role="dialog"
        aria-label="Ekspresi Juro"
        style={{ top: "calc(env(safe-area-inset-top) + 3.15rem)" }}
        className="fixed left-1/2 -translate-x-1/2 max-w-[min(28rem,calc(100vw-2rem))] animate-keycap-settle flex items-center gap-1 rounded-full bg-[#24160E]/60 [@media(hover:hover)]:bg-[#24160E]/32 [@media(hover:hover)]:backdrop-blur-md border border-[#FFFDF7]/25 px-1.5 py-1 shadow-[0_4px_14px_rgba(36,22,14,0.16)] select-none"
      >
        <div className="flex flex-nowrap items-center gap-0.5 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ALL_EMOTES.map((emote, idx) => {
            const isPairingEmote = emote.category === "pairing";
            const prevIsGeneral = idx > 0 && ALL_EMOTES[idx - 1].category === "general";
            const disabled = isPairingEmote && !pairingReady;
            const isActive = activeEmoteId === emote.id;
            return (
              <React.Fragment key={emote.id}>
                {isPairingEmote && prevIsGeneral && (
                  <span
                    aria-hidden="true"
                    className="shrink-0 w-px h-4 mx-1 bg-[#FFFDF7]/25"
                  />
                )}
                <button
                  type="button"
                  disabled={disabled}
                  title={
                    disabled
                      ? isPaired
                        ? "Menunggu rekan daring"
                        : "Khusus mode pairing"
                      : emote.label
                  }
                  onClick={() => {
                    onSelectEmote(emote.id);
                    onClose();
                  }}
                  className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold leading-none transition-colors ${
                    isActive
                      ? "bg-[#FFFDF7]/90 text-[#3B2314]"
                      : disabled
                      ? "opacity-40 cursor-not-allowed text-[#FFFDF7]/85"
                      : "text-[#FFFDF7] hover:bg-[#FFFDF7]/18"
                  }`}
                >
                  <EmoteGlyph id={emote.id} />
                  <span className="whitespace-nowrap">{emote.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <span aria-hidden="true" className="shrink-0 w-px h-4 bg-[#FFFDF7]/25" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup menu ekspresi"
          className="shrink-0 w-6 h-6 rounded-full text-[#FFFDF7]/90 hover:bg-[#FFFDF7]/18 flex items-center justify-center transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

interface PairEmoteInviteToastProps {
  invite: PairEmoteInvite | null;
  onAccept: () => void;
  onDismiss: () => void;
}

export const PairEmoteInviteToast: React.FC<PairEmoteInviteToastProps> = ({
  invite,
  onAccept,
  onDismiss,
}) => {
  useEffect(() => {
    if (!invite) return;
    const expiresAt = invite.createdAt + PAIR_EMOTE_INVITE_TTL_MS;
    const remainingMs = Math.max(0, expiresAt - Date.now());
    const timer = window.setTimeout(() => {
      onDismiss();
    }, remainingMs);
    return () => window.clearTimeout(timer);
  }, [invite, onDismiss]);

  if (!invite) return null;

  const def = getEmoteById(invite.emoteId);
  if (!def) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{ top: "max(0.75rem, env(safe-area-inset-top))" }}
      className="fixed left-1/2 -translate-x-1/2 z-[74] pointer-events-auto ui-panel-parchment animate-keycap-settle rounded-xl px-2.5 py-1.5 flex items-center gap-2 max-w-[calc(100vw-1.5rem)]"
    >
      <EmoteGlyph id={invite.emoteId} />
      <span className="text-[11px] font-bold text-[#3B2314] whitespace-nowrap">
        {invite.fromName} mengajak {def.label}
      </span>
      <button
        type="button"
        onClick={onAccept}
        className="ui-keycap px-2.5 py-1 rounded-lg bg-[#EA580C] text-[#FFFDF7] border-[#3B2314] text-[11px] font-bold hover:bg-[#D94E08]"
      >
        Balas
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Abaikan ajakan ekspresi"
        className="w-6 h-6 rounded-md border border-[#3B2314]/45 bg-[#FFFDF7] text-[#3B2314] flex items-center justify-center hover:bg-[#F5EBD8]"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
