import React, { useState } from "react";
import { Link } from "react-router-dom";
import { RpgCloseIcon, RpgShopIcon } from "../../ui/JuroRpgIcons";
import { ItemIllustration } from "../../items/ItemIllustration";
import { SHOP_FOODS, SHOP_TOYS } from "../../../data/economyCatalog";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { isPetFull, usePetStore } from "../../../stores/petStore";
import { isTouchMobileDevice } from "../../../utils/deviceInput";
import type { FoodItem, ToyItem } from "../../../types/pet";

export type DragPayload =
  | { kind: "soap" }
  | { kind: "bucket" }
  | { kind: "food"; food: FoodItem }
  | { kind: "toy"; toy: ToyItem };

export interface ActionTrayProps {
  activeTray: "none" | "food" | "toy" | "bath";
  onClose: () => void;
  foodInventory: Record<string, number>;
  ownedToys: string[];
  soapBadgePercent: number;
  dragVisualMoved?: boolean;
  isDockMode?: boolean;
  onStartItemDrag: (payload: DragPayload, e: React.PointerEvent) => void;
  onDirectUse?: (payload: DragPayload) => void;
}

export const ActionTray: React.FC<ActionTrayProps> = ({
  activeTray,
  onClose,
  foodInventory,
  ownedToys,
  soapBadgePercent,
  dragVisualMoved = false,
  isDockMode = false,
  onStartItemDrag,
  onDirectUse,
}) => {
  const hunger = usePetStore((s) => s.hunger);
  const [hasTouchAnalog] = useState(isTouchMobileDevice);
  const isFull = isPetFull(hunger);
  if (activeTray === "none") return null;

  const trayLabel =
    activeTray === "food" ? "Makan" : activeTray === "toy" ? "Main" : "Mandi";

  return (
    <div
      className={`absolute ${
        isDockMode ? "bottom-18 sm:bottom-20 juro-dock-offset" : "bottom-3 sm:bottom-5"
      } left-1/2 -translate-x-1/2 z-30 flex items-center justify-center w-max max-w-[calc(100%-1.5rem)] transition-opacity duration-150 ${
        hasTouchAnalog
          ? "landscape:left-auto landscape:translate-x-0 landscape:right-[max(1rem,calc(env(safe-area-inset-right)+0.5rem))] landscape:max-w-[calc(100vw-10.5rem-env(safe-area-inset-left)-env(safe-area-inset-right))]"
          : ""
      } ${
        dragVisualMoved ? "opacity-30 pointer-events-none" : "opacity-100 pointer-events-auto"
      }`}
    >
      <div className="animate-tray-enter inline-flex items-center max-w-full gap-2.5 land-short:gap-1.5 px-3 py-2 land-short:px-2 land-short:py-1.5 rounded-[12px] land-short:rounded-[10px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_rgba(36,20,9,0.4)]">
        <div className="hidden sm:flex land-short:hidden flex-col items-start pr-2 border-r border-[#3B2314]/15 shrink-0">
          <span className="font-sans text-[11px] font-extrabold text-[#2D1A0E] dark:text-amber-100 leading-tight">
            {trayLabel}
          </span>
          <span className="font-sans text-[9px] font-semibold text-[#6E4B32] dark:text-neutral-400 leading-tight">
            {activeTray === "food" && isFull ? "Perut penuh" : "Ketuk atau tarik"}
          </span>
        </div>
        {/* Floating Tactile Food Tokens */}
        {activeTray === "food" && (() => {
          const availableFoods = SHOP_FOODS.filter((f) => (foodInventory[f.id] ?? 0) > 0);
          return availableFoods.length === 0 ? (
            <Link
              to="/shop?tab=food"
              aria-label="Beli makanan di Warung"
              title="Warung"
              className="console-btn-bevel w-12 h-12 sm:w-13 sm:h-13 land-short:w-10 land-short:h-10 rounded-[9px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.45)] inline-flex items-center justify-center"
            >
              <RpgShopIcon size={22} />
            </Link>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto min-w-0 max-w-[76vw] py-0.5">
              {availableFoods.map((food) => {
                const stock = foodInventory[food.id] ?? 0;
                return (
                  <button
                    key={food.id}
                    type="button"
                    onPointerDown={(e) => onStartItemDrag({ kind: "food", food }, e)}
                    onClick={(e) => {
                      if (e.detail === 0) onDirectUse?.({ kind: "food", food });
                    }}
                    aria-label={`Berikan ${food.name}`}
                    title={isFull ? "Perut Juro sudah penuh" : food.name}
                    className={`console-btn-bevel relative shrink-0 w-12 h-12 sm:w-13 sm:h-13 land-short:w-10 land-short:h-10 rounded-[9px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/65 dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center touch-none ${
                      isFull
                        ? "opacity-55 cursor-pointer"
                        : "hover:border-[#E86A17] hover:bg-[#FFF3DE] cursor-grab active:cursor-grabbing"
                    }`}
                  >
                    <ItemIllustration id={food.id} size={32} />
                    <span className="font-mono-hud absolute bottom-0.5 right-0.5 min-w-[18px] h-[16px] px-1 rounded-[4px] border border-[#3B2314]/40 bg-[#EFE4CE] text-[#2D1A0E] text-[9px] font-bold leading-none inline-flex items-center justify-center">
                      {stock}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })()}

        {/* Floating Tactile Toy Tokens */}
        {activeTray === "toy" && (() => {
          const myToys = SHOP_TOYS.filter((t) => ownedToys.includes(t.id));
          return (
            <div className="flex items-center gap-2 overflow-x-auto min-w-0 max-w-[76vw] py-0.5">
              {myToys.map((toy) => (
                <button
                  key={toy.id}
                  type="button"
                  onPointerDown={(e) => onStartItemDrag({ kind: "toy", toy }, e)}
                  onClick={(e) => {
                    if (e.detail === 0) onDirectUse?.({ kind: "toy", toy });
                  }}
                  aria-label={`Mainkan ${toy.name}`}
                  title={toy.name}
                  className="console-btn-bevel relative shrink-0 w-12 h-12 sm:w-13 sm:h-13 land-short:w-10 land-short:h-10 rounded-[9px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/65 dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1.5px_0_rgba(36,20,9,0.4)] hover:border-[#E86A17] hover:bg-[#FFF3DE] cursor-grab active:cursor-grabbing inline-flex items-center justify-center touch-none"
                >
                  <ItemIllustration id={toy.id} size={34} />
                </button>
              ))}
              {myToys.length < SHOP_TOYS.length && (
                <Link
                  to="/shop?tab=toy"
                  aria-label="Koleksi mainan di Warung"
                  title="Warung"
                  className="console-btn-bevel shrink-0 w-12 h-12 sm:w-13 sm:h-13 land-short:w-10 land-short:h-10 rounded-[9px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.45)] inline-flex items-center justify-center"
                >
                  <RpgShopIcon size={20} />
                </Link>
              )}
            </div>
          );
        })()}

        {/* Floating Tactile Bath Tokens */}
        {activeTray === "bath" && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => onStartItemDrag({ kind: "soap" }, e)}
              onClick={(e) => {
                if (e.detail === 0) onDirectUse?.({ kind: "soap" });
              }}
              aria-label="Sabun Busa"
              title="Sabun Busa"
              className="console-btn-bevel w-12 h-12 sm:w-13 sm:h-13 land-short:w-10 land-short:h-10 rounded-[9px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/65 dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1.5px_0_rgba(36,20,9,0.4)] hover:border-sky-600 hover:bg-sky-50 cursor-grab active:cursor-grabbing inline-flex items-center justify-center touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <ItemIllustration id="soap-bar" size={34} />
            </button>

            <button
              type="button"
              onPointerDown={(e) => onStartItemDrag({ kind: "bucket" }, e)}
              onClick={(e) => {
                if (e.detail === 0) onDirectUse?.({ kind: "bucket" });
              }}
              aria-label="Shower"
              title="Shower"
              className={`console-btn-bevel w-12 h-12 sm:w-13 sm:h-13 land-short:w-10 land-short:h-10 rounded-[9px] border shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1.5px_0_rgba(36,20,9,0.4)] cursor-grab active:cursor-grabbing inline-flex items-center justify-center touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                soapBadgePercent >= 40
                  ? "border-sky-700 bg-sky-100 dark:bg-sky-900/50"
                  : "border-[#3B2314]/65 dark:border-[#4A3628] bg-[#EFE4CE] dark:bg-[#141210] hover:border-sky-600 hover:bg-sky-50"
              }`}
            >
              <ItemIllustration id="shower-head" size={34} />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            soundEffects.playDismiss();
            onClose();
          }}
          className="w-8 h-8 rounded-[8px] border border-[#3B2314]/45 hover:border-[#3B2314] text-[#3B2314] bg-[#EFE4CE] hover:bg-[#E5D6B8] inline-flex items-center justify-center cursor-pointer shrink-0"
          aria-label="Tutup baki item"
          title="Tutup"
        >
          <RpgCloseIcon size={13} />
        </button>
      </div>
    </div>
  );
};
