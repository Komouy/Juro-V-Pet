import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { SHOP_PANTRY_ITEMS } from "../../data/economyCatalog";
import { getEffectiveConsumablePrice } from "../../domain/economy/warungUpgrades";
import { useGameStore } from "../../stores/gameStore";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { ItemIllustration } from "../items/ItemIllustration";
import { RpgCloseIcon, RpgCoinIcon, RpgShopIcon } from "../ui/JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface PangsitPantryRestockModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Compact inline Warung base-ingredient restock modal rendered directly over Toko Pangsit
 * so players can buy pantry items without leaving Toko Pangsit or redirecting to World Juro.
 */
export const PangsitPantryRestockModal: React.FC<PangsitPantryRestockModalProps> = ({
  isOpen,
  onClose,
}) => {
  const coins = useGameStore((s) => s.coins);
  const warungLevel = useGameStore((s) => s.warungLevel);
  const pantryInventory = useGameStore((s) => s.pantryInventory);
  const buyPantryItem = useGameStore((s) => s.buyPantryItem);
  const addLog = useGameStore((s) => s.addLog);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleBuy = (pantryId: string, name: string, unitPrice: number) => {
    const ok = buyPantryItem(pantryId, 1);
    if (!ok) {
      soundEffects.playWarning();
      return;
    }
    soundEffects.playCash();
    addLog("interaction", `Membeli ${name} untuk dapur pangsit seharga ${unitPrice} koin.`);
    useCaregiverStore.getState().recordAction("shop", `Membeli ${name}`, { coins: -unitPrice });
  };

  const modalContent = (
    <div
      data-testid="pangsit-pantry-restock-modal"
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 bg-[#1A1008]/60 select-none"
      onClick={() => {
        soundEffects.playDismiss();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Warung Bahan Dasar"
        className="ui-wood-shell juro-modal-shell w-full max-w-md land-short:max-w-xl max-h-[calc(100dvh-1.25rem)] flex flex-col rounded-[12px] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ui-wood-header juro-page-header px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <RpgShopIcon size={16} />
            <h2 className="font-sans text-xs font-extrabold uppercase tracking-wide text-[#FFFBEB] truncate">
              Warung Bahan Dasar
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="h-7 inline-flex items-center gap-1 px-2 rounded-[6px] bg-[#2D1A0E] border border-[#D98B2B] font-mono-hud text-[11px] font-bold text-[#FEF3C7]">
              <RpgCoinIcon size={12} />
              <span>{coins}</span>
            </span>

            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              aria-label="Tutup Warung Bahan Dasar"
              className="w-7 h-7 rounded-[6px] bg-[#FAF3E3] hover:bg-[#FFF7ED] border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center text-[#2D1A0E] cursor-pointer"
            >
              <RpgCloseIcon size={12} />
            </button>
          </div>
        </div>

        <div className="ui-parchment-well m-2 p-3 land-short:p-2 rounded-[9px] flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
          <div className="grid grid-cols-2 land-short:grid-cols-4 gap-2.5 land-short:gap-2">
            {SHOP_PANTRY_ITEMS.map((item) => {
              const stock = pantryInventory?.[item.id] ?? 0;
              const effectivePrice = getEffectiveConsumablePrice(item.price, warungLevel);
              const canBuy = coins >= effectivePrice;

              return (
                <div
                  key={item.id}
                  className="relative flex flex-col items-center justify-between gap-2 p-2.5 land-short:p-2 rounded-[9px] bg-[#FFF9ED] border border-[#3B2314]/65 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.35)]"
                >
                  <span
                    title={`Stok tersedia: ${stock}`}
                    className={`absolute top-1.5 right-2 font-mono-hud text-[11px] font-extrabold tabular-nums ${
                      stock > 0 ? "text-[#5C3D23]" : "text-[#9A7B60]"
                    }`}
                  >
                    {stock}
                  </span>

                  <div className="mt-1 flex flex-col items-center gap-1 min-w-0 w-full">
                    <ItemIllustration id={item.illustrationId} size={34} />
                    <span className="font-sans text-[11px] font-bold text-[#2D1A0E] text-center leading-tight truncate w-full">
                      {item.name}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => handleBuy(item.id, item.name, effectivePrice)}
                    aria-label={`Beli ${item.name} seharga ${effectivePrice} koin`}
                    className={`w-full h-7 rounded-[7px] border font-mono-hud text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                      canBuy
                        ? "bg-[#E86A17] hover:bg-[#D45B0E] text-white border-[#3B2314]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.4)] cursor-pointer active:translate-y-[1px]"
                        : "bg-[#E5D8C0] text-[#7A624B] border-[#3B2314]/35 cursor-not-allowed"
                    }`}
                  >
                    {canBuy ? (
                      <>
                        <RpgCoinIcon size={12} />
                        <span>{effectivePrice}</span>
                      </>
                    ) : (
                      <span>-</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return modalContent;
  return createPortal(modalContent, document.body);
};
