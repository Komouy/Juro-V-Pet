import React from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { HelpHintPopover } from "../components/ui/HelpHintPopover";
import { ProgressBar } from "../components/ui/ProgressBar";
import { useShallow } from "zustand/react/shallow";
import { usePetStore } from "../stores/petStore";
import { useGameStore } from "../stores/gameStore";
import {
  RpgCloseIcon,
  RpgEvolutionIcon,
  RpgGiftIcon,
  RpgLockIcon,
} from "../components/ui/JuroRpgIcons";
import { soundEffects } from "../engine/audio/soundEffects";
import { ItemIllustration } from "../components/items/ItemIllustration";
import { EvolutionJuroPreview } from "../components/pet/EvolutionJuroPreview";

const StageEmblem: React.FC<{ stage: 1 | 2 | 3; unlocked: boolean }> = ({
  stage,
  unlocked,
}) => {
  const fillMain = unlocked ? "#F97316" : "#9CA3AF";
  const fillLight = unlocked ? "#FDBA74" : "#D1D5DB";

  return (
    <div className="w-11 h-11 rounded-[8px] bg-[#EFE4CE] border border-[#3B2314]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1.5px_0_rgba(36,20,9,0.38)] flex items-center justify-center shrink-0">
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
  const { name, level, xp, xpToNextLevel } = usePetStore(
    useShallow((s) => ({
      name: s.name,
      level: s.level,
      xp: s.xp,
      xpToNextLevel: s.xpToNextLevel,
    }))
  );
  const { claimedEvolutionRewards, claimEvolutionReward, activeSkin, activeHat } = useGameStore(
    useShallow((s) => ({
      claimedEvolutionRewards: s.claimedEvolutionRewards,
      claimEvolutionReward: s.claimEvolutionReward,
      activeSkin: s.activeSkin,
      activeHat: s.activeHat,
    }))
  );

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
      stageName: "Pangsit Mungil",
      current: level >= 1 && level < 5,
      completed: level >= 5,
      perks: [
        "Ukuran awal mungil",
        "Lompatan kinetik",
        "Respons sentuhan",
      ],
      reward: null,
    },
    {
      num: 2 as const,
      levelRange: "Lv. 5 – 9",
      stageName: "Pangsit Kenyal",
      current: level >= 5 && level < 10,
      completed: level >= 10,
      perks: [],
      reward: {
        stageNum: 2 as const,
        claimed: claimedEvolutionRewards.includes(2),
        canClaim: level >= 5 && !claimedEvolutionRewards.includes(2),
        items: [
          {
            label: "Warna Sakura Lembut",
            detail: "Palet merah muda lembut",
            previewType: "skin" as const,
          },
          {
            label: "250 Koin",
            detail: "Modal belanja Warung",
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
      perks: [],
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
    <section className="w-full space-y-4 land-short:space-y-2">
      {/* Wooden Header */}
      <div className="ui-wood-header juro-page-header px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <h1 className="font-sans text-base sm:text-lg font-bold uppercase text-[#FFFBEB] tracking-wide flex items-center gap-2 shrink-0">
          <span className="w-8 h-8 rounded-[7px] bg-[#5C3A21] border border-[#2A180B]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] flex items-center justify-center shrink-0">
            <RpgEvolutionIcon size={18} />
          </span>
          <span>Evolusi</span>
        </h1>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              navigate("/");
            }}
            className="rpg-slot w-8 h-8 rounded-[7px] border border-[#3B2314]/75 bg-[#FFF9ED] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center text-[#2B190E] hover:bg-[#FFF0D8] hover:text-[#C85310] cursor-pointer"
            aria-label="Tutup dan kembali ke Home"
            title="Kembali"
          >
            <RpgCloseIcon size={15} />
          </button>
        </div>
      </div>

      <div className="juro-page-body px-4 sm:px-6 pb-5 space-y-4">

      {/* Live 3D Juro Preview & Progress Level Card */}
      <Card shadowOffset="sm" variant="warm" className="p-4 space-y-3.5">
        <EvolutionJuroPreview
          level={level}
          activeSkin={activeSkin}
          activeHat={activeHat}
        />
        <div>
          <div className="flex items-center justify-between gap-3 mb-2">
            <h2 className="font-sans text-sm sm:text-base font-bold uppercase text-charcoal">
              {name} · Level {level}
            </h2>
          </div>

          <ProgressBar
            label={`Menuju Level ${level + 1}`}
            value={xpPercent}
            icon={RpgEvolutionIcon}
            color="bg-juro-orange"
          />
        </div>
      </Card>

      {/* Section: Wujud Fisik */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#8B5A2B]/25 dark:border-[#232328] pb-2">
          <h2 className="font-sans text-xs sm:text-sm font-bold uppercase text-[#2D1A0E] dark:text-white">
            Wujud Fisik
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {physicalStages.map((stage) => {
            const isUnlocked = stage.completed || stage.current;
            return (
              <Card
                key={stage.stageName}
                shadowOffset="sm"
                variant={stage.current ? "warm" : "default"}
                className={`ui-shelf-card p-4 flex flex-col justify-between gap-3.5 transition-all ${stage.current
                    ? "border-juro-orange"
                    : !isUnlocked
                      ? "opacity-80"
                      : ""
                  }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={stage.current ? "animate-ui-bob" : ""}>
                        <StageEmblem stage={stage.num} unlocked={isUnlocked} />
                      </div>
                      <div className="min-w-0">
                        <span className="font-mono-hud text-xs text-neutral-600 dark:text-neutral-400 block">
                          {stage.levelRange}
                        </span>
                        <h3 className="text-sm font-bold text-[#2D1A0E] dark:text-white mt-0.5 truncate">
                          {stage.stageName}
                        </h3>
                      </div>
                    </div>
                  </div>

                  {/* Physical perks list */}
                  {stage.perks.length > 0 && (
                    <div className="pt-3 border-t-2 border-[#8B5A2B]/20 dark:border-[#232328] space-y-1.5">
                      {stage.perks.map((perk) => (
                        <div
                          key={perk}
                          className={`text-xs ${isUnlocked ? "text-charcoal font-medium" : "text-neutral-500"
                            }`}
                        >
                          - {perk}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Claimable Evolution Reward Box */}
                {stage.reward && (
                  <div className="pt-3 border-t-2 border-[#8B5A2B]/20 dark:border-[#232328] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white flex items-center gap-1.5">
                        <RpgGiftIcon size={14} />
                        <span>Hadiah Evolusi</span>
                      </span>
                      <HelpHintPopover
                        label={`Detail Hadiah ${stage.stageName}`}
                        text={stage.reward.items.map((i) => `${i.label}: ${i.detail}`).join(" · ")}
                        align="right"
                      />
                    </div>

                    <div className="space-y-1.5 rounded-[7px] bg-[#EFE4CE] dark:bg-[#09090B]/80 border-2 border-[#3B2314]/80 dark:border-[#232328] p-2">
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
                              <div className="w-5 h-5 rounded-[3px] bg-amber-400 text-amber-900 border border-amber-600 flex items-center justify-center shrink-0 font-sans text-[10px] font-bold">
                                K
                              </div>
                            )}
                            <span className="font-bold text-charcoal dark:text-white truncate">
                              {item.label}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {stage.reward.claimed ? (
                      <div className="ui-plaque-done animate-ui-stamp w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-[6px] font-sans text-[11px] font-bold uppercase select-none">
                        <span>Hadiah Selesai Diklaim</span>
                      </div>
                    ) : stage.reward.canClaim ? (
                      <button
                        type="button"
                        onClick={() => handleClaim(stage.reward!.stageNum)}
                        className="rpg-slot w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-[7px] bg-[#E86A17] hover:bg-[#D45B0E] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] font-sans text-xs font-bold uppercase cursor-pointer"
                      >
                        <RpgGiftIcon size={14} />
                        <span>Klaim Hadiah</span>
                      </button>
                    ) : (
                      <div className="ui-plaque-locked w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-[6px] font-sans text-[10px] font-bold uppercase select-none">
                        <RpgLockIcon size={13} />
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
      </div>
    </section>
  );
};
