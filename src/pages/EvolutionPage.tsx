import React from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { ProgressBar } from "../components/ui/ProgressBar";
import { usePetStore } from "../stores/petStore";
import { useGameStore } from "../stores/gameStore";
import { TrendingUp, CheckCircle2, X, Gift, Lock } from "lucide-react";
import { soundEffects } from "../engine/audio/soundEffects";
import { ItemIllustration } from "../components/items/ItemIllustration";

const StageEmblem: React.FC<{ stage: 1 | 2 | 3; unlocked: boolean }> = ({
  stage,
  unlocked,
}) => {
  const fillMain = unlocked ? "#F97316" : "#9CA3AF";
  const fillLight = unlocked ? "#FDBA74" : "#D1D5DB";

  return (
    <div className="w-12 h-12 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal dark:border-[#232328] flex items-center justify-center shrink-0">
      <svg
        width="28"
        height="28"
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {stage === 1 && (
          <>
            <rect x="5" y="5" width="6" height="6" fill={fillMain} />
            <rect x="6" y="4" width="4" height="1" fill={fillMain} />
            <rect x="4" y="7" width="8" height="4" fill={fillMain} />
            <rect x="6" y="6" width="2" height="1" fill={fillLight} />
            <rect x="6" y="8" width="1" height="1" fill="#171717" />
            <rect x="9" y="8" width="1" height="1" fill="#171717" />
          </>
        )}
        {stage === 2 && (
          <>
            <rect x="4" y="4" width="8" height="8" fill={fillMain} />
            <rect x="3" y="6" width="10" height="5" fill={fillMain} />
            <rect x="5" y="3" width="6" height="1" fill={fillMain} />
            <rect x="5" y="5" width="2" height="2" fill={fillLight} />
            <rect x="5" y="8" width="2" height="2" fill="#171717" />
            <rect x="9" y="8" width="2" height="2" fill="#171717" />
            <rect x="5" y="8" width="1" height="1" fill="#FFFFFF" />
            <rect x="9" y="8" width="1" height="1" fill="#FFFFFF" />
          </>
        )}
        {stage === 3 && (
          <>
            {/* Mini Crown + Radiant Juro */}
            <rect x="5" y="1" width="1" height="2" fill="#FACC15" />
            <rect x="7" y="1" width="2" height="2" fill="#FACC15" />
            <rect x="10" y="1" width="1" height="2" fill="#FACC15" />
            <rect x="5" y="3" width="6" height="1" fill="#EAB308" />
            <rect x="3" y="5" width="10" height="8" fill={fillMain} />
            <rect x="2" y="7" width="12" height="5" fill={fillMain} />
            <rect x="4" y="6" width="3" height="2" fill={fillLight} />
            <rect x="5" y="9" width="2" height="2" fill="#171717" />
            <rect x="9" y="9" width="2" height="2" fill="#171717" />
            <rect x="5" y="9" width="1" height="1" fill="#FFFFFF" />
            <rect x="9" y="9" width="1" height="1" fill="#FFFFFF" />
          </>
        )}
      </svg>
    </div>
  );
};

export const EvolutionPage: React.FC = () => {
  const navigate = useNavigate();
  const { name, level, xp, xpToNextLevel } = usePetStore();
  const { claimedEvolutionRewards, claimEvolutionReward } = useGameStore();

  const xpPercent = Math.min(100, Math.round((xp / xpToNextLevel) * 100));

  const handleClaim = (stageNum: 2 | 3) => {
    soundEffects.playClick();
    const result = claimEvolutionReward(stageNum, level);
    if (result.success) {
      soundEffects.playLevelUp();
    }
  };

  const physicalStages = [
    {
      num: 1 as const,
      levelRange: "Lv. 1 – 4",
      stageName: "Tetes Jeli",
      current: level >= 1 && level < 5,
      completed: level >= 5,
      perks: [
        "Ukuran awal mungil (68% – 85%)",
        "Lompatan kinetik",
        "Respons sentuhan interaktif",
      ],
      reward: null,
    },
    {
      num: 2 as const,
      levelRange: "Lv. 5 – 9",
      stageName: "Slime Memantul",
      current: level >= 5 && level < 10,
      completed: level >= 10,
      perks: [
        "Ukuran tubuh remaja (100%)"
      ],
      reward: {
        stageNum: 2 as const,
        claimed: claimedEvolutionRewards.includes(2),
        canClaim: level >= 5 && !claimedEvolutionRewards.includes(2),
        items: [
          {
            label: "Warna Sakura Jeli",
            detail: "Palet merah muda lembut",
            previewType: "skin" as const,
          },
          {
            label: "250 Koin",
            detail: "Modal belanja toko",
            previewType: "coin" as const,
          },
        ],
      },
    },
    {
      num: 3 as const,
      levelRange: "Lv. 10+",
      stageName: "Juro Mulia",
      current: level >= 10,
      completed: false,
      perks: [
        "Ukuran dewasa maksimal (120%)"
      ],
      reward: {
        stageNum: 3 as const,
        claimed: claimedEvolutionRewards.includes(3),
        canClaim: level >= 10 && !claimedEvolutionRewards.includes(3),
        items: [
          {
            label: "Topi Mahkota Mulia",
            detail: "Aksesoris kepala emas",
            previewType: "hat" as const,
          },
          {
            label: "2 Kristal Ametis",
            detail: "Kristal tambang langka",
            previewType: "crystal" as const,
          },
          {
            label: "500 Koin",
            detail: "Koin hadiah kedewasaan",
            previewType: "coin" as const,
          },
        ],
      },
    },
  ];

  return (
    <section className="w-full px-4 sm:px-6 py-4 sm:py-5 space-y-4">
      {/* Compact Console Header */}
      <div className="border-b-2 border-dashed border-charcoal/20 dark:border-[#232328] pb-3.5 flex items-center justify-between gap-3">
        <h1 className="font-pixel text-base sm:text-lg font-bold uppercase text-charcoal dark:text-white tracking-wide flex items-center gap-2 shrink-0">
          <TrendingUp size={18} strokeWidth={2.2} className="text-juro-orange" />
          <span>Evolusi</span>
        </h1>
        <div className="flex items-center gap-2.5">
          <span className="text-xs text-neutral-600 dark:text-neutral-400 hidden sm:inline">
            Tahapan pertumbuhan Juro
          </span>
          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              navigate("/");
            }}
            className="console-btn-bevel w-8 h-8 rounded-[4px] border-2 border-charcoal dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#09090B] shadow-[0_2px_0_#18181B] inline-flex items-center justify-center text-charcoal hover:text-juro-orange dark:text-neutral-200 transition-colors cursor-pointer"
            aria-label="Tutup dan kembali ke Home"
            title="Kembali ke Home"
          >
            <X size={16} strokeWidth={2.4} />
          </button>
        </div>
      </div>

      {/* Progress Level Card */}
      <Card shadowOffset="sm" variant="warm" className="p-4">
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <h2 className="font-pixel text-sm sm:text-base font-bold uppercase text-charcoal dark:text-white">
            {name} · Level {level}
          </h2>
          <span className="font-mono-hud text-xs font-bold text-charcoal/75 dark:text-neutral-300">
            {xp}/{xpToNextLevel} XP
          </span>
        </div>

        <ProgressBar
          label={`Menuju Level ${level + 1}`}
          value={xpPercent}
          icon={TrendingUp}
          color="bg-juro-orange"
        />
      </Card>

      {/* Section: Wujud Fisik */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between border-b-2 border-dashed border-charcoal/20 dark:border-[#232328] pb-2.5">
          <h2 className="font-pixel text-xs sm:text-sm font-bold uppercase text-charcoal dark:text-white">
            Wujud Fisik
          </h2>
          <span className="font-mono-hud text-xs text-neutral-600 dark:text-neutral-400">
            3 tahap pertumbuhan (perubahan ukuran tubuh)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {physicalStages.map((stage) => {
            const isUnlocked = stage.completed || stage.current;
            return (
              <Card
                key={stage.stageName}
                shadowOffset="sm"
                variant={stage.current ? "warm" : "default"}
                className={`p-4 flex flex-col justify-between gap-3.5 transition-all ${
                  stage.current
                    ? "border-juro-orange"
                    : !isUnlocked
                    ? "opacity-80"
                    : ""
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <StageEmblem stage={stage.num} unlocked={isUnlocked} />
                      <div className="min-w-0">
                        <span className="font-mono-hud text-xs text-neutral-600 dark:text-neutral-400 block">
                          {stage.levelRange}
                        </span>
                        <h3 className="text-sm font-bold text-charcoal dark:text-white mt-0.5 truncate">
                          {stage.stageName}
                        </h3>
                      </div>
                    </div>
                    <span
                      className={`font-pixel text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] border shrink-0 ${
                        stage.completed
                          ? "bg-emerald-50 text-emerald-700 border-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : stage.current
                          ? "bg-[#FFF1DF] text-juro-orange-deep border-juro-orange"
                          : "bg-[#EFE9DC] text-neutral-500 border-charcoal/30 dark:bg-[#09090B] dark:text-neutral-400"
                      }`}
                    >
                      {stage.completed ? "Selesai" : stage.current ? "Aktif" : "Terkunci"}
                    </span>
                  </div>

                  {/* Physical perks list */}
                  <div className="pt-3 border-t-2 border-dashed border-charcoal/15 dark:border-[#232328] space-y-1.5">
                    {stage.perks.map((perk) => (
                      <div
                        key={perk}
                        className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-200"
                      >
                        <CheckCircle2
                          size={13}
                          strokeWidth={2.2}
                          className={
                            isUnlocked
                              ? "text-emerald-600 shrink-0"
                              : "text-neutral-400 shrink-0"
                          }
                        />
                        <span>{perk}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Claimable Evolution Reward Box */}
                {stage.reward && (
                  <div className="pt-3 border-t-2 border-dashed border-charcoal/15 dark:border-[#232328] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-pixel text-[11px] font-bold uppercase text-charcoal dark:text-white flex items-center gap-1.5">
                        <Gift size={13} className="text-juro-orange" />
                        <span>Hadiah Evolusi</span>
                      </span>
                    </div>

                    <div className="space-y-1.5 rounded-[4px] bg-[#EFE9DC]/70 dark:bg-[#09090B]/80 border border-charcoal/20 dark:border-[#232328] p-2">
                      {stage.reward.items.map((item) => (
                        <div key={item.label} className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            {item.previewType === "skin" && (
                              <div
                                className="w-5 h-5 rounded-full border border-black/20 shrink-0"
                                style={{
                                  background: "radial-gradient(circle at 35% 28%, #FECDD3 0%, #FB7185 75%)",
                                }}
                              />
                            )}
                            {item.previewType === "hat" && (
                              <div className="w-5 h-5 flex items-center justify-center shrink-0">
                                <ItemIllustration id="hat-crown" size={20} />
                              </div>
                            )}
                            {item.previewType === "crystal" && (
                              <div className="w-5 h-5 flex items-center justify-center shrink-0">
                                <ItemIllustration id="crystal-amethyst" size={20} />
                              </div>
                            )}
                            {item.previewType === "coin" && (
                              <div className="w-5 h-5 rounded-[3px] bg-amber-400 text-amber-900 border border-amber-600 flex items-center justify-center shrink-0 font-pixel text-[10px] font-bold">
                                K
                              </div>
                            )}
                            <span className="font-bold text-charcoal dark:text-white truncate">
                              {item.label}
                            </span>
                          </div>
                          <span className="font-mono-hud text-[10px] text-neutral-500 dark:text-neutral-400 shrink-0">
                            {item.detail}
                          </span>
                        </div>
                      ))}
                    </div>

                    {stage.reward.claimed ? (
                      <div className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-[4px] bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-600 dark:border-emerald-500 text-emerald-700 dark:text-emerald-300 font-pixel text-[11px] font-bold uppercase select-none">
                        <span>Hadiah Selesai Diklaim</span>
                      </div>
                    ) : stage.reward.canClaim ? (
                      <button
                        type="button"
                        onClick={() => handleClaim(stage.reward!.stageNum)}
                        className="console-btn-bevel w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-[4px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-pixel text-xs font-bold uppercase cursor-pointer"
                      >
                        <Gift size={14} />
                        <span>Klaim Hadiah</span>
                      </button>
                    ) : (
                      <div className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border border-charcoal/20 text-neutral-500 font-pixel text-[10px] font-bold uppercase select-none">
                        <Lock size={12} />
                        <span>Buka di Level {stage.num === 2 ? "5" : "10"}</span>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
};
