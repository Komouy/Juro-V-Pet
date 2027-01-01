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
  const trayHint =
    activeTray === "food"
      ? isFull
        ? "Perut penuh"
        : "Seret ke Juro · Ketuk"
      : activeTray === "toy"
      ? "Seret ke Juro · Ketuk"
      : soapBadgePercent < 35
      ? "Seret sabun ke Juro"
      : "Seret shower untuk bilas";

  const gripDots = (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 flex items-center gap-[2.5px] opacity-40"
    >
      <span className="w-[2.5px] h-[2.5px] rounded-full bg-[#3B2314] dark:bg-amber-100" />
      <span className="w-[2.5px] h-[2.5px] rounded-full bg-[#3B2314] dark:bg-amber-100" />
    </span>
  );

  return (
    <div
      className={`absolute ${
        isDockMode
          ? "bottom-[4.5rem] sm:bottom-[4.75rem] juro-dock-offset"
          : "bottom-[max(0.75rem,calc(env(safe-area-inset-bottom)+0.4rem))] sm:bottom-4"
      } left-1/2 -translate-x-1/2 z-30 flex items-center justify-center w-max max-w-[calc(100vw-1.5rem)] transition-opacity duration-150 ${
        hasTouchAnalog
          ? "landscape:left-auto landscape:translate-x-0 landscape:right-[max(1rem,calc(env(safe-area-inset-right)+0.5rem))] landscape:max-w-[calc(100vw-10.5rem-env(safe-area-inset-left)-env(safe-area-inset-right))]"
          : ""
      } ${
        dragVisualMoved ? "opacity-30 pointer-events-none" : "opacity-100 pointer-events-auto"
      }`}
    >
      <div className="animate-tray-enter flex flex-col max-w-full gap-1.5 land-short:gap-1 px-2.5 py-2 land-short:px-2 land-short:py-1.5 rounded-[12px] land-short:rounded-[10px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_rgba(36,20,9,0.4)]">
        {/* Compact Header: Category + Drag/Tap Cue + Inline Close */}
        <div className="flex items-center justify-between gap-2.5 pb-1 land-short:pb-0.5 border-b border-[#3B2314]/15 dark:border-[#4A3628]">
          <span className="font-sans text-[10px] font-extrabold uppercase tracking-wide text-[#2D1A0E] dark:text-amber-100 leading-none shrink-0">
            {trayLabel}
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 font-sans text-[10px] font-semibold text-[#6E4B32] dark:text-neutral-300 leading-none whitespace-nowrap">
              <svg
                viewBox="0 0 12 12"
                width={10}
                height={10}
                fill="none"
                aria-hidden="true"
                className="shrink-0 text-[#E86A17]"
              >
                <path
                  d="M6 10V2.5M6 2.5L3.5 5M6 2.5L8.5 5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{trayHint}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              className="w-5 h-5 rounded-[5px] border border-[#3B2314]/45 hover:border-[#3B2314] text-[#3B2314] dark:text-neutral-200 bg-[#EFE4CE] hover:bg-[#E5D6B8] dark:bg-[#141210] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              aria-label="Tutup baki item"
              title="Tutup"
            >
              <RpgCloseIcon size={10} />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center max-w-full">
        {/* Floating Tactile Food Tokens */}
        {activeTray === "food" && (() => {
          const availableFoods = SHOP_FOODS.filter((f) => (foodInventory[f.id] ?? 0) > 0);
          return availableFoods.length === 0 ? (
            <Link
              to="/shop?tab=food"
              aria-label="Beli makanan di Warung"
              title="Warung"
              className="console-btn-bevel w-11 h-11 sm:w-12 sm:h-12 land-short:w-10 land-short:h-10 rounded-[9px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.45)] inline-flex items-center justify-center"
            >
              <RpgShopIcon size={20} />
            </Link>
          ) : (
            <div className="flex items-center gap-2 land-short:gap-1.5 overflow-x-auto min-w-0 max-w-[74vw] py-0.5 px-0.5">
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
                    title={isFull ? "Perut Juro sudah penuh" : `${food.name} · Seret ke Juro atau ketuk`}
                    className={`console-btn-bevel relative shrink-0 w-11 h-11 sm:w-12 sm:h-12 land-short:w-10 land-short:h-10 rounded-[9px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/65 dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center touch-none ${
                      isFull
                        ? "opacity-55 cursor-pointer"
                        : "hover:border-[#E86A17] hover:bg-[#FFF3DE] cursor-grab active:cursor-grabbing"
                    }`}
                  >
                    {gripDots}
                    <ItemIllustration id={food.id} size={28} />
                    <span className="font-mono-hud absolute bottom-0.5 right-0.5 min-w-[16px] h-[14px] px-1 rounded-[4px] border border-[#3B2314]/40 bg-[#FAF3E3] text-[#2D1A0E] text-[9px] font-bold leading-none inline-flex items-center justify-center">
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
            <div className="flex items-center gap-2 land-short:gap-1.5 overflow-x-auto min-w-0 max-w-[74vw] py-0.5 px-0.5">
              {myToys.map((toy) => (
                <button
                  key={toy.id}
                  type="button"
                  onPointerDown={(e) => onStartItemDrag({ kind: "toy", toy }, e)}
                  onClick={(e) => {
                    if (e.detail === 0) onDirectUse?.({ kind: "toy", toy });
                  }}
                  aria-label={`Mainkan ${toy.name}`}
                  title={`${toy.name} · Seret ke Juro atau ketuk`}
                  className="console-btn-bevel relative shrink-0 w-11 h-11 sm:w-12 sm:h-12 land-short:w-10 land-short:h-10 rounded-[9px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/65 dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1.5px_0_rgba(36,20,9,0.4)] hover:border-[#E86A17] hover:bg-[#FFF3DE] cursor-grab active:cursor-grabbing inline-flex items-center justify-center touch-none"
                >
                  {gripDots}
                  <ItemIllustration id={toy.id} size={30} />
                </button>
              ))}
              {myToys.length < SHOP_TOYS.length && (
                <Link
                  to="/shop?tab=toy"
                  aria-label="Koleksi mainan di Warung"
                  title="Warung"
                  className="console-btn-bevel shrink-0 w-11 h-11 sm:w-12 sm:h-12 land-short:w-10 land-short:h-10 rounded-[9px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.45)] inline-flex items-center justify-center"
                >
                  <RpgShopIcon size={19} />
                </Link>
              )}
            </div>
          );
        })()}

        {/* Floating Tactile Bath Tokens */}
        {activeTray === "bath" && (
          <div className="flex items-center justify-center gap-2.5 land-short:gap-2 py-0.5">
            <button
              type="button"
              onPointerDown={(e) => onStartItemDrag({ kind: "soap" }, e)}
              onClick={(e) => {
                if (e.detail === 0) onDirectUse?.({ kind: "soap" });
              }}
              aria-label="Sabun Busa"
              title="Sabun Busa · Seret ke Juro untuk menggosok"
              className={`console-btn-bevel relative w-11 h-11 sm:w-12 sm:h-12 land-short:w-10 land-short:h-10 rounded-[9px] border shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1.5px_0_rgba(36,20,9,0.4)] cursor-grab active:cursor-grabbing inline-flex items-center justify-center touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                soapBadgePercent < 35
                  ? "border-sky-700 bg-sky-50 dark:bg-sky-900/40"
                  : "border-[#3B2314]/65 dark:border-[#4A3628] bg-[#EFE4CE] dark:bg-[#141210] hover:border-sky-600 hover:bg-sky-50"
              }`}
            >
              {gripDots}
              <ItemIllustration id="soap-bar" size={30} />
            </button>

            <button
              type="button"
              onPointerDown={(e) => onStartItemDrag({ kind: "bucket" }, e)}
              onClick={(e) => {
                if (e.detail === 0) onDirectUse?.({ kind: "bucket" });
              }}
              aria-label="Shower"
              title="Shower · Seret ke Juro untuk membilas"
              className={`console-btn-bevel relative w-11 h-11 sm:w-12 sm:h-12 land-short:w-10 land-short:h-10 rounded-[9px] border shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1.5px_0_rgba(36,20,9,0.4)] cursor-grab active:cursor-grabbing inline-flex items-center justify-center touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                soapBadgePercent >= 35
                  ? "border-sky-700 bg-sky-100 dark:bg-sky-900/50"
                  : "border-[#3B2314]/65 dark:border-[#4A3628] bg-[#EFE4CE] dark:bg-[#141210] hover:border-sky-600 hover:bg-sky-50"
              }`}
            >
              {gripDots}
              <ItemIllustration id="shower-head" size={30} />
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
