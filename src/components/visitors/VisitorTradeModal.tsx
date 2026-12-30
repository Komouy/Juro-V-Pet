import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { getVisitorDateKey, type VisitorSpec } from "../../data/visitorCatalog";
import { POTION_CATALOG, type StatPotionItem } from "../../data/economyCatalog";
import {
  getDirectFishBuyPrice,
  getRubahShopFish,
  type FishSpecies,
} from "../../engine/fishing/fishCatalog";
import {
  getVisitorDailyDialogue,
  resolveVisitorAffinityTier,
} from "../../domain/social/npcDailyEngine";
import {
  countVisitorOfferItems,
  peekVisitorOfferItemName,
  useVisitorStore,
} from "../../stores/visitorStore";
import { useSocialRitualStore } from "../../stores/socialRitualStore";
import { useGameStore } from "../../stores/gameStore";
import { useCookingStore } from "../../stores/cookingStore";
import { usePetStore } from "../../stores/petStore";
import { useMilestoneStore } from "../../stores/milestoneStore";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import { HelpHintPopover } from "../ui/HelpHintPopover";
import { PotionIllustration } from "../shop/PotionIllustration";
import { FishIllustration } from "../fishing/FishIllustration";
import {
  RpgCloseIcon,
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgFishIcon,
  RpgMealBowlIcon,
  RpgPotionIcon,
} from "../ui/JuroRpgIcons";

export interface VisitorTradeModalProps {
  visitor: VisitorSpec | null;
  onClose: () => void;
}

const VisitorArt: React.FC<{ id: VisitorSpec["id"] }> = ({ id }) => {
  if (id === "lantern-fox") {
    return (
      <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" r="24" fill="#FFF7ED" stroke="#18181B" strokeWidth="2.2" />
        <polygon points="14,25 16,10 26,20" fill="#F27D28" stroke="#18181B" strokeWidth="2" />
        <polygon points="15.5,14 16,10 19.5,13.5" fill="#3B2314" />
        <polygon points="42,25 40,10 30,20" fill="#F27D28" stroke="#18181B" strokeWidth="2" />
        <polygon points="40.5,14 40,10 36.5,13.5" fill="#3B2314" />
        <ellipse cx="28" cy="30" rx="14.5" ry="12" fill="#F27D28" stroke="#18181B" strokeWidth="2" />
        <ellipse cx="20" cy="34" rx="6.5" ry="5.5" fill="#FFF7EC" />
        <ellipse cx="36" cy="34" rx="6.5" ry="5.5" fill="#FFF7EC" />
        <ellipse cx="28" cy="34.5" rx="7" ry="5.5" fill="#FFF7EC" />
        <path d="M18 44 C20 39, 36 39, 38 44 Z" fill="#9F1239" stroke="#18181B" strokeWidth="1.6" />
        <circle cx="22.5" cy="27.5" r="2.5" fill="#18181B" />
        <circle cx="23.2" cy="26.7" r="0.9" fill="#FFFFFF" />
        <circle cx="33.5" cy="27.5" r="2.5" fill="#18181B" />
        <circle cx="34.2" cy="26.7" r="0.9" fill="#FFFFFF" />
        <ellipse cx="28" cy="32.2" rx="2.6" ry="2" fill="#1C1917" />
        <line x1="45" y1="22" x2="45" y2="33" stroke="#6B3F1D" strokeWidth="2" />
        <circle cx="45" cy="36" r="4.8" fill="#FDE047" stroke="#18181B" strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
      <circle cx="28" cy="28" r="24" fill="#EFF6FF" stroke="#18181B" strokeWidth="2.2" />
      <path d="M13 44 C15 31, 41 31, 43 44 Z" fill="#1E40AF" stroke="#18181B" strokeWidth="2" />
      <rect x="17" y="31" width="22" height="5.5" rx="2.5" fill="#F59E0B" stroke="#18181B" strokeWidth="1.8" />
      <circle cx="28" cy="25.5" r="9.5" fill="#FDEBD0" stroke="#18181B" strokeWidth="2" />
      <ellipse cx="22.5" cy="27.5" rx="2.5" ry="1.4" fill="#F7A8B8" />
      <ellipse cx="33.5" cy="27.5" rx="2.5" ry="1.4" fill="#F7A8B8" />
      <ellipse cx="28" cy="20" rx="18" ry="3.6" fill="#1E3A8A" stroke="#18181B" strokeWidth="1.8" />
      <polygon points="18,19 28,7 38,19" fill="#1E3A8A" stroke="#18181B" strokeWidth="1.8" />
      <rect x="20" y="16.5" width="16" height="3" fill="#F59E0B" />
      <circle cx="24.5" cy="25" r="2" fill="#18181B" />
      <circle cx="25.1" cy="24.3" r="0.7" fill="#FFFFFF" />
      <circle cx="31.5" cy="25" r="2" fill="#18181B" />
      <circle cx="32.1" cy="24.3" r="0.7" fill="#FFFFFF" />
      <line x1="45" y1="22" x2="45" y2="42" stroke="#6B3F1D" strokeWidth="2" />
      <circle cx="45" cy="20" r="3.8" fill="#38BDF8" stroke="#18181B" strokeWidth="1.5" />
    </svg>
  );
};

/**
 * Compact visual-first barter modal for rotating valley visitors.
 * Pengelana Musim sells stat-restoring Ramuan and Rubah Lentera sells common river fish for pangsit.
 */
export const VisitorTradeModal: React.FC<VisitorTradeModalProps> = ({
  visitor,
  onClose,
}) => {
  const [tabState, setTabState] = useState<{
    visitorId: string | null;
    tab: "trade" | "potions" | "fish";
  }>({ visitorId: null, tab: "trade" });
  const coins = useGameStore((s) => s.coins);
  const caughtFish = useGameStore((s) => s.caughtFish);
  const buyFish = useGameStore((s) => s.buyFish);
  const potionInventory = useGameStore((s) => s.potionInventory);
  const buyPotion = useGameStore((s) => s.buyPotion);
  const consumePotion = useGameStore((s) => s.consumePotion);
  const addLog = useGameStore((s) => s.addLog);
  useCookingStore((s) => s.cookedInventory);
  const tradedDates = useVisitorStore((s) => s.tradedDates);
  const tradeWithVisitor = useVisitorStore((s) => s.tradeWithVisitor);
  const visitorAffinity = useSocialRitualStore((s) => s.visitorAffinity);

  useEffect(() => {
    if (!visitor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visitor, onClose]);

  if (!visitor) return null;

  const isSeasonTraveler = visitor.id === "season-traveler";
  const isLanternFox = visitor.id === "lantern-fox";
  const activeTab: "trade" | "potions" | "fish" =
    tabState.visitorId !== visitor.id
      ? "trade"
      : isSeasonTraveler && tabState.tab === "potions"
      ? "potions"
      : isLanternFox && tabState.tab === "fish"
      ? "fish"
      : "trade";
  const rubahShopFish = isLanternFox ? getRubahShopFish() : [];
  const dateKey = getVisitorDateKey();
  const alreadyTraded = tradedDates.includes(`${dateKey}:${visitor.id}`);
  const available = countVisitorOfferItems(visitor);
  const offerItemName = available >= 1 ? peekVisitorOfferItemName(visitor) : null;
  const canTrade = !alreadyTraded && available >= 1;
  const affinityCount = visitorAffinity[visitor.id] ?? 0;
  const affinityTier = resolveVisitorAffinityTier(affinityCount);
  const dailyDialogue = getVisitorDailyDialogue(visitor.id, dateKey, alreadyTraded);

  const handleTrade = () => {
    if (!canTrade) return;
    const ok = tradeWithVisitor(visitor, dateKey);
    if (!ok) soundEffects.playError();
  };

  const handleBuyPotion = (potion: StatPotionItem) => {
    const ok = buyPotion(potion.id);
    if (!ok) {
      soundEffects.playError();
      return;
    }
    soundEffects.playCash();
    const logText = `Membeli ${potion.name} dari Pengelana Musim (-${potion.price} koin).`;
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      cg.recordAction("shop", logText, { coins: -potion.price });
    } else {
      addLog("interaction", logText);
    }
  };

  const handleBuyFish = (fish: FishSpecies, qty: number) => {
    const unitPrice = getDirectFishBuyPrice(fish);
    if (unitPrice === null) {
      soundEffects.playError();
      return;
    }
    const ok = buyFish(fish.id, qty);
    if (!ok) {
      soundEffects.playError();
      return;
    }
    soundEffects.playCash();
    const totalCost = unitPrice * qty;
    const logText = `Membeli ${qty}x ${fish.name} dari Rubah Lentera (-${totalCost} koin).`;
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      cg.recordAction("shop", logText, { coins: -totalCost });
    } else {
      addLog("interaction", logText);
    }
  };

  const handleUsePotion = (potion: StatPotionItem) => {
    const ok = consumePotion(potion.id);
    if (!ok) {
      soundEffects.playError();
      return;
    }
    const { energy = 0, hunger = 0, affection = 0, happiness = 0 } = potion.effects;
    usePetStore.setState((s) => ({
      energy: energy > 0 ? Math.min(100, s.energy + energy) : s.energy,
      hunger: hunger > 0 ? Math.min(100, s.hunger + hunger) : s.hunger,
      affection: affection > 0 ? Math.min(100, s.affection + affection) : s.affection,
      happiness: happiness > 0 ? Math.min(100, s.happiness + happiness) : s.happiness,
    }));
    useMilestoneStore.getState().recordActivity("care", 1);
    const logText = `Memberikan ${potion.name} kepada Juro.`;
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      cg.recordAction("interaction", logText, {});
    } else {
      addLog("interaction", logText);
    }
    soundEffects.playLevelUp();
  };

  const content = (
    <div
      className="fixed inset-0 z-[125] flex items-center justify-center p-3 bg-[#1A1008]/60 select-none animate-fade-in"
      onPointerDown={(e) => e.stopPropagation()}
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
        aria-label={visitor.name}
        className={`ui-wood-shell w-full rounded-[12px] overflow-hidden animate-scale-up ${
          activeTab === "potions" || activeTab === "fish" ? "max-w-[380px]" : "max-w-[336px]"
        }`}
      >
        <div className="ui-wood-header px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-1.5">
            <h2 className="font-sans text-xs font-extrabold uppercase tracking-wide text-[#FFFBEB] truncate">
              {visitor.name}
            </h2>
            <span aria-hidden="true" className="text-[#FDE68A]/75 text-[10px] font-bold">
              ·
            </span>
            <span className="shrink-0 font-mono-hud text-[10px] font-bold uppercase text-[#FDE68A] whitespace-nowrap">
              {affinityTier.title}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              onClose();
            }}
            className="rpg-slot w-7 h-7 rounded-[6px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_#241409] inline-flex items-center justify-center text-[#2D1A0E] hover:text-[#E86A17] cursor-pointer"
            aria-label="Tutup"
          >
            <RpgCloseIcon size={13} />
          </button>
        </div>

        <div className="ui-parchment-well m-2 rounded-[9px] p-3 flex flex-col items-center gap-3">
          <div className="w-full flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <VisitorArt id={visitor.id} />
              <HelpHintPopover label={`Catatan ${visitor.name}`} text={dailyDialogue} align="center" />
            </div>

            {(isSeasonTraveler || isLanternFox) && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#3B2314] border-2 border-[#D98B2B] font-mono-hud text-[11px] font-bold text-[#FEF3C7]">
                <RpgCoinIcon size={12} />
                <span>{coins}</span>
              </span>
            )}
          </div>

          {(isSeasonTraveler || isLanternFox) && (
            <div className="w-full grid grid-cols-2 gap-1.5 p-1 rounded-[8px] bg-[#E5D7BF] border-2 border-[#3B2314]">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playTab();
                  setTabState({ visitorId: visitor.id, tab: "trade" });
                }}
                className={`py-1.5 rounded-[6px] font-sans text-[11px] font-extrabold uppercase inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === "trade"
                    ? "bg-[#E86A17] text-white border border-[#3B2314]"
                    : "text-[#3B2314] hover:bg-[#FAF3E3]/70"
                }`}
              >
                {isLanternFox ? <RpgDiamondIcon size={13} /> : <RpgMealBowlIcon size={13} />}
                <span>Tukar</span>
              </button>
              {isSeasonTraveler ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playTab();
                    setTabState({ visitorId: visitor.id, tab: "potions" });
                  }}
                  className={`py-1.5 rounded-[6px] font-sans text-[11px] font-extrabold uppercase inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === "potions"
                      ? "bg-[#E86A17] text-white border border-[#3B2314]"
                      : "text-[#3B2314] hover:bg-[#FAF3E3]/70"
                  }`}
                >
                  <RpgPotionIcon size={13} />
                  <span>Ramuan</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playTab();
                    setTabState({ visitorId: visitor.id, tab: "fish" });
                  }}
                  className={`py-1.5 rounded-[6px] font-sans text-[11px] font-extrabold uppercase inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === "fish"
                      ? "bg-[#E86A17] text-white border border-[#3B2314]"
                      : "text-[#3B2314] hover:bg-[#FAF3E3]/70"
                  }`}
                >
                  <RpgFishIcon size={13} />
                  <span>Ikan</span>
                </button>
              )}
            </div>
          )}

          {activeTab === "trade" && (
            <>
              {/* Retro Inventory Barter Row: Offer Slot -> Reward Slot */}
              <div className="w-full flex items-center justify-center gap-2">
                <div className="flex-1 min-w-0 rounded-[8px] bg-[#FFF9ED] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_2px_0_#241409] px-2.5 py-2 flex items-center gap-2">
                  <div className="shrink-0 flex items-center justify-center">
                    {visitor.requestKind === "epic_or_legendary_fish" ? (
                      <RpgFishIcon size={18} />
                    ) : (
                      <RpgMealBowlIcon size={18} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`font-sans text-[11px] font-bold leading-tight truncate ${
                        available >= 1 ? "text-[#2D1A0E]" : "text-[#6B4F37]"
                      }`}
                    >
                      {offerItemName ??
                        (visitor.requestKind === "epic_or_legendary_fish"
                          ? "Ikan Epik/Legend"
                          : "Hidangan")}
                    </div>
                    {available >= 1 && (
                      <div className="font-mono-hud text-[9px] font-bold uppercase text-[#1E5C38] flex items-center gap-1 mt-0.5">
                        <svg viewBox="0 0 16 16" width="11" height="11" className="shrink-0" aria-hidden="true">
                          <path
                            d="M3 8.5 L6.4 11.8 L13 4.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span>Siap</span>
                      </div>
                    )}
                  </div>
                </div>

                <svg viewBox="0 0 20 20" width="16" height="16" className="text-[#3B2314] shrink-0" aria-hidden="true">
                  <path
                    d="M3.5 10 H15.5 M11 5.5 L16 10 L11 14.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>

                <div className="shrink-0 rounded-[8px] bg-[#FFF9ED] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_2px_0_#241409] px-3 py-2 flex flex-col items-center justify-center gap-0.5">
                  <div className="flex items-center gap-1.5">
                    <RpgDiamondIcon size={14} />
                    <span className="font-mono-hud text-xs font-bold text-[#2D1A0E]">
                      {visitor.rewardDiamonds}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono-hud text-[9px] font-bold text-[#5C3D23]">
                    {affinityTier.bonusCoins > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <RpgCoinIcon size={10} />
                        <span>+{affinityTier.bonusCoins}</span>
                      </span>
                    )}
                    <span>+{affinityTier.bonusValleyPoints}P</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!canTrade}
                onClick={handleTrade}
                className={`rpg-slot w-full py-2.5 rounded-[7px] font-sans text-xs font-bold uppercase ${
                  alreadyTraded
                    ? "ui-plaque-done animate-ui-stamp cursor-default"
                    : canTrade
                    ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_3px_0_#241409] cursor-pointer"
                    : "ui-plaque-muted cursor-not-allowed"
                }`}
              >
                {alreadyTraded ? "Sudah Ditukar" : "Tukar"}
              </button>
            </>
          )}

          {isSeasonTraveler && activeTab === "potions" && (
            <div className="w-full space-y-2">
              {POTION_CATALOG.map((potion) => {
                const owned = potionInventory[potion.id] ?? 0;
                const canBuy = coins >= potion.price;
                return (
                  <div
                    key={potion.id}
                    className="p-2.5 rounded-[8px] bg-[#FFF9ED] border-2 border-[#3B2314] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_#241409] flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-[7px] bg-[#EFE4CE] border-2 border-[#3B2314] flex items-center justify-center shrink-0">
                        <PotionIllustration potion={potion} size={30} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-sans text-xs font-extrabold text-[#2D1A0E] truncate">
                            {potion.name}
                          </span>
                          {owned > 0 && (
                            <span className="font-mono-hud text-[10px] font-bold text-[#15803D] shrink-0">
                              ×{owned}
                            </span>
                          )}
                        </div>
                        <p className="font-mono-hud text-[10px] font-semibold text-[#6B4B32] truncate">
                          {potion.shortEffect}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => handleBuyPotion(potion)}
                        className={`h-8 px-2.5 rounded-[6px] inline-flex items-center gap-1 font-mono-hud text-[11px] font-bold ${
                          canBuy
                            ? "bg-[#E86A17] hover:bg-[#D45B0E] text-white border-2 border-[#3B2314] shadow-[0_2px_0_#241409] cursor-pointer"
                            : "ui-plaque-muted cursor-not-allowed"
                        }`}
                      >
                        <RpgCoinIcon size={12} />
                        <span>{potion.price}</span>
                      </button>

                      {owned > 0 && (
                        <button
                          type="button"
                          onClick={() => handleUsePotion(potion)}
                          className="h-8 px-2.5 rounded-[6px] bg-[#267347] hover:bg-[#1E5C38] text-white border-2 border-[#3B2314] shadow-[0_2px_0_#241409] font-sans text-[10px] font-extrabold uppercase cursor-pointer"
                        >
                          Pakai
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {isLanternFox && activeTab === "fish" && (
            <div className="w-full space-y-2">
              {rubahShopFish.map((fish) => {
                const unitPrice = getDirectFishBuyPrice(fish);
                if (unitPrice === null) return null;
                const owned = caughtFish[fish.id]?.count ?? 0;
                const canBuy1 = coins >= unitPrice;
                const canBuy5 = coins >= unitPrice * 5;
                return (
                  <div
                    key={fish.id}
                    className="p-2.5 rounded-[8px] bg-[#FFF9ED] border-2 border-[#3B2314] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_#241409] flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-[7px] bg-[#EFE4CE] border-2 border-[#3B2314] flex items-center justify-center shrink-0">
                        <FishIllustration fishId={fish.id} size={30} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-sans text-xs font-extrabold text-[#2D1A0E] truncate">
                            {fish.name}
                          </span>
                          {owned > 0 && (
                            <span className="font-mono-hud text-[10px] font-bold text-[#15803D] shrink-0">
                              ×{owned}
                            </span>
                          )}
                        </div>
                        <p className="font-mono-hud text-[10px] font-semibold text-[#6B4B32] truncate">
                          {fish.rarity}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!canBuy1}
                        aria-label={`Beli ${fish.name} ×1`}
                        onClick={() => handleBuyFish(fish, 1)}
                        className={`h-8 px-2.5 rounded-[6px] inline-flex items-center gap-1 font-mono-hud text-[11px] font-bold ${
                          canBuy1
                            ? "bg-[#E86A17] hover:bg-[#D45B0E] text-white border-2 border-[#3B2314] shadow-[0_2px_0_#241409] cursor-pointer"
                            : "ui-plaque-muted cursor-not-allowed"
                        }`}
                      >
                        <RpgCoinIcon size={12} />
                        <span>{unitPrice}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canBuy5}
                        aria-label={`Beli ${fish.name} ×5`}
                        onClick={() => handleBuyFish(fish, 5)}
                        className={`h-8 px-2 rounded-[6px] font-mono-hud text-[11px] font-bold ${
                          canBuy5
                            ? "bg-[#267347] hover:bg-[#1E5C38] text-white border-2 border-[#3B2314] shadow-[0_2px_0_#241409] cursor-pointer"
                            : "ui-plaque-muted cursor-not-allowed"
                        }`}
                      >
                        ×5
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(content, document.body)
    : content;
};
