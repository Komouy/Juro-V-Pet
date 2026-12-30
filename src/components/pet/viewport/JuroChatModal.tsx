import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { RpgChatIcon, RpgCloseIcon, RpgSendIcon } from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { PixelInput } from "../../ui/PixelInput";
import { useCaregiverStore } from "../../../stores/caregiverStore";
import { usePetStore } from "../../../stores/petStore";
import { usePartnerPetStore } from "../../../stores/partnerPetStore";
import { useUIStore } from "../../../stores/uiStore";
import { isNightWeather, isRainingWeather } from "../../../types/ui";
import { isBedtimeHour } from "../../../utils/timeOfDay";
import {
  generateJuroMonologue,
  type PetChatContext,
} from "../../../services/geminiService";

export interface JuroChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDockMode?: boolean;
  pendingMessage?: string | null;
  onConsumePendingMessage?: () => void;
  onLocalPetReply?: (reply: string) => void;
}

const PET_REPLY_PREFIX = "pet_reply:";

type PairingChatTarget = "caregiver" | "my_pet" | "partner_pet" | "all";

interface DisplayChatMessage {
  id: string;
  senderLabel: string;
  text: string;
  isMine: boolean;
  isPet: boolean;
  isPartnerPet?: boolean;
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
 * Pairing Room Chat Modal:
 * Active only during 2-Player Pairing mode so both caregivers AND both Juros
 * can converse together in the same room. Solo-mode chat uses JuroSpeechBubble directly.
 */
export const JuroChatModal: React.FC<JuroChatModalProps> = ({
  isOpen,
  onClose,
  isDockMode = true,
  pendingMessage = null,
  onConsumePendingMessage,
  onLocalPetReply,
}) => {
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [typingLabel, setTypingLabel] = useState<string | null>(null);
  const [target, setTarget] = useState<PairingChatTarget>("all");
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const consumedMsgRef = useRef<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const activeRoomCode = useCaregiverStore((s) => s.activeRoomCode);
  const myProfile = useCaregiverStore((s) => s.myProfile);
  const partnerProfile = useCaregiverStore((s) => s.partnerProfile);
  const activityLogs = useCaregiverStore((s) => s.activityLogs);
  const recordAction = useCaregiverStore((s) => s.recordAction);
  const myPetName = usePetStore((s) => s.name);
  const partnerPet = usePartnerPetStore((s) => s.partnerPet);

  const isPaired = Boolean(activeRoomCode);

  const displayedMessages = useMemo<DisplayChatMessage[]>(
    () =>
      activityLogs
        .filter((log) => log.actionType === "message")
        .slice(0, 40)
        .reverse()
        .map((log) => {
          const isPetReply = Boolean(log.itemUsedName?.startsWith(PET_REPLY_PREFIX));
          const petLabel = isPetReply
            ? (log.itemUsedName ?? "").slice(PET_REPLY_PREFIX.length) || myPetName
            : log.caregiverName;
          const isPartnerPet =
            isPetReply && Boolean(partnerPet?.name) && petLabel === partnerPet?.name;

          return {
            id: log.id,
            senderLabel: petLabel,
            text: log.description,
            isMine: !isPetReply && log.caregiverId === myProfile?.id,
            isPet: isPetReply,
            isPartnerPet,
          };
        }),
    [activityLogs, myProfile?.id, myPetName, partnerPet?.name]
  );

  useEffect(() => {
    if (!isOpen || !isPaired) return;
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [isOpen, isPaired, displayedMessages.length, typingLabel]);

  useEffect(() => {
    if (!isOpen || !isPaired) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isPaired, onClose]);

  const shouldPetReply = (
    petName: string,
    selected: PairingChatTarget,
    role: "my_pet" | "partner_pet",
    text: string
  ): boolean => {
    if (selected === "all") return true;
    if (selected === role) return true;
    if (selected === "caregiver") {
      return text.toLowerCase().includes(petName.toLowerCase());
    }
    return false;
  };

  const sendMessageText = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isSending || !activeRoomCode) return;
      setIsSending(true);
      soundEffects.playPop();

      try {
        const roomAtSend = activeRoomCode;
        await recordAction("message", trimmed);

        const triggerMyPet = shouldPetReply(myPetName, target, "my_pet", trimmed);
        const hasPartnerPet = Boolean(partnerPet);
        const partnerPetName = partnerPet?.name || "";
        const triggerPartnerPet =
          hasPartnerPet &&
          shouldPetReply(partnerPetName, target, "partner_pet", trimmed);

        if (triggerMyPet) {
          if (!mountedRef.current || useCaregiverStore.getState().activeRoomCode !== roomAtSend) {
            return;
          }
          setTypingLabel(myPetName);
          const myCtx = buildLocalPetContext(myPetName, myProfile?.name);
          const reply = await generateJuroMonologue(
            myCtx,
            `${myProfile?.name || "Pengasuh"} berkata: "${trimmed}". Balas singkat dan lucu (4-7 kata)!`
          );
          if (useCaregiverStore.getState().activeRoomCode !== roomAtSend) return;
          const curState = usePetStore.getState().currentState;
          if (curState === "idle" || curState === "wander") {
            usePetStore.getState().setBehaviorState("happy");
          }
          onLocalPetReply?.(reply);
          await recordAction(
            "message",
            reply,
            undefined,
            `${PET_REPLY_PREFIX}${myPetName}`
          );
        }

        if (triggerPartnerPet && partnerPet) {
          if (!mountedRef.current || useCaregiverStore.getState().activeRoomCode !== roomAtSend) {
            return;
          }
          setTypingLabel(partnerPet.name);
          const partnerCtx: PetChatContext = {
            name: partnerPet.name,
            hunger: partnerPet.hunger,
            energy: partnerPet.energy,
            cleanliness: partnerPet.cleanliness,
            happiness: partnerPet.happiness,
            affection: partnerPet.affection,
            currentState: partnerPet.currentState,
            level: partnerPet.level,
            isSleeping: partnerPet.currentState === "sleep",
            isEating: partnerPet.currentState === "eating",
            isPlaying: partnerPet.currentState === "play",
            caregiverRelationship: {
              ...useCaregiverStore.getState().getCaregiverRelationship(),
              myCaregiverName: partnerPet.ownerName || partnerProfile?.name || "Teman",
            },
          };
          const reply = await generateJuroMonologue(
            partnerCtx,
            `${myProfile?.name || "Teman"} berkata di obrolan grup bersama ${myPetName}: "${trimmed}". Ikut menanggapi dengan lucu dan singkat (4-7 kata)!`
          );
          if (useCaregiverStore.getState().activeRoomCode !== roomAtSend) return;
          await recordAction(
            "message",
            reply,
            undefined,
            `${PET_REPLY_PREFIX}${partnerPet.name}`
          );
        }
      } finally {
        if (mountedRef.current) {
          setTypingLabel(null);
          setIsSending(false);
        }
      }
    },
    [
      isSending,
      myProfile,
      myPetName,
      activeRoomCode,
      recordAction,
      target,
      partnerPet,
      partnerProfile,
      onLocalPetReply,
    ]
  );

  useEffect(() => {
    if (!isOpen || !isPaired || !pendingMessage) {
      consumedMsgRef.current = null;
      return;
    }
    if (consumedMsgRef.current === pendingMessage) return;
    consumedMsgRef.current = pendingMessage;
    onConsumePendingMessage?.();
    const timer = window.setTimeout(() => {
      void sendMessageText(pendingMessage);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isOpen, isPaired, pendingMessage, onConsumePendingMessage, sendMessageText]);

  if (!isOpen || !isPaired) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput("");
    await sendMessageText(trimmed);
  };

  return (
    <div
      className={`animate-tray-enter absolute ${
        isDockMode ? "bottom-[88px] sm:bottom-[96px]" : "bottom-4 sm:bottom-6"
      } left-1/2 -translate-x-1/2 z-30 w-88 sm:w-[400px] max-w-[calc(100vw-1.5rem)] rounded-[10px] bg-[#FAF3E3] dark:bg-[#1C1917] border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_2px_0_#FFFFFF,0_5px_0_#241409] dark:shadow-[0_5px_0_#000000] p-3 select-none`}
    >
      <div className="flex items-center justify-between border-b-2 border-[#3B2314]/20 dark:border-[#4A3628] pb-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <RpgChatIcon size={18} />
          <span className="font-sans text-xs font-extrabold uppercase text-[#2D1A0E] dark:text-white truncate">
            {`Chat · ${activeRoomCode}`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEffects.playDismiss();
            onClose();
          }}
          className="rpg-slot p-1 rounded-[6px] border-2 border-[#3B2314]/45 hover:border-[#3B2314] text-[#3B2314] bg-[#EFE4CE] hover:bg-[#E5D6B8] dark:text-neutral-300 dark:bg-[#141210] cursor-pointer transition-colors"
          aria-label="Tutup obrolan"
        >
          <RpgCloseIcon size={14} />
        </button>
      </div>

      <div className="max-h-52 overflow-y-auto rounded-[8px] bg-[#EDE3CE] dark:bg-[#141210] border-2 border-[#3B2314]/65 dark:border-[#4A3628] p-2.5 mb-2">
        {displayedMessages.length === 0 ? (
          <div className="py-5 px-3 text-xs font-semibold text-[#6B4F37] dark:text-neutral-400 text-center">
            {partnerPet
              ? `Ngobrol bareng ${partnerProfile?.name || "teman"}, ${myPetName}, dan ${partnerPet.name}.`
              : `Kirim pesan ke ${myPetName} atau tunggu perawat lain bergabung.`}
          </div>
        ) : (
          <div className="flex flex-col">
            {displayedMessages.map((msg, idx) => {
              const prevMsg = idx > 0 ? displayedMessages[idx - 1] : null;
              const isFirstInGroup =
                !prevMsg ||
                prevMsg.senderLabel !== msg.senderLabel ||
                prevMsg.isPet !== msg.isPet;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.isMine ? "items-end" : "items-start"} ${
                    idx === 0 ? "" : isFirstInGroup ? "mt-2.5" : "mt-1"
                  }`}
                >
                  {isFirstInGroup && (
                    <span
                      className={`font-sans text-[10px] font-bold mb-0.5 px-1 inline-flex items-center gap-1 ${
                        msg.isMine
                          ? "text-[#6B4F37] dark:text-neutral-400"
                          : msg.isPartnerPet
                          ? "text-[#2473A8] dark:text-sky-400"
                          : "text-[#B84D0D]"
                      }`}
                    >
                      <span>{msg.senderLabel}</span>
                      {msg.isPet && (
                        <span className="px-1 py-0 rounded-[3px] border border-current text-[8px] uppercase leading-tight">
                          Pet
                        </span>
                      )}
                    </span>
                  )}
                  <div
                    className={`max-w-[82%] px-3 py-1.5 rounded-[8px] border-2 text-xs leading-relaxed ${
                      msg.isMine
                        ? "bg-[#E86A17] text-white border-[#3B2314] shadow-[0_2px_0_#241409] font-semibold"
                        : msg.isPet
                        ? msg.isPartnerPet
                          ? "bg-[#E4F2FC] dark:bg-sky-950/40 text-[#2D1A0E] dark:text-neutral-100 border-[#2473A8] shadow-[0_2px_0_#1D547A]"
                          : "bg-[#FFF3DE] dark:bg-amber-950/40 text-[#2D1A0E] dark:text-neutral-100 border-[#E86A17] shadow-[0_2px_0_#9A3D08]"
                        : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#2D1A0E] dark:text-neutral-100 border-[#3B2314] dark:border-[#4A3628] shadow-[0_2px_0_#241409]"
                    }`}
                  >
                    <span className="select-text break-words">{msg.text}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {typingLabel && (
          <div className="mt-2 px-1 text-[10px] font-sans font-semibold text-[#6B4F37] dark:text-neutral-400">
            {typingLabel} sedang membalas...
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      <div className="flex items-center gap-1.5 mb-2 overflow-x-auto pb-0.5">
        {(
          [
            { id: "all", label: "Semua" },
            { id: "my_pet", label: myPetName },
            ...(partnerPet
              ? [{ id: "partner_pet" as const, label: partnerPet.name }]
              : []),
            { id: "caregiver", label: "Perawat" },
          ] as Array<{ id: PairingChatTarget; label: string }>
        ).map((opt) => {
          const active = target === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                soundEffects.playClick();
                setTarget(opt.id);
              }}
              className={`px-2.5 py-1 rounded-[6px] border-2 font-sans text-[10px] font-bold uppercase whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? "bg-[#E86A17] text-white border-[#3B2314] shadow-[0_2px_0_#241409]"
                  : "bg-[#EFE4CE] dark:bg-[#141210] text-[#4F3520] dark:text-neutral-300 border-[#3B2314]/45 dark:border-[#4A3628] hover:border-[#3B2314]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <PixelInput
            type="text"
            compact
            hideCounter
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Mulai Mengobrol..."
            maxLength={140}
            disabled={isSending}
          />
        </div>
        <button
          type="submit"
          disabled={!input.trim() || isSending}
          className={`rpg-slot h-[36px] px-3 rounded-[7px] border-2 font-sans text-xs font-bold uppercase inline-flex items-center gap-1.5 shrink-0 ${
            input.trim() && !isSending
              ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] cursor-pointer"
              : "bg-[#E3D6BE] dark:bg-[#141210] border-[#7C6046] text-[#7C6046] cursor-not-allowed opacity-70"
          }`}
        >
          <RpgSendIcon size={14} />
          <span>Kirim</span>
        </button>
      </form>
    </div>
  );
};
