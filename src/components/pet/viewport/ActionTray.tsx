import React from "react";
import { Link } from "react-router-dom";
import { RpgCloseIcon, RpgShopIcon } from "../../ui/JuroRpgIcons";
import { ItemIllustration } from "../../items/ItemIllustration";
import { SHOP_FOODS, SHOP_TOYS } from "../../../data/economyCatalog";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { isPetFull, usePetStore } from "../../../stores/petStore";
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
  const isFull = isPetFull(hunger);
  if (activeTray === "none") return null;

  return (
    <div
      className={`absolute ${isDockMode ? "bottom-17 sm:bottom-19" : "bottom-4 sm:bottom-6"
        } left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 w-max max-w-[calc(100%-1.5rem)] transition-opacity duration-150 ${dragVisualMoved ? "opacity-30 pointer-events-none" : "opacity-100"
        }`}
    >
      {/* Food Pantry Strip */}
      {activeTray === "food" && (() => {
        const availableFoods = SHOP_FOODS.filter((f) => (foodInventory[f.id] ?? 0) > 0);
        return (
          <div className="animate-tray-enter w-full rounded-[10px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_4px_0_#241409] p-2.5">
            <div className="flex items-center justify-between gap-3 pb-2 mb-2 border-b-2 border-[#3B2314]/20">
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs font-extrabold uppercase text-[#2D1A0E]">
                  Stok Makanan
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    soundEffects.playDismiss();
                    onClose();
                  }}
                  className="p-1 rounded-[6px] border-2 border-[#3B2314]/40 hover:border-[#3B2314] text-[#3B2314] bg-[#EFE4CE] hover:bg-[#E5D6B8] cursor-pointer"
                  aria-label="Tutup menu makanan"
                >
                  <RpgCloseIcon size={14} />
                </button>
              </div>
            </div>

            {availableFoods.length === 0 ? (
              <div className="py-3 px-2 text-center space-y-2.5">
                <p className="text-xs font-semibold text-[#6B4F37]">
                  Stok makanan habis.
                </p>
              </div>
            ) : (
              <div className="flex items-stretch gap-2 overflow-x-auto max-w-[92vw] pb-1">
                {availableFoods.map((food) => {
                  const stock = foodInventory[food.id] ?? 0;
                  return (
                    <button
                      key={food.id}
                      type="button"
                      onPointerDown={(e) => onStartItemDrag({ kind: "food", food }, e)}
                      onClick={() => onDirectUse?.({ kind: "food", food })}
                      className={`console-btn-bevel relative group shrink-0 w-24 p-2 rounded-[8px] bg-[#EFE4CE] border-2 border-[#3B2314] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] flex flex-col items-center text-center gap-1 touch-none ${
                        isFull
                          ? "opacity-60 cursor-pointer"
                          : "hover:border-[#E86A17] hover:bg-[#FFF3DE] cursor-grab active:cursor-grabbing"
                      }`}
                      title={isFull ? "Perut Juro sudah penuh" : `Berikan ${food.name}`}
                    >
                      <span className="font-mono-hud absolute top-1 right-1.5 text-[10px] font-bold text-charcoal/75 dark:text-neutral-300 leading-none">
                        ×{stock}
                      </span>
                      <ItemIllustration id={food.id} size={34} />
                      <span className="text-xs text-charcoal dark:text-white font-semibold leading-tight line-clamp-2">
                        {food.name}
                      </span>
                      <div className="font-mono-hud flex items-center gap-1 text-[10px] font-bold">
                        <span className="text-juro-orange">+{food.hungerRestore}</span>
                        <span className="text-neutral-400">·</span>
                        <span className="text-emerald-600 dark:text-emerald-400">
                          +{food.xpReward}XP
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* Toy Shelf Strip */}
      {activeTray === "toy" && (() => {
        const myToys = SHOP_TOYS.filter((t) => ownedToys.includes(t.id));
        return (
          <div className="animate-tray-enter w-full rounded-[10px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_4px_0_#241409] p-2.5">
            <div className="flex items-center justify-between gap-3 pb-2 mb-2 border-b-2 border-[#3B2314]/20">
              <span className="font-sans text-xs font-extrabold uppercase text-[#2D1A0E]">
                Koleksi Mainan
              </span>
              <div className="flex items-center gap-1.5">
                {myToys.length < SHOP_TOYS.length && (
                  <Link
                    to="/shop?tab=toy"
                    className="console-btn-bevel inline-flex items-center gap-1 font-sans text-[11px] font-bold uppercase px-2.5 py-1 rounded-[6px] bg-[#E86A17] text-white border-2 border-[#3B2314] shadow-[0_2px_0_#241409] hover:bg-[#D85E10]"
                  >
                    <RpgShopIcon size={13} />
                    <span>Warung</span>
                  </Link>
                )}
                <button
                  onClick={() => {
                    soundEffects.playDismiss();
                    onClose();
                  }}
                  className="p-1 rounded-[6px] border-2 border-[#3B2314]/40 hover:border-[#3B2314] text-[#3B2314] bg-[#EFE4CE] hover:bg-[#E5D6B8] cursor-pointer"
                  aria-label="Tutup menu mainan"
                >
                  <RpgCloseIcon size={14} />
                </button>
              </div>
            </div>
            <div className="flex items-stretch gap-2 overflow-x-auto max-w-[92vw] pb-1">
              {myToys.map((toy) => (
                <button
                  key={toy.id}
                  type="button"
                  onPointerDown={(e) => onStartItemDrag({ kind: "toy", toy }, e)}
                  onClick={() => onDirectUse?.({ kind: "toy", toy })}
                  className="console-btn-bevel group shrink-0 w-24 p-2 rounded-[8px] bg-[#EFE4CE] border-2 border-[#3B2314] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] hover:border-[#E86A17] hover:bg-[#FFF3DE] cursor-grab active:cursor-grabbing flex flex-col items-center text-center gap-1 touch-none"
                >
                  <ItemIllustration id={toy.id} size={36} />
                  <span className="text-xs text-charcoal dark:text-white font-semibold leading-tight line-clamp-2">
                    {toy.name}
                  </span>
                  <div className="font-mono-hud flex items-center gap-1 text-[10px] font-bold">
                    <span className="text-rose-600">+{toy.happinessGain}</span>
                    <span className="text-neutral-400">·</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      +{toy.xpReward}XP
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Interactive Bath Kit Strip */}
      {activeTray === "bath" && (
        <div className="animate-tray-enter w-full rounded-[10px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_4px_0_#241409] p-2.5">
          <div className="flex items-center justify-between gap-4 pb-2 mb-2 border-b-2 border-[#3B2314]/20">
            <span className="font-sans text-xs font-extrabold uppercase text-[#2D1A0E]">
              Peralatan Mandi
            </span>
            <button
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              className="p-1 rounded-[6px] border-2 border-[#3B2314]/40 hover:border-[#3B2314] text-[#3B2314] bg-[#EFE4CE] hover:bg-[#E5D6B8] cursor-pointer"
              aria-label="Tutup alat mandi"
            >
              <RpgCloseIcon size={14} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {/* Sabun Busa */}
            <button
              type="button"
              onPointerDown={(e) => onStartItemDrag({ kind: "soap" }, e)}
              onClick={() => onDirectUse?.({ kind: "soap" })}
              className="console-btn-bevel group min-w-0 p-2.5 rounded-[8px] bg-[#EFE4CE] border-2 border-[#3B2314] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] hover:border-sky-600 hover:bg-sky-50 cursor-grab active:cursor-grabbing flex flex-col items-center text-center gap-1.5 touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <ItemIllustration id="soap-bar" size={38} />
              <div className="flex flex-col items-center">
                <span className="text-xs text-[#2D1A0E] font-bold">
                  Sabun Busa
                </span>
                <span className="text-[11px] font-medium text-[#6B4F37]">
                  Gosokkan sabun
                </span>
              </div>
            </button>

            {/* Shower */}
            <button
              type="button"
              onPointerDown={(e) => onStartItemDrag({ kind: "bucket" }, e)}
              onClick={() => onDirectUse?.({ kind: "bucket" })}
              className={`console-btn-bevel group min-w-0 p-2.5 rounded-[8px] border-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] cursor-grab active:cursor-grabbing flex flex-col items-center text-center gap-1.5 touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${soapBadgePercent >= 40
                  ? "border-sky-700 bg-sky-100"
                  : "border-[#3B2314] bg-[#EFE4CE] hover:border-sky-600 hover:bg-sky-50"
                }`}
            >
              <ItemIllustration id="shower-head" size={38} />
              <div className="flex flex-col items-center">
                <span className="text-xs text-[#2D1A0E] font-bold">
                  Shower
                </span>
                <span className="text-[11px] font-medium text-[#6B4F37]">
                  Bilas bersih
                </span>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
