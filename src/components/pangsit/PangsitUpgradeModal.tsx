import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import {
  PANGSIT_UPGRADE_TIERS,
  evaluatePangsitUpgrade,
} from "../../data/pangsitUpgradeCatalog";
import { useGameStore } from "../../stores/gameStore";
import { usePersonalityStore } from "../../stores/personalityStore";
import { recordUnifiedCareAction } from "../../application/useCases/careUseCases";
import { soundEffects } from "../../engine/audio/soundEffects";
import {
  RpgArrowUpIcon,
  RpgCheckIcon,
  RpgCloseIcon,
  RpgCoinIcon,
} from "../ui/JuroRpgIcons";

export interface PangsitUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PangsitUpgradeModal: React.FC<PangsitUpgradeModalProps> = ({
  isOpen,
  onClose,
}) => {
  const coins = useGameStore((s) => s.coins);
  const pangsitLevel = useGameStore((s) => s.pangsitLevel ?? 1);
  const upgradePangsitShop = useGameStore((s) => s.upgradePangsitShop);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const evaluation = evaluatePangsitUpgrade(pangsitLevel, coins);

  const handleUpgrade = () => {
    const res = upgradePangsitShop();
    if (!res.ok || !res.newLevel) {
      soundEffects.playError();
      return;
    }
    soundEffects.playLevelUp();
    const tier = PANGSIT_UPGRADE_TIERS.find((t) => t.level === res.newLevel);
    recordUnifiedCareAction({
      actionType: "shop",
      fallbackLogType: "interaction",
      description: `Meningkatkan Toko Pangsit ke Level ${res.newLevel}, ${tier?.name ?? "Kedai Baru"}.`,
      statChanges: { coins: -(res.cost ?? 0) },
    });
    usePersonalityStore
      .getState()
      .recordMoment(
        `Toko Pangsit naik ke Level ${res.newLevel}: ${tier?.name ?? "Kedai Baru"}.`,
        "pangsit"
      );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 bg-[#1A1008]/60 select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEffects.playDismiss();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Upgrade Kedai"
        className="ui-wood-shell juro-modal-shell w-full max-w-sm land-short:max-w-lg max-h-[calc(100dvh-1.25rem)] flex flex-col rounded-[12px] overflow-hidden"
      >
        <div className="ui-wood-header juro-page-header px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <RpgArrowUpIcon size={16} className="text-[#FACC15] shrink-0" />
            <h2 className="font-sans text-xs font-extrabold uppercase tracking-wide text-[#FFFBEB] truncate">
              Upgrade Kedai
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 font-mono-hud text-xs font-bold text-[#FEF3C7]">
              <RpgCoinIcon size={12} />
              {coins}
            </span>
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              className="w-7 h-7 rounded-[6px] bg-[#FAF3E3] border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center text-[#2D1A0E] cursor-pointer"
              aria-label="Tutup"
            >
              <RpgCloseIcon size={12} />
            </button>
          </div>
        </div>

        <div className="ui-parchment-well m-2 rounded-[9px] overflow-y-auto overflow-x-hidden flex-1 min-h-0 flex flex-col">
          <div className="grid grid-cols-1 land-short:grid-cols-2 divide-y land-short:divide-y-0 land-short:gap-1.5 land-short:p-2 divide-[#3B2314]/15">
            {PANGSIT_UPGRADE_TIERS.map((tier) => {
              const unlocked = pangsitLevel >= tier.level;
              const isCurrent = pangsitLevel === tier.level;
              const speedPct = Math.round((1 - tier.cookSpeedMultiplier) * 100);
              return (
                <div
                  key={tier.level}
                  className={`px-3 py-2.5 land-short:px-2.5 land-short:py-2 land-short:rounded-[8px] land-short:border land-short:border-[#3B2314]/25 flex items-center justify-between gap-2.5 ${
                    isCurrent
                      ? "bg-[#FFF7ED] border-l-4 border-l-[#E86A17] land-short:border-[#E86A17]/75"
                      : !unlocked
                      ? "opacity-75"
                      : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-hud text-[10px] font-bold text-[#9A3412]">
                        Lv.{tier.level}
                      </span>
                      <span className="text-xs font-extrabold text-[#2D1A0E] truncate">
                        {tier.name}
                      </span>
                    </div>
                    <p className="text-[10px] font-semibold text-[#6B4F37] mt-0.5 truncate">
                      Tip +{tier.tipBonusPct}%
                      {speedPct > 0 ? ` · Cepat +${speedPct}%` : ""}
                    </p>
                  </div>

                  {unlocked ? (
                    <RpgCheckIcon size={16} className="text-[#16A34A] shrink-0" />
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mono-hud text-[11px] font-bold text-[#6B4423] shrink-0">
                      <RpgCoinIcon size={11} />
                      {tier.coinCost}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-2.5 border-t border-[#3B2314]/20 bg-[#EFE4CE]/60">
            {evaluation.nextTier ? (
              <button
                type="button"
                disabled={!evaluation.canUpgrade}
                onClick={handleUpgrade}
                className={`w-full py-2 land-short:py-1.5 rounded-[7px] font-sans text-xs font-extrabold uppercase border inline-flex items-center justify-center gap-1.5 transition-colors ${
                  evaluation.canUpgrade
                    ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] cursor-pointer"
                    : "bg-[#E7DCC7] text-[#8A735B] border-[#3B2314]/35 cursor-not-allowed"
                }`}
              >
                {evaluation.canUpgrade ? (
                  <>
                    <span>Lv.{evaluation.nextTier.level}</span>
                    <RpgCoinIcon size={12} />
                    <span className="font-mono-hud">{evaluation.nextTier.coinCost}</span>
                  </>
                ) : (
                  <span>-</span>
                )}
              </button>
            ) : (
              <p className="py-1 text-center font-sans text-[11px] font-extrabold uppercase text-[#166534]">
                Maksimal
              </p>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
