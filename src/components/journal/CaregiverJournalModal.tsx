import React, { useEffect, useState } from "react";
import {
  CalendarCheck,
  X,
  Utensils,
  Droplets,
  Footprints,
  Fish,
  Pickaxe,
  Coins,
  Check,
  Clock,
  Gift,
} from "lucide-react";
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
  React.FC<{ size?: number; className?: string; strokeWidth?: number }>
> = {
  utensils: Utensils,
  droplets: Droplets,
  footprints: Footprints,
  fish: Fish,
  pickaxe: Pickaxe,
  coins: Coins,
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
        `${String(hours).padStart(2, "0")}j ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}d`
      );
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [isOpen, checkAndRefreshDailyQuests]);

  if (!isOpen) return null;

  const totalQuests = dailyQuests.length;
  const claimedCount = dailyQuests.filter((q) => q.isClaimed).length;
  const progressPercent = totalQuests > 0 ? Math.round((claimedCount / totalQuests) * 100) : 0;
  const allQuestsClaimed = totalQuests > 0 && dailyQuests.every((q) => q.isClaimed);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Misi Harian Lembah"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-charcoal/60 backdrop-blur-[1px] select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[4px_4px_0_#18181B] dark:shadow-[4px_4px_0_#000000] flex flex-col max-h-[88vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <header className="px-4 py-3 border-b-2 border-charcoal dark:border-[#232328] bg-[#EFE9DC] dark:bg-[#09090B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-[3px] bg-juro-orange text-white border-2 border-charcoal flex items-center justify-center shadow-[0_2px_0_#18181B] shrink-0">
              <CalendarCheck size={16} strokeWidth={2.4} />
            </div>
            <div>
              <h2 className="font-pixel text-xs font-bold uppercase text-charcoal dark:text-white">
                Misi Harian
              </h2>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium">
                Aktivitas Lembah &amp; Panduan Merawat Juro
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[4px] border-2 border-charcoal dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#121216] text-charcoal dark:text-white hover:border-juro-orange hover:text-juro-orange shadow-[0_2px_0_#18181B] cursor-pointer"
            aria-label="Tutup Misi Harian"
          >
            <X size={15} strokeWidth={2.4} />
          </button>
        </header>

        {/* Progress & Countdown Section */}
        <div className="p-4 border-b-2 border-charcoal/20 dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#121216] shrink-0 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-pixel font-bold uppercase">
            <span className="text-charcoal dark:text-neutral-200">Kemajuan Hari Ini</span>
            <span className="font-mono-hud text-juro-orange">
              {claimedCount} / {totalQuests} Selesai
            </span>
          </div>

          <div className="w-full h-3 rounded-[3px] bg-[#E4E4E7] dark:bg-[#18181D] border-2 border-charcoal dark:border-[#232328] overflow-hidden p-0.5">
            <div
              className="h-full bg-juro-orange transition-all duration-300 rounded-[1px]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-neutral-600 dark:text-neutral-400 pt-0.5">
            <span>Selesaikan misi harian untuk mendapatkan bonus koin &amp; afeksi.</span>
            {timeLeft && (
              <span className="inline-flex items-center gap-1 font-mono-hud font-bold text-neutral-700 dark:text-neutral-300 shrink-0 ml-2">
                <Clock size={12} className="text-neutral-500 shrink-0" />
                <span>{timeLeft}</span>
              </span>
            )}
          </div>
        </div>

        {/* Quest List Body (Scrollable) */}
        <div className="p-3 sm:p-4 overflow-y-auto space-y-2.5 flex-1">
          {dailyQuests.map((quest, index) => {
            const IconComponent = QUEST_ICONS[quest.iconName] || CalendarCheck;
            const progressRatio = Math.min(1, quest.currentCount / Math.max(1, quest.targetCount));
            const questPercent = Math.round(progressRatio * 100);

            return (
              <div
                key={quest.id}
                className={`p-3 rounded-[6px] border-2 border-charcoal dark:border-[#232328] transition-all flex flex-col gap-2.5 ${
                  quest.isClaimed
                    ? "bg-[#F4F4F5] dark:bg-[#09090B] opacity-80"
                    : "bg-[#FDFBF7] dark:bg-[#121216] shadow-[0_2px_0_#18181B]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-[4px] border-2 border-charcoal shrink-0 flex items-center justify-center ${
                        quest.isClaimed
                          ? "bg-[#E4E4E7] dark:bg-[#18181D] text-neutral-500"
                          : quest.isCompleted
                          ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shadow-[0_2px_0_#18181B]"
                          : "bg-[#EFE9DC] dark:bg-[#09090B] text-charcoal dark:text-neutral-300"
                      }`}
                    >
                      <IconComponent size={16} strokeWidth={2.2} />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-pixel text-[9px] text-neutral-500 uppercase">
                          #{index + 1}
                        </span>
                        <h3
                          className={`font-pixel text-[11px] font-bold uppercase truncate ${
                            quest.isClaimed
                              ? "line-through text-neutral-500 dark:text-neutral-400"
                              : "text-charcoal dark:text-white"
                          }`}
                        >
                          {quest.title}
                        </h3>
                      </div>

                      <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1 leading-snug">
                        {quest.description}
                      </p>
                    </div>
                  </div>

                  {/* Status / Claim Action */}
                  <div className="shrink-0 flex items-center">
                    {quest.isClaimed ? (
                      <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border-2 border-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-pixel text-[9px] font-bold uppercase shadow-[0_2px_0_#16A34A]">
                        <Check size={12} strokeWidth={2.6} />
                        <span>Selesai</span>
                      </div>
                    ) : quest.isCompleted ? (
                      <button
                        type="button"
                        onClick={() => claimDailyQuest(quest.id)}
                        className="console-btn-bevel px-3 py-1.5 rounded-[4px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-pixel text-[9px] font-bold uppercase cursor-pointer"
                      >
                        Klaim
                      </button>
                    ) : (
                      <div className="font-mono-hud text-[11px] font-bold text-neutral-500 dark:text-neutral-400 px-2 py-1 rounded-[3px] bg-[#EFE9DC] dark:bg-[#09090B] border border-charcoal/30">
                        {quest.currentCount} / {quest.targetCount}
                      </div>
                    )}
                  </div>
                </div>

                {/* Progress bar and Rewards footer */}
                <div className="pt-2 border-t border-dashed border-charcoal/15 dark:border-[#232328] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 max-w-xs">
                    <div className="w-full h-2 rounded-[2px] bg-[#E4E4E7] dark:bg-[#18181D] border border-charcoal/30 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          quest.isClaimed
                            ? "bg-neutral-400 dark:bg-neutral-500"
                            : quest.isCompleted
                            ? "bg-emerald-500"
                            : "bg-juro-orange"
                        }`}
                        style={{ width: `${questPercent}%` }}
                      />
                    </div>
                    <span className="font-mono-hud text-[10px] font-bold text-neutral-500 dark:text-neutral-400 shrink-0">
                      {quest.currentCount}/{quest.targetCount}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-[10px] font-mono-hud font-bold self-end sm:self-auto">
                    <span className="px-1.5 py-0.5 rounded-[2px] bg-[#EFE9DC] dark:bg-[#18181D] border border-charcoal/30 dark:border-[#232328] text-amber-700 dark:text-amber-400">
                      +{quest.rewardCoins} Koin
                    </span>
                    <span className="px-1.5 py-0.5 rounded-[2px] bg-[#EFE9DC] dark:bg-[#18181D] border border-charcoal/30 dark:border-[#232328] text-pink-700 dark:text-pink-400">
                      +{quest.rewardAffection} Afeksi
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* All-Clear Daily Bonus Card */}
          <div className="mt-3 p-3.5 rounded-[6px] border-2 border-charcoal dark:border-[#232328] bg-[#EFE9DC] dark:bg-[#09090B] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_2px_0_#18181B]">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-[4px] border-2 border-charcoal shrink-0 flex items-center justify-center ${
                  isAllClearClaimed
                    ? "bg-emerald-100 text-emerald-700 border-emerald-700"
                    : allQuestsClaimed
                    ? "bg-amber-300 text-charcoal shadow-[0_2px_0_#18181B]"
                    : "bg-[#FDFBF7] dark:bg-[#121216] text-neutral-500"
                }`}
              >
                <Gift size={20} strokeWidth={2.2} />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-pixel text-[11px] font-bold uppercase text-charcoal dark:text-white">
                    Peti Hadiah Harian
                  </h3>
                  {isAllClearClaimed && (
                    <span className="font-pixel text-[9px] px-1.5 py-0.5 rounded-[2px] bg-emerald-600 text-white font-bold uppercase">
                      Sudah Diklaim
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-snug">
                  {isAllClearClaimed
                    ? "Hadiah bonus harian telah berhasil diterima. Kembalilah besok untuk misi baru!"
                    : allQuestsClaimed
                    ? "Semua misi harian hari ini selesai! Tekan tombol untuk mengambil peti hadiah."
                    : "Selesaikan dan klaim seluruh misi di atas untuk membuka peti hadiah harian."}
                </p>
              </div>
            </div>

            <div className="shrink-0 flex items-center justify-end">
              {isAllClearClaimed ? (
                <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[4px] border-2 border-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-pixel text-[10px] font-bold uppercase">
                  <Check size={13} strokeWidth={2.6} />
                  <span>Selesai</span>
                </div>
              ) : allQuestsClaimed ? (
                <button
                  type="button"
                  onClick={claimAllClearBonus}
                  className="console-btn-bevel px-3.5 py-2 rounded-[4px] bg-amber-400 hover:bg-amber-500 text-charcoal border-2 border-charcoal shadow-[0_2px_0_#18181B] font-pixel text-[10px] font-bold uppercase cursor-pointer"
                >
                  Buka Peti (+{DAILY_ALL_CLEAR_REWARD_COINS} Koin)
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 font-mono-hud text-[11px] font-bold px-2.5 py-1 rounded-[3px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/20 text-neutral-500 dark:text-neutral-400">
                  <span>+{DAILY_ALL_CLEAR_REWARD_COINS} Koin</span>
                  <span>·</span>
                  <span>+{DAILY_ALL_CLEAR_REWARD_AFFECTION} Afeksi</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
