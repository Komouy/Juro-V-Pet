import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
// Diizinkan secara eksplisit oleh pengguna: tombol toggle obrolan ini boleh menggunakan ikon dari lucide-react
import { MessageSquare } from "lucide-react";
import { RpgCloseIcon, RpgSendIcon } from "../ui/JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { usePetStore } from "../../stores/petStore";
import { usePartnerPetStore } from "../../stores/partnerPetStore";
import { useUIStore } from "../../stores/uiStore";
import { isNightWeather, isRainingWeather } from "../../types/ui";
import { isBedtimeHour } from "../../utils/timeOfDay";
import {
  CHAT_MAX_LENGTH,
  evaluateJuroChatReply,
  rollNextSpontaneousWindow,
  validateChatMessageSend,
} from "../../domain/chat/juroChatCadence";
import {
  generateJuroMonologue,
  type PetChatContext,
} from "../../services/geminiService";

const PET_REPLY_PREFIX = "pet_reply:";
const IDLE_FADE_MS = 18_000;
const MAX_DISPLAY_MESSAGES = 28;

export interface RobloxChatOverlayProps {
  visible?: boolean;
  defaultOpen?: boolean;
  /** Optional scene context so Juro's occasional reply stays grounded (e.g. Toko Pangsit). */
  sceneLabel?: string;
  /** Called whenever local Juro sends a reply so the 3D speech bubble can also reflect it. */
  onJuroReply?: (reply: string) => void;
  className?: string;
}

interface ChatFeedItem {
  id: string;
  sender: string;
  text: string;
  timestamp: number;
  kind: "mine" | "partner" | "pet" | "partner_pet";
}

function buildLocalPetContext(petName: string, ownerName?: string): PetChatContext {
  const pet = usePetStore.getState();
  const weather = useUIStore.getState().weather;
  const autoRaining = useUIStore.getState().autoRaining;
  const now = new Date();
  const cg = useCaregiverStore.getState().getCaregiverRelationship();

  return {
    name: petName,
    hunger: pet.hunger,
    energy: pet.energy,
    cleanliness: pet.cleanliness,
    happiness: pet.happiness,
    affection: pet.affection,
    currentState: pet.currentState,
    level: pet.level,
    isSleeping: pet.currentState === "sleep",
    isEating: pet.currentState === "eating",
    isPlaying: pet.currentState === "play",
    isNight: isNightWeather(weather, now),
    isNightSleepy: isBedtimeHour(now),
    isRaining: isRainingWeather(weather, autoRaining),
    caregiverRelationship: ownerName
      ? { ...cg, myCaregiverName: ownerName }
      : cg,
  };
}

/**
 * Translucent collapsible Roblox-style live chat overlay pinned top-left
 * right under StatBars. Supports both Solo and Pairing (Valley & Toko Pangsit),
 * with rate-limited periodic Juro chime-in (15s on mention, 90-150s spontaneous).
 */
export const RobloxChatOverlay: React.FC<RobloxChatOverlayProps> = ({
  visible = true,
  defaultOpen = false,
  sceneLabel,
  onJuroReply,
  className = "",
}) => {
  const activeRoomCode = useCaregiverStore((s) => s.activeRoomCode);
  const myProfile = useCaregiverStore((s) => s.myProfile);
  const activityLogs = useCaregiverStore((s) => s.activityLogs);
  const recordAction = useCaregiverStore((s) => s.recordAction);
  const myPetName = usePetStore((s) => s.name);
  const partnerPet = usePartnerPetStore((s) => s.partnerPet);

  const isPaired = Boolean(activeRoomCode);
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [input, setInput] = useState("");
  const [isJuroThinking, setIsJuroThinking] = useState(false);
  const [rateNotice, setRateNotice] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [soloMessages, setSoloMessages] = useState<ChatFeedItem[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lastSeenTimestamp, setLastSeenTimestamp] = useState(() => Date.now());

  const mountedRef = useRef(true);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastJuroReplyAtRef = useRef<number>(0);
  const nextSpontaneousAtRef = useRef<number>(0);
  const isJuroThinkingRef = useRef<boolean>(false);
  const recentSentTimestampsRef = useRef<number[]>([]);
  const rateNoticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    if (nextSpontaneousAtRef.current === 0) {
      nextSpontaneousAtRef.current = rollNextSpontaneousWindow(Date.now());
    }
    return () => {
      mountedRef.current = false;
      if (rateNoticeTimerRef.current !== null) {
        window.clearTimeout(rateNoticeTimerRef.current);
      }
    };
  }, []);

  const messages = useMemo<ChatFeedItem[]>(() => {
    if (!isPaired) {
      return soloMessages.slice(-MAX_DISPLAY_MESSAGES);
    }
    return activityLogs
      .filter((log) => log.actionType === "message")
      .slice(0, MAX_DISPLAY_MESSAGES)
      .reverse()
      .map((log): ChatFeedItem => {
        const isPetReply = Boolean(log.itemUsedName?.startsWith(PET_REPLY_PREFIX));
        const sender = isPetReply
          ? (log.itemUsedName ?? "").slice(PET_REPLY_PREFIX.length) || myPetName
          : log.caregiverName;
        const isPartnerPet =
          isPetReply && Boolean(partnerPet?.name) && sender === partnerPet?.name;
        const kind: ChatFeedItem["kind"] = isPetReply
          ? isPartnerPet
            ? "partner_pet"
            : "pet"
          : log.caregiverId === myProfile?.id
          ? "mine"
          : "partner";
        return {
          id: log.id,
          sender,
          text: log.description,
          timestamp: log.timestamp,
          kind,
        };
      });
  }, [activityLogs, isPaired, myPetName, myProfile?.id, partnerPet?.name, soloMessages]);

  const newestTimestamp =
    messages.length > 0 ? messages[messages.length - 1].timestamp : 0;

  const hasUnread = !isOpen && newestTimestamp > lastSeenTimestamp;

  useEffect(() => {
    if (!isOpen) return;
    scrollEndRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [isOpen, messages.length]);

  useEffect(() => {
    if (!visible || !isOpen || newestTimestamp === 0) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isOpen, newestTimestamp, visible]);

  const handleToggleOpen = useCallback(() => {
    soundEffects.playClick();
    setIsOpen((prev) => {
      const next = !prev;
      const seenAt = Math.max(Date.now(), newestTimestamp);
      setLastSeenTimestamp(seenAt);
      if (next) {
        setNowMs(Date.now());
      }
      return next;
    });
  }, [newestTimestamp]);

  const showRateNotice = useCallback((message: string) => {
    setRateNotice(message);
    if (rateNoticeTimerRef.current !== null) {
      window.clearTimeout(rateNoticeTimerRef.current);
    }
    rateNoticeTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setRateNotice(null);
      rateNoticeTimerRef.current = null;
    }, 1800);
  }, []);

  const triggerJuroReplyAsync = useCallback(
    (
      messageText: string,
      senderName: string,
      reason: "mention" | "spontaneous",
      roomAtSend: string | null
    ) => {
      if (isJuroThinkingRef.current) return;
      isJuroThinkingRef.current = true;
      setIsJuroThinking(true);

      const ctx = buildLocalPetContext(myPetName, senderName);
      const sceneHint = sceneLabel ? ` Saat ini sedang berada di ${sceneLabel}.` : "";
      const prompt =
        reason === "mention"
          ? `${senderName} memanggilmu dan berkata: "${messageText}".${sceneHint} Balas hangat, imut, dan ringkas dalam 1 kalimat pendek.`
          : `${senderName} sedang mengobrol: "${messageText}".${sceneHint} Ikut menimpali singkat, polos, dan ramah dalam 1 kalimat pendek.`;

      void (async () => {
        try {
          const reply = await generateJuroMonologue(ctx, prompt);
          if (!mountedRef.current) return;
          if (roomAtSend && useCaregiverStore.getState().activeRoomCode !== roomAtSend) {
            return;
          }

          const cleanReply = reply.trim();
          if (!cleanReply) return;

          const curState = usePetStore.getState().currentState;
          if (curState === "idle" || curState === "wander") {
            usePetStore.getState().setBehaviorState("happy");
          }

          onJuroReply?.(cleanReply);

          if (roomAtSend) {
            await recordAction(
              "message",
              cleanReply,
              undefined,
              `${PET_REPLY_PREFIX}${myPetName}`
            );
          } else {
            const replyTime = Date.now();
            setSoloMessages((prev) => [
              ...prev.slice(-(MAX_DISPLAY_MESSAGES - 1)),
              {
                id: `juro_${replyTime}_${Math.random().toString(36).slice(2, 6)}`,
                sender: myPetName,
                text: cleanReply,
                timestamp: replyTime,
                kind: "pet",
              },
            ]);
          }
        } finally {
          isJuroThinkingRef.current = false;
          if (mountedRef.current) {
            setIsJuroThinking(false);
          }
        }
      })();
    },
    [myPetName, onJuroReply, recordAction, sceneLabel]
  );

  const handleSend = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const sendNow = Date.now();
      const validation = validateChatMessageSend(
        input,
        sendNow,
        recentSentTimestampsRef.current
      );
      recentSentTimestampsRef.current = validation.nextTimestamps;

      if (!validation.ok) {
        if (validation.errorMessage) {
          showRateNotice(validation.errorMessage);
          soundEffects.playWarning();
        }
        return;
      }

      const cleanText = validation.text;
      setInput("");
      setRateNotice(null);
      setNowMs(sendNow);
      setLastSeenTimestamp(sendNow);
      soundEffects.playPop();

      const senderName = myProfile?.name || "Pengasuh";
      const roomAtSend = activeRoomCode;

      // Pesan pemain langsung tampil & terkirim tanpa menunggu Juro selesai berpikir
      if (isPaired && roomAtSend) {
        void recordAction("message", cleanText);
      } else {
        setSoloMessages((prev) => [
          ...prev.slice(-(MAX_DISPLAY_MESSAGES - 1)),
          {
            id: `solo_${sendNow}_${Math.random().toString(36).slice(2, 6)}`,
            sender: senderName,
            text: cleanText,
            timestamp: sendNow,
            kind: "mine",
          },
        ]);
      }

      // Jalankan balasan Juro secara paralel/terpisah agar input tetap aktif
      if (!isJuroThinkingRef.current) {
        const cadence = evaluateJuroChatReply({
          text: cleanText,
          petName: myPetName,
          nowMs: sendNow,
          lastReplyAtMs: lastJuroReplyAtRef.current,
          nextSpontaneousEligibleAtMs: nextSpontaneousAtRef.current,
        });

        if (cadence.shouldReply && (cadence.reason === "mention" || cadence.reason === "spontaneous")) {
          lastJuroReplyAtRef.current = cadence.nextLastReplyAtMs;
          nextSpontaneousAtRef.current = cadence.nextSpontaneousEligibleAtMs;
          triggerJuroReplyAsync(
            cleanText,
            senderName,
            cadence.reason,
            isPaired && roomAtSend ? roomAtSend : null
          );
        }
      }
    },
    [
      activeRoomCode,
      input,
      isPaired,
      myPetName,
      myProfile?.name,
      recordAction,
      showRateNotice,
      triggerJuroReplyAsync,
    ]
  );

  if (!visible) return null;

  const isIdleFaded =
    !isFocused &&
    !input.trim() &&
    newestTimestamp > 0 &&
    nowMs - newestTimestamp > IDLE_FADE_MS;

  return (
    <div
      data-roblox-chat="true"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={`pointer-events-auto select-none absolute left-[max(0.75rem,env(safe-area-inset-left))] top-[calc(env(safe-area-inset-top,0px)+3.65rem)] land-short:top-[calc(env(safe-area-inset-top,0px)+3.15rem)] z-25 flex flex-col items-start ${className}`}
    >
      {!isOpen ? (
        <button
          type="button"
          onClick={handleToggleOpen}
          aria-label="Buka Obrolan"
          aria-expanded={false}
          title="Obrolan"
          className="relative w-8 h-8 land-short:w-7 land-short:h-7 rounded-[7px] bg-[#1E130C]/68 [@media(hover:hover)]:bg-[#1E130C]/55 hover:bg-[#1E130C]/75 [@media(hover:hover)]:backdrop-blur-[3px] border border-white/25 text-white/95 inline-flex items-center justify-center cursor-pointer transition-colors"
        >
          {/* Ikon chat dari lucide-react (diizinkan eksplisit oleh pengguna) */}
          <MessageSquare size={15} strokeWidth={2.2} aria-hidden="true" />
          {hasUnread && (
            <span
              data-testid="roblox-chat-unread-dot"
              className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F97316] border border-white/85"
              aria-hidden="true"
            />
          )}
        </button>
      ) : (
        <div
          className={`w-[min(248px,calc(100vw-2rem))] sm:w-[272px] land-short:w-[min(215px,36vw)] rounded-[9px] bg-[#1B120C]/68 [@media(hover:hover)]:bg-[#1B120C]/52 [@media(hover:hover)]:backdrop-blur-[3px] border border-white/20 text-white shadow-[0_2px_10px_rgba(0,0,0,0.22)] transition-opacity duration-300 ${
            isIdleFaded ? "opacity-60 hover:opacity-100" : "opacity-100"
          }`}
        >
          {/* Compact translucent header */}
          <div className="flex items-center justify-between px-2 py-1 land-short:py-0.5 border-b border-white/12">
            <span className="font-sans text-[10px] land-short:text-[9px] font-bold uppercase tracking-wide text-white/85 truncate">
              {isPaired ? `Obrolan · ${activeRoomCode}` : "Obrolan"}
            </span>
            <button
              type="button"
              onClick={handleToggleOpen}
              aria-label="Tutup Obrolan"
              className="w-5 h-5 rounded-[5px] hover:bg-white/15 text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <RpgCloseIcon size={11} />
            </button>
          </div>

          {/* Transparent scrolling message feed */}
          <div
            className="max-h-32 land-short:max-h-20 overflow-y-auto px-2 py-1.5 space-y-1 text-[11px] land-short:text-[10px] leading-snug"
            aria-live="polite"
          >
            {messages.length === 0 ? (
              <p className="text-white/60 text-[10px] land-short:text-[9px]">
                {isPaired
                  ? "Tulis pesan untuk perawat lain."
                  : `Tulis pesan atau sapa ${myPetName}.`}
              </p>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="break-words">
                  <span
                    className={`font-sans font-bold mr-1 drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)] ${
                      msg.kind === "pet"
                        ? "text-amber-300"
                        : msg.kind === "partner_pet"
                        ? "text-sky-300"
                        : msg.kind === "partner"
                        ? "text-orange-300"
                        : "text-neutral-200"
                    }`}
                  >
                    {msg.sender}:
                  </span>
                  <span className="font-sans font-medium text-white/95 drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)] select-text">
                    {msg.text}
                  </span>
                </div>
              ))
            )}
            {isJuroThinking && (
              <div
                data-testid="roblox-chat-juro-thinking"
                className="text-[10px] land-short:text-[9px] font-sans font-semibold text-amber-200/85 drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]"
              >
                {myPetName} sedang mengetik...
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {rateNotice && (
            <div
              role="alert"
              data-testid="roblox-chat-rate-notice"
              className="px-2 py-0.5 text-[9px] font-sans font-semibold text-amber-200 bg-black/35 border-t border-white/10"
            >
              {rateNotice}
            </div>
          )}

          {/* Inline single-line Roblox-style chat input (tetap aktif walau Juro sedang berpikir) */}
          <form
            onSubmit={handleSend}
            className="flex items-center gap-1 px-1.5 py-1 border-t border-white/12"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onFocus={() => {
                setIsFocused(true);
                setNowMs(Date.now());
              }}
              onBlur={() => setIsFocused(false)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") {
                  inputRef.current?.blur();
                }
              }}
              onKeyUp={(e) => e.stopPropagation()}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pesan..."
              maxLength={CHAT_MAX_LENGTH}
              className="flex-1 min-w-0 bg-black/25 rounded-[5px] px-2 py-1 text-[11px] land-short:text-[10px] text-white placeholder:text-white/50 focus:outline-none focus:ring-1 focus:ring-orange-400/70"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Kirim pesan"
              className="h-6 w-6 rounded-[5px] bg-[#E86A17]/90 hover:bg-[#D85E10] disabled:bg-white/10 disabled:text-white/35 text-white inline-flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <RpgSendIcon size={11} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
