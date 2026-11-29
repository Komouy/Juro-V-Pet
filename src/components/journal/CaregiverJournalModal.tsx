import React from "react";
import {
  BookOpen,
  X,
  Utensils,
  Droplets,
  Footprints,
  Fish,
  Pickaxe,
  Award,
  Check,
} from "lucide-react";
import { STARTER_QUESTS, type StarterQuest } from "../../data/journalQuests";
import { useJournalStore } from "../../stores/journalStore";

export interface CaregiverJournalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const QUEST_ICONS: Record<StarterQuest["iconName"], React.FC<{ size?: number; className?: string; strokeWidth?: number }>> = {
  utensils: Utensils,
  droplets: Droplets,
  footprints: Footprints,
  fish: Fish,
  pickaxe: Pickaxe,
};

export const CaregiverJournalModal: React.FC<CaregiverJournalModalProps> = ({
  isOpen,
  onClose,
}) => {
  const completedQuestIds = useJournalStore((s) => s.completedQuestIds);
  const completeQuest = useJournalStore((s) => s.completeQuest);

  if (!isOpen) return null;

  const totalQuests = STARTER_QUESTS.length;
  const completedCount = completedQuestIds.length;
  const progressPercent = Math.round((completedCount / totalQuests) * 100);
  const isAllCompleted = completedCount === totalQuests;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Jurnal Panduan Pengasuh"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-charcoal/60 backdrop-blur-[1px] select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[6px] bg-[#FDFBF7] dark:bg-[#1E2028] border-2 border-charcoal dark:border-[#4A4E5E] shadow-[4px_4px_0_#18181B] dark:shadow-[4px_4px_0_#09090B] flex flex-col max-h-[85vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <header className="px-4 py-3 border-b-2 border-charcoal dark:border-[#3F424E] bg-[#EFE9DC] dark:bg-[#141519] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-[3px] bg-juro-orange text-white border-2 border-charcoal flex items-center justify-center shadow-[0_2px_0_#18181B] shrink-0">
              <BookOpen size={15} strokeWidth={2.4} />
            </div>
            <div>
              <h2 className="font-pixel text-xs font-bold uppercase text-charcoal dark:text-white">
                Jurnal Pengasuh
              </h2>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium">
                Panduan Awal &amp; Misi Merawat Juro
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[4px] border-2 border-charcoal dark:border-[#4A4E5E] bg-[#FDFBF7] dark:bg-[#1E2028] text-charcoal dark:text-white hover:border-juro-orange hover:text-juro-orange shadow-[0_2px_0_#18181B] cursor-pointer"
            aria-label="Tutup Jurnal"
          >
            <X size={15} strokeWidth={2.4} />
          </button>
        </header>

        {/* Progress Summary Section */}
        <div className="p-4 border-b-2 border-charcoal/20 dark:border-[#3F424E] bg-[#FDFBF7] dark:bg-[#1E2028] shrink-0 space-y-2">
          <div className="flex items-center justify-between text-xs font-pixel font-bold uppercase">
            <span className="text-charcoal dark:text-neutral-200">Kemajuan Panduan</span>
            <span className="font-mono-hud text-juro-orange">
              {completedCount} / {totalQuests} Selesai ({progressPercent}%)
            </span>
          </div>

          <div className="w-full h-3 rounded-[3px] bg-[#E4E4E7] dark:bg-[#2A2D38] border-2 border-charcoal dark:border-[#3F424E] overflow-hidden p-0.5">
            <div
              className="h-full bg-juro-orange transition-all duration-300 rounded-[1px]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {isAllCompleted ? (
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[4px] bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-600 text-emerald-800 dark:text-emerald-300 text-xs font-pixel font-bold uppercase">
              <Award size={14} strokeWidth={2.4} className="shrink-0" />
              <span>Gelar Pengasuh Teladan Lembah Terbuka!</span>
            </div>
          ) : (
            <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-snug">
              Selesaikan panduan di bawah saat beraktivitas di lembah untuk mendapatkan bonus koin dan afeksi.
            </p>
          )}
        </div>

        {/* Quest List Body (Scrollable) */}
        <div className="p-3 sm:p-4 overflow-y-auto space-y-2.5 flex-1">
          {STARTER_QUESTS.map((quest, index) => {
            const isDone = completedQuestIds.includes(quest.id);
            const IconComponent = QUEST_ICONS[quest.iconName] || BookOpen;

            return (
              <div
                key={quest.id}
                className={`p-3 rounded-[6px] border-2 border-charcoal dark:border-[#4A4E5E] transition-all flex items-start justify-between gap-3 ${
                  isDone
                    ? "bg-[#F4F4F5] dark:bg-[#16171C] opacity-80"
                    : "bg-[#FDFBF7] dark:bg-[#1E2028] shadow-[0_2px_0_#18181B]"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-[4px] border-2 border-charcoal shrink-0 flex items-center justify-center ${
                      isDone
                        ? "bg-[#E4E4E7] dark:bg-[#2A2D38] text-neutral-500"
                        : "bg-[#FEF3C7] dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 shadow-[0_2px_0_#18181B]"
                    }`}
                  >
                    <IconComponent size={16} strokeWidth={2.2} />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-pixel text-[9px] text-neutral-500 uppercase">
                        #{index + 1}
                      </span>
                      <h3
                        className={`font-pixel text-[11px] font-bold uppercase truncate ${
                          isDone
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

                    <div className="mt-2 inline-flex items-center gap-2 text-[10px] font-mono-hud font-bold">
                      <span className="px-1.5 py-0.5 rounded-[2px] bg-[#EFE9DC] dark:bg-[#2A2D38] border border-charcoal dark:border-[#3F424E] text-amber-700 dark:text-amber-400">
                        +{quest.rewardCoins} Koin
                      </span>
                      <span className="px-1.5 py-0.5 rounded-[2px] bg-[#EFE9DC] dark:bg-[#2A2D38] border border-charcoal dark:border-[#3F424E] text-pink-700 dark:text-pink-400">
                        +{quest.rewardAffection} Afeksi
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 flex items-center">
                  {isDone ? (
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border-2 border-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-pixel text-[9px] font-bold uppercase shadow-[0_2px_0_#16A34A]">
                      <Check size={12} strokeWidth={2.6} />
                      <span>Selesai</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => completeQuest(quest.id)}
                      className="px-2.5 py-1.5 rounded-[4px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-pixel text-[9px] font-bold uppercase cursor-pointer"
                    >
                      Klaim
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer info */}
        <footer className="px-4 py-2.5 border-t-2 border-charcoal dark:border-[#3F424E] bg-[#EFE9DC] dark:bg-[#141519] flex items-center justify-between text-[11px] text-neutral-600 dark:text-neutral-400 shrink-0">
          <span>Panduan terhubung otomatis saat aksi dilakukan.</span>
          <button
            type="button"
            onClick={onClose}
            className="font-pixel text-[10px] font-bold uppercase text-charcoal dark:text-white hover:text-juro-orange cursor-pointer"
          >
            Tutup
          </button>
        </footer>
      </div>
    </div>
  );
};
