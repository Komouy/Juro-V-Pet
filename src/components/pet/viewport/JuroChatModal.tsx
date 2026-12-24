import React, { useState, useEffect, useRef, useMemo } from "react";
import { RpgChatIcon, RpgCloseIcon, RpgSendIcon, RpgUsersIcon } from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { PixelInput } from "../../ui/PixelInput";
import { useCaregiverStore } from "../../../stores/caregiverStore";
import { usePetStore } from "../../../stores/petStore";
import { usePartnerPetStore } from "../../../stores/partnerPetStore";
import { useUIStore } from "../../../stores/uiStore";
import { isNightWeather, isRainingWeather } from "../../../types/ui";
import { isBedtimeHour } from "../../../utils/timeOfDay";
import {
  chatWithJuro,
  generateJuroMonologue,
  type PetChatContext,
} from "../../../services/geminiService";
import { getChatHistory } from "../../../services/petMemoryService";

export interface JuroChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDockMode?: boolean;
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
 * Unified Chat Modal:
 * - Solo mode: player chats directly with their Juro (short, cute AI replies).
 * - Pairing mode: both caregivers AND both Juros can chat together in the same room.
 */
export const JuroChatModal: React.FC<JuroChatModalProps> = ({
  isOpen,
  onClose,
  isDockMode = true,
}) => {
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [typingLabel, setTypingLabel] = useState<string | null>(null);
  const [target, setTarget] = useState<PairingChatTarget>("all");
  const [soloMessages, setSoloMessages] = useState<DisplayChatMessage[]>(() =>
    getChatHistory()
      .slice(-30)
      .map((m, i) => ({
        id: `solo-init-${i}`,
        senderLabel: m.sender === "user" ? "Kamu" : usePetStore.getState().name,
        text: m.text,
        isMine: m.sender === "user",
        isPet: m.sender !== "user",
      }))
  );
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const activeRoomCode = useCaregiverStore((s) => s.activeRoomCode);
  const myProfile = useCaregiverStore((s) => s.myProfile);
  const partnerProfile = useCaregiverStore((s) => s.partnerProfile);
  const connectionState = useCaregiverStore((s) => s.connectionState);
  const activityLogs = useCaregiverStore((s) => s.activityLogs);
  const openHubModal = useCaregiverStore((s) => s.openHubModal);
  const recordAction = useCaregiverStore((s) => s.recordAction);
  const myPetName = usePetStore((s) => s.name);
  const partnerPet = usePartnerPetStore((s) => s.partnerPet);

  const isPaired = Boolean(activeRoomCode);
  const isOnline = connectionState === "connected";

  const roomMessages = useMemo<DisplayChatMessage[]>(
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

  const displayedMessages = isPaired ? roomMessages : soloMessages;

  useEffect(() => {
    if (!isOpen) return;
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [isOpen, displayedMessages.length, typingLabel]);

  if (!isOpen) return null;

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput("");
    setIsSending(true);
    soundEffects.playPop();

    try {
      if (!isPaired) {
        // Solo mode: direct conversation with Juro
        const userMsg: DisplayChatMessage = {
          id: `solo-u-${Date.now()}`,
          senderLabel: myProfile?.name || "Kamu",
          text: trimmed,
          isMine: true,
          isPet: false,
        };
        setSoloMessages((prev) => [...prev.slice(-39), userMsg]);
        setTypingLabel(myPetName);

        const ctx = buildLocalPetContext(myPetName, myProfile?.name);
        const reply = await chatWithJuro(trimmed, ctx);
        const petMsg: DisplayChatMessage = {
          id: `solo-p-${Date.now()}`,
          senderLabel: myPetName,
          text: reply,
          isMine: false,
          isPet: true,
        };
        setSoloMessages((prev) => [...prev.slice(-39), petMsg]);
        soundEffects.playHappy();
        return;
      }

      // Pairing mode: broadcast caregiver message to room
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
  };

  return (
    <div
      className={`animate-tray-enter absolute ${
        isDockMode ? "bottom-[88px] sm:bottom-[96px]" : "bottom-4 sm:bottom-6"
      } left-1/2 -translate-x-1/2 z-30 w-88 sm:w-[400px] max-w-[calc(100vw-1.5rem)] rounded-[8px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_5px_0_#18181B] dark:shadow-[0_5px_0_#000000] p-3.5 select-none`}
    >
      <div className="flex items-center justify-between border-b-2 border-dashed border-charcoal/20 dark:border-[#232328] pb-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <RpgChatIcon size={18} />
          <span className="font-sans text-xs font-bold uppercase text-charcoal dark:text-white truncate">
            {isPaired ? `Chat · ${activeRoomCode}` : `Chat · ${myPetName}`}
          </span>
          {isPaired && (
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isOnline ? "bg-emerald-500" : "bg-amber-400"
              }`}
              title={isOnline ? "Terhubung" : "Menyambung"}
            />
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {!isPaired && (
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                onClose();
                openHubModal();
              }}
              className="rpg-slot inline-flex items-center gap-1 px-2 py-1 rounded-[5px] bg-[#F5F0E4] dark:bg-[#09090B] border-2 border-charcoal/40 dark:border-[#232328] hover:border-juro-orange text-[10px] font-sans font-bold uppercase text-charcoal dark:text-neutral-200 cursor-pointer"
              title="Buka Mode Pairing"
            >
              <RpgUsersIcon size={12} />
              <span>Pairing</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              onClose();
            }}
            className="rpg-slot p-1 rounded-[6px] border-2 border-transparent hover:border-charcoal text-charcoal/70 hover:text-charcoal hover:bg-[#EFE9DC] dark:text-neutral-300 dark:hover:bg-[#09090B] cursor-pointer"
            aria-label="Tutup obrolan"
          >
            <RpgCloseIcon size={14} />
          </button>
        </div>
      </div>

      <div className="max-h-52 overflow-y-auto rounded-[6px] bg-[#F5F0E4] dark:bg-[#09090B] border-2 border-charcoal/20 dark:border-[#232328] p-2.5 mb-2">
        {displayedMessages.length === 0 ? (
          <div className="py-5 px-3 text-xs text-neutral-500 dark:text-neutral-400 text-center">
            {isPaired
              ? partnerPet
                ? `Ngobrol bareng ${partnerProfile?.name || "teman"}, ${myPetName}, dan ${partnerPet.name}.`
                : `Kirim pesan ke ${myPetName} atau tunggu perawat lain bergabung.`
              : `Sapa atau ajak ngobrol ${myPetName} di sini.`}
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
                          ? "text-neutral-500 dark:text-neutral-400"
                          : msg.isPartnerPet
                          ? "text-sky-600 dark:text-sky-400"
                          : "text-juro-orange"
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
                        ? "bg-juro-orange text-white border-charcoal shadow-[0_2px_0_#18181B] font-medium"
                        : msg.isPet
                        ? msg.isPartnerPet
                          ? "bg-sky-50 dark:bg-sky-950/40 text-charcoal dark:text-neutral-100 border-sky-500/70 shadow-[0_2px_0_rgba(2,132,199,0.18)]"
                          : "bg-amber-50 dark:bg-amber-950/40 text-charcoal dark:text-neutral-100 border-juro-orange/70 shadow-[0_2px_0_rgba(249,115,22,0.18)]"
                        : "bg-[#FDFBF7] dark:bg-[#121216] text-charcoal dark:text-neutral-100 border-charcoal/70 dark:border-[#232328] shadow-[0_2px_0_rgba(24,24,27,0.14)]"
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
          <div className="mt-2 px-1 text-[10px] font-sans text-neutral-500 dark:text-neutral-400">
            {typingLabel} sedang membalas...
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {isPaired && (
        <div className="flex items-center gap-1 mb-2 overflow-x-auto pb-0.5">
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
                className={`px-2 py-0.5 rounded-[4px] border-2 font-sans text-[10px] font-bold uppercase whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? "bg-juro-orange text-white border-charcoal"
                    : "bg-[#F5F0E4] dark:bg-[#09090B] text-neutral-600 dark:text-neutral-300 border-charcoal/30 dark:border-[#232328] hover:border-charcoal"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <PixelInput
            type="text"
            compact
            hideCounter
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isPaired ? "Mulai Mengobrol..." : `Sapa ${myPetName}...`
            }
            maxLength={140}
            disabled={isSending}
          />
        </div>
        <button
          type="submit"
          disabled={!input.trim() || isSending}
          className={`rpg-slot h-[36px] px-3 rounded-[6px] border-2 border-charcoal font-sans text-xs font-bold uppercase inline-flex items-center gap-1.5 shrink-0 ${
            input.trim() && !isSending
              ? "bg-juro-orange text-white shadow-[0_2px_0_#18181B] cursor-pointer"
              : "bg-[#EFE9DC] dark:bg-[#09090B] text-neutral-400 cursor-not-allowed opacity-60"
          }`}
        >
          <RpgSendIcon size={14} />
          <span>Kirim</span>
        </button>
      </form>
    </div>
  );
};
