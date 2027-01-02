import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  RpgCampfireIcon,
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

const MILESTONE_ICONS: Record<
  MilestoneTrackSpec["iconName"],
  React.FC<{ size?: number; className?: string }>
> = {
  heart: RpgHeartIcon,
  fish: RpgFishIcon,
  pickaxe: RpgPickaxeIcon,
  flame: RpgCampfireIcon,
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
  flame: RpgCampfireIcon,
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
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-[#1A1008]/60 select-none animate-fade-in"
      onClick={() => {
        soundEffects.playDismiss();
        onClose();
      }}
    >
      <div
        className="ui-wood-shell juro-modal-shell relative w-full max-w-lg land-short:max-w-2xl rounded-[12px] flex flex-col max-h-[calc(100dvh-1.25rem)] overflow-hidden animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Wooden Notice Board Header Bar with Brass Corner Pins */}
        <header className="ui-wood-header juro-page-header relative px-4 py-2.5 flex items-center justify-between shrink-0">
          <span aria-hidden="true" className="ui-brass-rivet absolute top-2 left-2 w-2 h-2 rounded-full" />
          <span aria-hidden="true" className="ui-brass-rivet absolute top-2 right-2 w-2 h-2 rounded-full" />
          <div className="flex items-center gap-2.5 pl-1.5">
            <div className="w-9 h-9 rounded-[7px] bg-[#4A2A12] dark:bg-[#141210] border border-[#3B2314]/75 shadow-inner flex items-center justify-center shrink-0">
              <RpgQuestScrollIcon size={22} />
            </div>
            <div>
              <h2 className="font-sans text-sm font-extrabold uppercase tracking-wide text-[#FFFBEB] leading-tight">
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
            className="rpg-slot w-8 h-8 rounded-[7px] border border-[#3B2314]/75 dark:border-[#4A3628] bg-[#FAF3E3] dark:bg-[#1C1917] text-[#2D1A0E] dark:text-white hover:text-[#E86A17] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.38)] inline-flex items-center justify-center cursor-pointer mr-1.5"
            aria-label="Tutup Misi"
          >
            <RpgCloseIcon size={15} />
          </button>
        </header>

        {/* Pinned Parchment Compartment */}
        <div className="ui-parchment-well flex-1 min-h-0 flex flex-col m-2 rounded-[9px] overflow-hidden">
        {/* Compact Tab Switcher: Harian | Pesanan | Tonggak */}
        <div className="px-3 py-2 land-short:py-1 border-b border-[#3B2314]/25 dark:border-[#4A3628] bg-[#E8DCC4] dark:bg-[#141210] grid grid-cols-3 gap-2 land-short:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setOpenHintId(null);
              setActiveTab("daily");
            }}
            className={`rpg-slot py-1.5 rounded-[7px] border font-sans text-xs font-bold uppercase cursor-pointer transition-colors ${
              activeTab === "daily"
                ? "bg-[#7E4F2B] dark:bg-[#E86A17] text-[#FFFBEB] border-[#3B2314] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1.5px_0_rgba(36,20,9,0.42)]"
                : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-300 border-[#3B2314]/45 hover:border-[#3B2314]"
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
            className={`rpg-slot py-1.5 rounded-[7px] border font-sans text-xs font-bold uppercase cursor-pointer transition-colors ${
              activeTab === "orders"
                ? "bg-[#7E4F2B] dark:bg-[#E86A17] text-[#FFFBEB] border-[#3B2314] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1.5px_0_rgba(36,20,9,0.42)]"
                : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-300 border-[#3B2314]/45 hover:border-[#3B2314]"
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
            className={`rpg-slot py-1.5 rounded-[7px] border font-sans text-xs font-bold uppercase cursor-pointer transition-colors ${
              activeTab === "milestones"
                ? "bg-[#7E4F2B] dark:bg-[#E86A17] text-[#FFFBEB] border-[#3B2314] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1.5px_0_rgba(36,20,9,0.42)]"
                : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-300 border-[#3B2314]/45 hover:border-[#3B2314]"
            }`}
          >
            Tonggak
          </button>
        </div>

        {/* Visual Progress Track (Daily tab only) */}
        {activeTab === "daily" && (
          <div className="px-3 py-2 border-b border-[#3B2314]/20 dark:border-[#4A3628] bg-[#EFE4CE] dark:bg-[#161412] shrink-0">
            <div
              role="progressbar"
              aria-valuenow={claimedCount}
              aria-valuemin={0}
              aria-valuemax={totalQuests}
              className="relative w-full h-3 rounded-[4px] bg-[#DFD1B8] dark:bg-[#141210] border border-[#3B2314]/75 dark:border-[#4A3628] overflow-hidden"
            >
              <div
                className="h-full bg-[#E86A17] transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
              <span aria-hidden="true" className="ui-bar-gloss pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-45" />
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-3 land-short:p-2 overflow-y-auto overflow-x-hidden space-y-2 flex-1 min-h-0">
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
                  className={`p-2.5 rounded-[8px] border transition-colors ${
                    justClaimed ? "animate-quest-pop" : ""
                  } ${
                    isTierClaimed
                      ? "bg-[#EAE0CC] dark:bg-[#141210] border-[#3B2314]/45 dark:border-[#4A3628] opacity-80"
                      : isReadyToClaim
                      ? "bg-[#FFF3DE] dark:bg-[#231E1A] border-[#E86A17] shadow-[0_3px_0_#9A3D08]"
                      : "bg-[#FFF9ED] dark:bg-[#1C1917] border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div
                        className={`w-10 h-10 rounded-[7px] border shrink-0 flex items-center justify-center ${
                          isReadyToClaim
                            ? "bg-[#FBE3BE] dark:bg-amber-950/50 border-[#E86A17]"
                            : "bg-[#EFE4CE] dark:bg-[#141210] border-[#3B2314]/65 dark:border-[#4A3628]"
                        }`}
                      >
                        <IconComponent size={20} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-sans text-xs font-extrabold uppercase truncate text-[#2D1A0E] dark:text-white">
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
                                ? "text-[#E86A17]"
                                : "text-[#7C6046] hover:text-[#2D1A0E] dark:hover:text-white"
                            }`}
                          >
                            <RpgHelpIcon size={13} />
                          </button>
                        </div>

                        {openHintId === track.id && (
                          <p className="mt-1 px-2 py-1 rounded-[6px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/45 dark:border-[#4A3628] text-[11px] font-semibold leading-snug text-[#4F3520] dark:text-neutral-300">
                            {track.hint}
                          </p>
                        )}

                        <div
                          role="progressbar"
                          aria-valuenow={Math.min(totalCount, activeTier.target)}
                          aria-valuemin={0}
                          aria-valuemax={activeTier.target}
                          className="mt-1.5 h-2.5 rounded-[3px] bg-[#E2D4B8] dark:bg-[#141210] border-[1.5px] border-[#3B2314] overflow-hidden"
                        >
                          <div
                            className={`h-full transition-all duration-300 ${
                              isTierClaimed
                                ? "bg-[#C78328]"
                                : isReadyToClaim
                                ? "bg-[#E86A17]"
                                : "bg-[#E8B143]"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono-hud font-bold">
                          <span className="inline-flex items-center gap-1 text-[#A6651A] dark:text-amber-400">
                            <RpgCoinIcon size={12} />
                            {activeTier.reward.coins}
                          </span>
                          {activeTier.reward.affection && (
                            <span className="inline-flex items-center gap-1 text-[#B83344] dark:text-rose-400">
                              <RpgHeartIcon size={12} />
                              {activeTier.reward.affection}
                            </span>
                          )}
                          {activeTier.reward.crystal && (
                            <span className="inline-flex items-center gap-1 text-[#6E48A3] dark:text-violet-400">
                              <RpgGemIcon size={12} />
                              {activeTier.reward.crystal.amount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isTierClaimed ? (
                        <span className="ui-plaque-done animate-ui-stamp inline-flex items-center px-2.5 py-1 rounded-[6px] font-sans text-[10px] font-bold uppercase">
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
                          className="rpg-slot px-3 py-2 rounded-[7px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/75 shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_3px_0_#241409] font-sans text-[11px] font-bold uppercase cursor-pointer"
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
                className={`ui-shelf-card p-2.5 rounded-[8px] border transition-colors ${
                  justClaimed ? "animate-quest-pop" : ""
                } ${
                  quest.isClaimed
                    ? "bg-[#EAE0CC] dark:bg-[#141210] border-[#3B2314]/45 dark:border-[#4A3628] opacity-80"
                    : quest.isCompleted
                    ? "bg-[#FFF3DE] dark:bg-[#231E1A] border-[#E86A17] shadow-[0_3px_0_#9A3D08]"
                    : "bg-[#FFF9ED] dark:bg-[#1C1917] border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409]"
                }`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-[7px] border shrink-0 flex items-center justify-center ${
                        quest.isCompleted && !quest.isClaimed
                          ? "bg-[#FBE3BE] dark:bg-amber-950/50 border-[#E86A17]"
                          : "bg-[#EFE4CE] dark:bg-[#141210] border-[#3B2314]/65 dark:border-[#4A3628]"
                      }`}
                    >
                      <IconComponent size={20} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3
                          className={`font-sans text-xs font-extrabold uppercase truncate ${
                            quest.isClaimed
                              ? "line-through text-[#7C6046]"
                              : "text-[#2D1A0E] dark:text-white"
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
                              ? "text-[#E86A17]"
                              : "text-[#7C6046] hover:text-[#2D1A0E] dark:hover:text-white"
                          }`}
                        >
                          <RpgHelpIcon size={13} />
                        </button>
                      </div>

                      {openHintId === quest.id && (
                        <p className="mt-1 px-2 py-1 rounded-[6px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/45 dark:border-[#4A3628] text-[11px] font-semibold leading-snug text-[#4F3520] dark:text-neutral-300">
                          {quest.description}
                        </p>
                      )}

                      {/* Progress Bar */}
                      <div
                        role="progressbar"
                        aria-valuenow={quest.currentCount}
                        aria-valuemin={0}
                        aria-valuemax={quest.targetCount}
                        className="mt-1.5 h-2.5 rounded-[3px] bg-[#E2D4B8] dark:bg-[#141210] border-[1.5px] border-[#3B2314] overflow-hidden"
                      >
                        <div
                          className={`h-full transition-all duration-300 ${
                            quest.isClaimed
                              ? "bg-[#C78328]"
                              : quest.isCompleted
                              ? "bg-[#E86A17]"
                              : "bg-[#E8B143]"
                          }`}
                          style={{ width: `${questPercent}%` }}
                        />
                      </div>

                      {/* Reward Chips */}
                      <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono-hud font-bold">
                        <span className="inline-flex items-center gap-1 text-[#A6651A] dark:text-amber-400">
                          <RpgCoinIcon size={12} />+{quest.rewardCoins}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#B83344] dark:text-rose-400">
                          <RpgHeartIcon size={12} />+{quest.rewardAffection}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Claim / Status Control */}
                  <div className="shrink-0">
                    {quest.isClaimed ? (
                      <span className="ui-plaque-done inline-flex items-center px-2.5 py-1 rounded-[6px] font-sans text-[10px] font-bold uppercase">
                        Selesai
                      </span>
                    ) : openedViaNoticeBoard && quest.isCompleted ? (
                      <button
                        type="button"
                        onClick={() => handleClaimQuest(quest.id)}
                        className="rpg-slot px-3 py-2 rounded-[7px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/75 shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_3px_0_#241409] font-sans text-[11px] font-bold uppercase cursor-pointer"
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
            className={`mt-2 p-2.5 rounded-[8px] border flex items-center justify-between gap-2.5 transition-colors ${
              chestOpenedPop ? "animate-quest-pop" : ""
            } ${
              allQuestsClaimed && !isAllClearClaimed
                ? "bg-[#FFF3DE] dark:bg-[#231E1A] border-[#E86A17] shadow-[0_1.5px_0_rgba(154,61,8,0.5)]"
                : "bg-[#EFE4CE] dark:bg-[#141210] border-[#3B2314]/70 dark:border-[#4A3628]"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-[7px] border border-[#3B2314]/75 shrink-0 flex items-center justify-center bg-[#FAF3E3] dark:bg-[#1C1917]">
                <RpgGiftIcon size={22} />
              </div>
              <div className="min-w-0">
                <div className="font-sans text-xs font-extrabold uppercase text-[#2D1A0E] dark:text-white">
                  Bonus Harian
                </div>
                <div className="flex items-center gap-2 font-mono-hud text-[11px] font-bold mt-0.5">
                  <span className="inline-flex items-center gap-1 text-[#A6651A] dark:text-amber-400">
                    <RpgCoinIcon size={12} />+{DAILY_ALL_CLEAR_REWARD_COINS}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#B83344] dark:text-rose-400">
                    <RpgHeartIcon size={12} />+{DAILY_ALL_CLEAR_REWARD_AFFECTION}
                  </span>
                </div>
              </div>
            </div>

            {isAllClearClaimed ? (
              <span className="ui-plaque-done inline-flex items-center px-2.5 py-1 rounded-[6px] font-sans text-[10px] font-bold uppercase shrink-0">
                Selesai
              </span>
            ) : openedViaNoticeBoard ? (
              <button
                type="button"
                disabled={!allQuestsClaimed}
                onClick={handleClaimChest}
                className={`rpg-slot shrink-0 px-3.5 py-2 rounded-[7px] font-sans text-[11px] font-bold uppercase ${
                  allQuestsClaimed
                    ? "bg-[#E8B143] hover:bg-[#DBA132] text-[#2D1A0E] border border-[#3B2314]/75 shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_3px_0_#241409] cursor-pointer"
                    : "ui-plaque-muted cursor-not-allowed"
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
