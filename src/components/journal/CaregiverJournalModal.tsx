import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Flame } from "lucide-react";
import {
  RpgClockIcon,
  RpgCloseIcon,
  RpgCoinIcon,
  RpgDropletIcon,
  RpgFishIcon,
  RpgFoodIcon,
  RpgFootprintsIcon,
  RpgGemIcon,
  RpgGiftIcon,
  RpgHeartIcon,
  RpgHelpIcon,
  RpgPickaxeIcon,
  RpgQuestScrollIcon,
  RpgUsersIcon,
} from "../ui/JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";
import {
  useJournalStore,
  DAILY_ALL_CLEAR_REWARD_COINS,
  DAILY_ALL_CLEAR_REWARD_AFFECTION,
} from "../../stores/journalStore";
import { useMilestoneStore } from "../../stores/milestoneStore";
import { useCaregiverStore } from "../../stores/caregiverStore";
import {
  VALLEY_MILESTONE_TRACKS,
  getActiveTierForTrack,
  type MilestoneTrackSpec,
} from "../../data/valleyMilestonesCatalog";
import { type ActiveDailyQuest } from "../../data/dailyQuests";
import { ValleyOrdersPanel } from "../orders/ValleyOrdersPanel";
import { useValleyOrderStore } from "../../stores/valleyOrderStore";

export interface CaregiverJournalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FlameIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className = "",
}) => <Flame size={size} className={`text-juro-orange ${className}`} />;

const MILESTONE_ICONS: Record<
  MilestoneTrackSpec["iconName"],
  React.FC<{ size?: number; className?: string }>
> = {
  heart: RpgHeartIcon,
  fish: RpgFishIcon,
  pickaxe: RpgPickaxeIcon,
  flame: FlameIcon,
  coins: RpgCoinIcon,
};

const QUEST_ICONS: Record<
  ActiveDailyQuest["iconName"],
  React.FC<{ size?: number; className?: string }>
> = {
  utensils: RpgFoodIcon,
  droplets: RpgDropletIcon,
  footprints: RpgFootprintsIcon,
  fish: RpgFishIcon,
  pickaxe: RpgPickaxeIcon,
  flame: FlameIcon,
  coins: RpgCoinIcon,
};

export const CaregiverJournalModal: React.FC<CaregiverJournalModalProps> = ({
  isOpen,
  onClose,
}) => {
  const dailyQuests = useJournalStore((s) => s.dailyQuests);
  const activeTab = useJournalStore((s) => s.activeTab);
  const setActiveTab = useJournalStore((s) => s.setActiveTab);
  const openedViaNoticeBoard = useJournalStore((s) => s.openedViaNoticeBoard);
  const isAllClearClaimed = useJournalStore((s) => s.isAllClearClaimed);
  const claimDailyQuest = useJournalStore((s) => s.claimDailyQuest);
  const claimAllClearBonus = useJournalStore((s) => s.claimAllClearBonus);
  const checkAndRefreshDailyQuests = useJournalStore((s) => s.checkAndRefreshDailyQuests);

  const localCounters = useMilestoneStore((s) => s.localCounters);
  const partnerCounters = useMilestoneStore((s) => s.partnerCounters);
  const claimedTierIds = useMilestoneStore((s) => s.claimedTierIds);
  const claimTier = useMilestoneStore((s) => s.claimTier);
  const isPaired = useCaregiverStore((s) => Boolean(s.activeRoomCode));

  const refreshOrdersForDate = useValleyOrderStore((s) => s.refreshOrdersForDate);
  const [openHintId, setOpenHintId] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<string>("");
  const [recentClaimId, setRecentClaimId] = useState<string | null>(null);
  const [chestOpenedPop, setChestOpenedPop] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    checkAndRefreshDailyQuests();
    refreshOrdersForDate();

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
  }, [isOpen, checkAndRefreshDailyQuests, refreshOrdersForDate, onClose]);

  if (!isOpen) return null;

  const totalQuests = dailyQuests.length;
  const claimedCount = dailyQuests.filter((q) => q.isClaimed).length;
  const progressPercent = totalQuests > 0 ? Math.round((claimedCount / totalQuests) * 100) : 0;
  const allQuestsClaimed = totalQuests > 0 && dailyQuests.every((q) => q.isClaimed);

  const handleClaimQuest = (questId: string) => {
    if (!openedViaNoticeBoard) return;
    soundEffects.playCash();
    setRecentClaimId(questId);
    claimDailyQuest(questId);
    setTimeout(() => setRecentClaimId((cur) => (cur === questId ? null : cur)), 400);
  };

  const handleClaimChest = () => {
    if (!openedViaNoticeBoard) return;
    soundEffects.playSuccess();
    setChestOpenedPop(true);
    claimAllClearBonus();
    setTimeout(() => setChestOpenedPop(false), 450);
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Misi Harian Lembah"
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/55 select-none animate-fade-in"
      onClick={() => {
        soundEffects.playDismiss();
        onClose();
      }}
    >
      <div
        className="ui-wood-shell relative w-full max-w-lg rounded-[16px] flex flex-col max-h-[88vh] overflow-hidden animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Wooden Notice Board Header Bar with Brass Corner Pins */}
        <header className="ui-wood-header relative px-4 py-3 flex items-center justify-between shrink-0">
          <span aria-hidden="true" className="ui-brass-rivet absolute top-2 left-2 w-2 h-2 rounded-full" />
          <span aria-hidden="true" className="ui-brass-rivet absolute top-2 right-2 w-2 h-2 rounded-full" />
          <div className="flex items-center gap-2.5 pl-1.5">
            <div className="w-9 h-9 rounded-[8px] bg-[#5B3618] dark:bg-[#121216] border-2 border-[#3E2411] shadow-inner flex items-center justify-center shrink-0">
              <RpgQuestScrollIcon size={22} />
            </div>
            <div>
              <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-[#FFFBEB] leading-tight">
                {activeTab === "daily"
                  ? "Misi Harian"
                  : activeTab === "orders"
                  ? "Pesanan Lembah"
                  : "Tonggak Lembah"}
              </h2>
              {activeTab === "daily" && timeLeft && (
                <div className="inline-flex items-center gap-1 font-mono-hud text-[11px] font-bold text-[#FDE68A]">
                  <RpgClockIcon size={12} />
                  <span>{timeLeft}</span>
                </div>
              )}
              {activeTab === "orders" && (
                <div className="inline-flex items-center gap-1 font-sans text-[11px] font-bold text-[#FDE68A]">
                  <span>Suplai Lintas Aktivitas</span>
                </div>
              )}
              {activeTab === "milestones" && (
                <div className="inline-flex items-center gap-1.5 font-sans text-[11px] font-bold text-[#FDE68A]">
                  <RpgUsersIcon size={12} />
                  <span>{isPaired ? "Bersama" : "Solo"}</span>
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
            className="rpg-slot w-8 h-8 rounded-[8px] border-2 border-[#3E2411] dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#121216] text-[#3E2411] dark:text-white hover:border-juro-orange shadow-[0_2px_0_#3E2411] inline-flex items-center justify-center cursor-pointer mr-1.5"
            aria-label="Tutup Misi"
          >
            <RpgCloseIcon size={15} />
          </button>
        </header>

        {/* Pinned Parchment Compartment */}
        <div className="ui-parchment-well flex-1 min-h-0 flex flex-col m-2.5 rounded-[12px] overflow-hidden">
        {/* Compact Tab Switcher: Harian | Pesanan | Tonggak */}
        <div className="px-3.5 py-2 border-b-2 border-[#8B5A2B]/25 dark:border-[#232328] bg-[#EAE0CC]/70 dark:bg-[#121216] grid grid-cols-3 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setOpenHintId(null);
              setActiveTab("daily");
            }}
            className={`rpg-slot py-1.5 rounded-[7px] border-2 font-sans text-xs font-bold uppercase cursor-pointer ${
              activeTab === "daily"
                ? "bg-[#8B5A2B] dark:bg-juro-orange text-[#FFFBEB] border-[#3E2411] shadow-[0_2px_0_#3E2411]"
                : "bg-[#FDFBF7] dark:bg-[#09090B] text-[#5C3D23] dark:text-neutral-300 border-[#8B5A2B]/40 dark:border-[#232328]"
            }`}
          >
            Harian
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setOpenHintId(null);
              setActiveTab("orders");
            }}
            className={`rpg-slot py-1.5 rounded-[7px] border-2 font-sans text-xs font-bold uppercase cursor-pointer ${
              activeTab === "orders"
                ? "bg-[#8B5A2B] dark:bg-juro-orange text-[#FFFBEB] border-[#3E2411] shadow-[0_2px_0_#3E2411]"
                : "bg-[#FDFBF7] dark:bg-[#09090B] text-[#5C3D23] dark:text-neutral-300 border-[#8B5A2B]/40 dark:border-[#232328]"
            }`}
          >
            Pesanan
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setOpenHintId(null);
              setActiveTab("milestones");
            }}
            className={`rpg-slot py-1.5 rounded-[7px] border-2 font-sans text-xs font-bold uppercase cursor-pointer ${
              activeTab === "milestones"
                ? "bg-[#8B5A2B] dark:bg-juro-orange text-[#FFFBEB] border-[#3E2411] shadow-[0_2px_0_#3E2411]"
                : "bg-[#FDFBF7] dark:bg-[#09090B] text-[#5C3D23] dark:text-neutral-300 border-[#8B5A2B]/40 dark:border-[#232328]"
            }`}
          >
            Tonggak
          </button>
        </div>

        {/* Visual Progress Track (Daily tab only) */}
        {activeTab === "daily" && (
          <div className="px-3.5 py-2 border-b-2 border-[#8B5A2B]/20 dark:border-[#232328] bg-[#F5EFE2] dark:bg-[#121216] shrink-0">
            <div
              role="progressbar"
              aria-valuenow={claimedCount}
              aria-valuemin={0}
              aria-valuemax={totalQuests}
              className="relative w-full h-3 rounded-[4px] bg-[#DFD5C1] dark:bg-[#18181D] border-2 border-[#3E2411] dark:border-[#232328] overflow-hidden"
            >
              <div
                className="h-full bg-juro-orange transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
              <span aria-hidden="true" className="ui-bar-gloss pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-55" />
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-3 sm:p-4 overflow-y-auto space-y-2.5 flex-1">
          {activeTab === "orders" ? (
            <ValleyOrdersPanel readOnly={!openedViaNoticeBoard} />
          ) : activeTab === "milestones" ? (
            VALLEY_MILESTONE_TRACKS.map((track) => {
              const IconComponent = MILESTONE_ICONS[track.iconName];
              const activeTier = getActiveTierForTrack(track, claimedTierIds);
              const totalCount =
                localCounters[track.id] + (isPaired ? partnerCounters[track.id] : 0);
              const isTierClaimed = claimedTierIds.includes(activeTier.id);
              const isReadyToClaim = !isTierClaimed && totalCount >= activeTier.target;
              const pct = Math.min(100, Math.round((totalCount / Math.max(1, activeTier.target)) * 100));
              const justClaimed = recentClaimId === activeTier.id;

              return (
                <div
                  key={track.id}
                  className={`p-3 rounded-[6px] border-2 transition-colors ${
                    justClaimed ? "animate-quest-pop" : ""
                  } ${
                    isTierClaimed
                      ? "bg-[#EFE9DC]/65 dark:bg-[#09090B] border-charcoal/40 dark:border-[#232328] opacity-80"
                      : isReadyToClaim
                      ? "bg-[#FFF5E9] dark:bg-[#231B14] border-juro-orange shadow-[0_3px_0_#C2410C]"
                      : "bg-[#FDFBF7] dark:bg-[#09090B] border-charcoal dark:border-[#232328] shadow-[0_3px_0_#18181B]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`w-10 h-10 rounded-[4px] border-2 shrink-0 flex items-center justify-center ${
                          isReadyToClaim
                            ? "bg-amber-200 dark:bg-amber-950/60 border-juro-orange"
                            : "bg-[#EFE9DC] dark:bg-[#121216] border-charcoal/50 dark:border-[#232328]"
                        }`}
                      >
                        <IconComponent size={20} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-sans text-xs font-bold uppercase truncate text-charcoal dark:text-white">
                            {track.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => {
                              soundEffects.playClick();
                              setOpenHintId((cur) => (cur === track.id ? null : track.id));
                            }}
                            aria-label={`Petunjuk ${track.title}`}
                            aria-expanded={openHintId === track.id}
                            title="Petunjuk"
                            className={`w-4 h-4 rounded-full inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              openHintId === track.id
                                ? "text-juro-orange"
                                : "text-neutral-400 hover:text-charcoal dark:hover:text-white"
                            }`}
                          >
                            <RpgHelpIcon size={13} />
                          </button>
                        </div>

                        {openHintId === track.id && (
                          <p className="mt-1 px-2 py-1 rounded-[6px] bg-[#EFE9DC] dark:bg-[#121216] border border-charcoal/25 dark:border-[#232328] text-[11px] leading-snug text-neutral-700 dark:text-neutral-300">
                            {track.hint}
                          </p>
                        )}

                        <div
                          role="progressbar"
                          aria-valuenow={Math.min(totalCount, activeTier.target)}
                          aria-valuemin={0}
                          aria-valuemax={activeTier.target}
                          className="mt-1.5 h-2 rounded-[2px] bg-[#EFE9DC] dark:bg-[#18181D] border border-charcoal/50 overflow-hidden"
                        >
                          <div
                            className={`h-full transition-all duration-300 ${
                              isTierClaimed
                                ? "bg-amber-500"
                                : isReadyToClaim
                                ? "bg-juro-orange"
                                : "bg-amber-400"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono-hud font-bold">
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                            <RpgCoinIcon size={12} />
                            {activeTier.reward.coins}
                          </span>
                          {activeTier.reward.affection && (
                            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                              <RpgHeartIcon size={12} />
                              {activeTier.reward.affection}
                            </span>
                          )}
                          {activeTier.reward.crystal && (
                            <span className="inline-flex items-center gap-1 text-violet-600 dark:text-violet-400">
                              <RpgGemIcon size={12} />
                              {activeTier.reward.crystal.amount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isTierClaimed ? (
                        <span className="animate-ui-stamp inline-flex items-center px-2 py-1 rounded-[6px] border-2 border-[#3E2411]/40 bg-[#EAE0CC] dark:bg-[#1A1C23] text-[#3E2411] dark:text-neutral-200 font-sans text-[10px] font-bold uppercase">
                          Selesai
                        </span>
                      ) : openedViaNoticeBoard && isReadyToClaim ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundEffects.playCash();
                            setRecentClaimId(activeTier.id);
                            claimTier(activeTier.id);
                            setTimeout(
                              () => setRecentClaimId((cur) => (cur === activeTier.id ? null : cur)),
                              400
                            );
                          }}
                          className="rpg-slot px-3 py-2 rounded-[8px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-[#3E2411] shadow-[0_3px_0_#241409] font-sans text-[11px] font-bold uppercase cursor-pointer"
                        >
                          Klaim
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <>
          {dailyQuests.map((quest) => {
            const IconComponent = QUEST_ICONS[quest.iconName] || RpgQuestScrollIcon;
            const progressRatio = Math.min(1, quest.currentCount / Math.max(1, quest.targetCount));
            const questPercent = Math.round(progressRatio * 100);
            const justClaimed = recentClaimId === quest.id;

            return (
              <div
                key={quest.id}
                className={`ui-shelf-card p-3 rounded-[8px] border-2 transition-colors ${
                  justClaimed ? "animate-quest-pop" : ""
                } ${
                  quest.isClaimed
                    ? "bg-[#EAE0CC]/70 dark:bg-[#09090B] border-[#8B5A2B]/35 dark:border-[#232328] opacity-80"
                    : quest.isCompleted
                    ? "bg-[#FFF5E9] dark:bg-[#231B14] border-juro-orange shadow-[0_3px_0_#C2410C]"
                    : "bg-[#FDFBF7] dark:bg-[#09090B] border-[#8B5A2B]/55 dark:border-[#232328] shadow-[0_3px_0_#3E2411]"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-[4px] border-2 shrink-0 flex items-center justify-center ${
                        quest.isCompleted && !quest.isClaimed
                          ? "bg-amber-200 dark:bg-amber-950/60 border-juro-orange"
                          : "bg-[#EFE9DC] dark:bg-[#121216] border-charcoal/50 dark:border-[#232328]"
                      }`}
                    >
                      <IconComponent size={20} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3
                          className={`font-sans text-xs font-bold uppercase truncate ${
                            quest.isClaimed
                              ? "line-through text-neutral-500"
                              : "text-charcoal dark:text-white"
                          }`}
                        >
                          {quest.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            soundEffects.playClick();
                            setOpenHintId((cur) => (cur === quest.id ? null : quest.id));
                          }}
                          aria-label={`Petunjuk ${quest.title}`}
                          aria-expanded={openHintId === quest.id}
                          title="Petunjuk"
                          className={`w-4 h-4 rounded-full inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            openHintId === quest.id
                              ? "text-juro-orange"
                              : "text-neutral-400 hover:text-charcoal dark:hover:text-white"
                          }`}
                        >
                          <RpgHelpIcon size={13} />
                        </button>
                      </div>

                      {openHintId === quest.id && (
                        <p className="mt-1 px-2 py-1 rounded-[6px] bg-[#EFE9DC] dark:bg-[#121216] border border-charcoal/25 dark:border-[#232328] text-[11px] leading-snug text-neutral-700 dark:text-neutral-300">
                          {quest.description}
                        </p>
                      )}

                      {/* Progress Bar */}
                      <div
                        role="progressbar"
                        aria-valuenow={quest.currentCount}
                        aria-valuemin={0}
                        aria-valuemax={quest.targetCount}
                        className="mt-1.5 h-2 rounded-[2px] bg-[#EFE9DC] dark:bg-[#18181D] border border-charcoal/50 overflow-hidden"
                      >
                        <div
                          className={`h-full transition-all duration-300 ${
                            quest.isClaimed
                              ? "bg-amber-500"
                              : quest.isCompleted
                              ? "bg-juro-orange"
                              : "bg-amber-400"
                          }`}
                          style={{ width: `${questPercent}%` }}
                        />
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
                      <span className="inline-flex items-center px-2 py-1 rounded-[6px] border-2 border-charcoal/40 bg-[#EFE9DC] dark:bg-[#1A1C23] text-charcoal dark:text-neutral-200 font-sans text-[10px] font-bold uppercase">
                        Selesai
                      </span>
                    ) : openedViaNoticeBoard && quest.isCompleted ? (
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
            className={`mt-2 p-3 rounded-[6px] border-2 flex items-center justify-between gap-3 transition-colors ${
              chestOpenedPop ? "animate-quest-pop" : ""
            } ${
              allQuestsClaimed && !isAllClearClaimed
                ? "bg-[#FFF5E9] dark:bg-[#261C12] border-juro-orange shadow-[0_3px_0_#C2410C]"
                : "bg-[#EFE9DC] dark:bg-[#09090B] border-charcoal dark:border-[#232328]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[4px] border-2 border-charcoal shrink-0 flex items-center justify-center bg-[#FDFBF7] dark:bg-[#121216]">
                <RpgGiftIcon size={22} />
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
              <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] border-2 border-charcoal/40 bg-[#EFE9DC] dark:bg-[#1A1C23] text-charcoal dark:text-neutral-200 font-sans text-[10px] font-bold uppercase shrink-0">
                Selesai
              </span>
            ) : openedViaNoticeBoard ? (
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
            ) : null}
          </div>
            </>
          )}
        </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
};
