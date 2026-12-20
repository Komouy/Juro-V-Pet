import React, { useEffect, useState } from "react";
import {
  RpgCheckIcon,
  RpgClockIcon,
  RpgCloseIcon,
  RpgCoinIcon,
  RpgDropletIcon,
  RpgFishIcon,
  RpgFoodIcon,
  RpgFootprintsIcon,
  RpgGiftIcon,
  RpgHeartIcon,
  RpgPickaxeIcon,
  RpgQuestScrollIcon,
} from "../ui/JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";
import {
  useJournalStore,
  DAILY_ALL_CLEAR_REWARD_COINS,
  DAILY_ALL_CLEAR_REWARD_AFFECTION,
} from "../../stores/journalStore";
import { type ActiveDailyQuest } from "../../data/dailyQuests";

export interface CaregiverJournalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const QUEST_ICONS: Record<
  ActiveDailyQuest["iconName"],
  React.FC<{ size?: number; className?: string }>
> = {
  utensils: RpgFoodIcon,
  droplets: RpgDropletIcon,
  footprints: RpgFootprintsIcon,
  fish: RpgFishIcon,
  pickaxe: RpgPickaxeIcon,
  coins: RpgCoinIcon,
};

export const CaregiverJournalModal: React.FC<CaregiverJournalModalProps> = ({
  isOpen,
  onClose,
}) => {
  const dailyQuests = useJournalStore((s) => s.dailyQuests);
  const isAllClearClaimed = useJournalStore((s) => s.isAllClearClaimed);
  const claimDailyQuest = useJournalStore((s) => s.claimDailyQuest);
  const claimAllClearBonus = useJournalStore((s) => s.claimAllClearBonus);
  const checkAndRefreshDailyQuests = useJournalStore((s) => s.checkAndRefreshDailyQuests);

  const [timeLeft, setTimeLeft] = useState<string>("");
  const [recentClaimId, setRecentClaimId] = useState<string | null>(null);
  const [chestOpenedPop, setChestOpenedPop] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    checkAndRefreshDailyQuests();

    const updateTimer = () => {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const diffMs = midnight.getTime() - now.getTime();

      if (diffMs <= 0) {
        setTimeLeft("00:00:00");
        checkAndRefreshDailyQuests();
        return;
      }

      const hours = Math.floor(diffMs / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

      setTimeLeft(
        `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        onClose();
      }
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, checkAndRefreshDailyQuests, onClose]);

  if (!isOpen) return null;

  const totalQuests = dailyQuests.length;
  const claimedCount = dailyQuests.filter((q) => q.isClaimed).length;
  const progressPercent = totalQuests > 0 ? Math.round((claimedCount / totalQuests) * 100) : 0;
  const allQuestsClaimed = totalQuests > 0 && dailyQuests.every((q) => q.isClaimed);

  const handleClaimQuest = (questId: string) => {
    soundEffects.playCash();
    setRecentClaimId(questId);
    claimDailyQuest(questId);
    setTimeout(() => setRecentClaimId((cur) => (cur === questId ? null : cur)), 400);
  };

  const handleClaimChest = () => {
    soundEffects.playSuccess();
    setChestOpenedPop(true);
    claimAllClearBonus();
    setTimeout(() => setChestOpenedPop(false), 450);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Misi Harian Lembah"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[2px] select-none animate-fade-in"
      onClick={() => {
        soundEffects.playDismiss();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-[14px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_8px_0_#18181B] dark:shadow-[0_8px_0_#000000] flex flex-col max-h-[88vh] overflow-hidden animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <header className="px-4 py-3 border-b-2 border-charcoal dark:border-[#232328] bg-[#EFE9DC] dark:bg-[#09090B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[8px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B] flex items-center justify-center shrink-0">
              <RpgQuestScrollIcon size={24} />
            </div>
            <div>
              <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-charcoal dark:text-white leading-tight">
                Misi Harian
              </h2>
              {timeLeft && (
                <div className="inline-flex items-center gap-1 font-mono-hud text-[11px] font-bold text-neutral-600 dark:text-neutral-400">
                  <RpgClockIcon size={12} />
                  <span>{timeLeft}</span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              onClose();
            }}
            className="rpg-slot w-8 h-8 rounded-[8px] border-2 border-charcoal dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#121216] text-charcoal dark:text-white hover:border-juro-orange shadow-[0_2px_0_#18181B] inline-flex items-center justify-center cursor-pointer"
            aria-label="Tutup Misi Harian"
          >
            <RpgCloseIcon size={15} />
          </button>
        </header>

        {/* Visual Step Progress Track */}
        <div className="px-4 py-3 border-b-2 border-dashed border-charcoal/15 dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#121216] shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex-1 h-3 rounded-full bg-[#E4E4E7] dark:bg-[#18181D] border-2 border-charcoal dark:border-[#232328] overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-juro-orange transition-all duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="font-mono-hud text-xs font-bold text-charcoal dark:text-white shrink-0">
              {claimedCount}/{totalQuests}
            </span>
          </div>
        </div>

        {/* Quest Cards Body */}
        <div className="p-3 sm:p-4 overflow-y-auto space-y-2.5 flex-1">
          {dailyQuests.map((quest) => {
            const IconComponent = QUEST_ICONS[quest.iconName] || RpgQuestScrollIcon;
            const progressRatio = Math.min(1, quest.currentCount / Math.max(1, quest.targetCount));
            const questPercent = Math.round(progressRatio * 100);
            const justClaimed = recentClaimId === quest.id;

            return (
              <div
                key={quest.id}
                className={`p-3 rounded-[10px] border-2 transition-all duration-200 hover:-translate-y-0.5 ${
                  justClaimed ? "animate-quest-pop" : ""
                } ${
                  quest.isClaimed
                    ? "bg-[#EFE9DC]/55 dark:bg-[#09090B] border-charcoal/30 dark:border-[#232328] opacity-75"
                    : quest.isCompleted
                    ? "bg-[#FFF6EB] dark:bg-[#231B14] border-juro-orange shadow-[0_3px_0_#C2410C]"
                    : "bg-[#FDFBF7] dark:bg-[#09090B] border-charcoal dark:border-[#232328] shadow-[0_3px_0_#18181B]"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-11 h-11 rounded-[10px] border-2 shrink-0 flex items-center justify-center transition-transform duration-200 ${
                        quest.isCompleted && !quest.isClaimed
                          ? "bg-amber-200 dark:bg-amber-950/60 border-juro-orange scale-105"
                          : "bg-[#EFE9DC] dark:bg-[#121216] border-charcoal/40 dark:border-[#232328]"
                      }`}
                    >
                      <IconComponent size={24} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3
                        className={`font-sans text-xs font-bold uppercase truncate ${
                          quest.isClaimed
                            ? "line-through text-neutral-500"
                            : "text-charcoal dark:text-white"
                        }`}
                      >
                        {quest.title}
                      </h3>

                      {/* Progress Bar */}
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-[#E4E4E7] dark:bg-[#18181D] border border-charcoal/30 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              quest.isClaimed
                                ? "bg-emerald-500"
                                : quest.isCompleted
                                ? "bg-juro-orange"
                                : "bg-amber-400"
                            }`}
                            style={{ width: `${questPercent}%` }}
                          />
                        </div>
                        <span className="font-mono-hud text-[10px] font-bold text-neutral-600 dark:text-neutral-300 shrink-0">
                          {quest.currentCount}/{quest.targetCount}
                        </span>
                      </div>

                      {/* Reward Chips */}
                      <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono-hud font-bold">
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                          <RpgCoinIcon size={12} />+{quest.rewardCoins}
                        </span>
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                          <RpgHeartIcon size={12} />+{quest.rewardAffection}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Claim / Status Control */}
                  <div className="shrink-0">
                    {quest.isClaimed ? (
                      <div className="w-9 h-9 rounded-[8px] border-2 border-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center">
                        <RpgCheckIcon size={16} />
                      </div>
                    ) : quest.isCompleted ? (
                      <button
                        type="button"
                        onClick={() => handleClaimQuest(quest.id)}
                        className="rpg-slot px-3 py-2 rounded-[8px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal shadow-[0_3px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
                      >
                        Klaim
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Interactive All-Clear Gift Chest */}
          <div
            className={`mt-2 p-3 rounded-[12px] border-2 flex items-center justify-between gap-3 transition-all ${
              chestOpenedPop ? "animate-quest-pop" : ""
            } ${
              allQuestsClaimed && !isAllClearClaimed
                ? "bg-[#FFF1DF] dark:bg-[#261C12] border-juro-orange shadow-[0_4px_0_#C2410C]"
                : "bg-[#EFE9DC] dark:bg-[#09090B] border-charcoal dark:border-[#232328]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-[10px] border-2 border-charcoal shrink-0 flex items-center justify-center bg-[#FDFBF7] dark:bg-[#121216] ${
                  allQuestsClaimed && !isAllClearClaimed ? "animate-quest-chest" : ""
                }`}
              >
                <RpgGiftIcon size={24} />
              </div>
              <div className="min-w-0">
                <div className="font-sans text-xs font-bold uppercase text-charcoal dark:text-white">
                  Bonus Harian
                </div>
                <div className="flex items-center gap-2 font-mono-hud text-[11px] font-bold mt-0.5">
                  <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                    <RpgCoinIcon size={12} />+{DAILY_ALL_CLEAR_REWARD_COINS}
                  </span>
                  <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                    <RpgHeartIcon size={12} />+{DAILY_ALL_CLEAR_REWARD_AFFECTION}
                  </span>
                </div>
              </div>
            </div>

            {isAllClearClaimed ? (
              <div className="w-9 h-9 rounded-[8px] border-2 border-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center shrink-0">
                <RpgCheckIcon size={16} />
              </div>
            ) : (
              <button
                type="button"
                disabled={!allQuestsClaimed}
                onClick={handleClaimChest}
                className={`rpg-slot shrink-0 px-3.5 py-2 rounded-[8px] border-2 border-charcoal font-sans text-[11px] font-bold uppercase ${
                  allQuestsClaimed
                    ? "bg-amber-400 text-charcoal shadow-[0_3px_0_#18181B] cursor-pointer"
                    : "bg-[#E4E4E7] dark:bg-[#18181D] text-neutral-400 border-charcoal/30 cursor-not-allowed"
                }`}
              >
                Buka
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
