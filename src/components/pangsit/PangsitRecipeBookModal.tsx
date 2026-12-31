import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import {
  getPangsitRecipes,
  type RecipeId,
} from "../../data/recipeCatalog";
import { SHOP_PANTRY_ITEMS } from "../../data/economyCatalog";
import type { PangsitShopLevel } from "../../data/pangsitUpgradeCatalog";
import { countAvailableCrop, countAvailableFish } from "../../stores/cookingStore";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { DishIllustration } from "../cooking/DishIllustration";
import { ItemIllustration } from "../items/ItemIllustration";
import { GameItemSvg } from "../items/GameItemSvg";
import { PangsitMethodBadgeIcon } from "./PangsitIllustration";
import { HelpHintPopover } from "../ui/HelpHintPopover";
import { RpgCloseIcon, RpgCoinIcon } from "../ui/JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface PangsitRecipeBookModalProps {
  isOpen: boolean;
  pangsitLevel: PangsitShopLevel;
  unlockedSecretRecipeIds: readonly RecipeId[];
  activeOrderedRecipeIds?: readonly RecipeId[];
  onClose: () => void;
}

const BOOK_SHORT_PANTRY_LABELS: Record<string, string> = {
  chicken: "Ayam",
  egg: "Telur",
  tapioca: "Tepung Tapioka",
  seasoning: "Bumbu",
};

const BOOK_SHORT_ING_LABELS: Record<string, string> = {
  "Daging Ayam": "Ayam",
  "Bumbu Kecap": "Bumbu",
  "Telur Segar": "Telur",
  "Ikan Apa Saja": "Ikan",
  "Jahe Hangat": "Jahe",
  "Sawi Putih": "Sawi",
};

function getBookPantryLabel(id: string, fallback: string): string {
  return BOOK_SHORT_PANTRY_LABELS[id] ?? BOOK_SHORT_ING_LABELS[fallback] ?? fallback;
}

function getBookIngredientLabel(kind: string, label: string): string {
  if (kind === "any_fish") return "Ikan";
  return BOOK_SHORT_ING_LABELS[label] ?? label;
}

const BOOK_EXTRA_STOCK_ITEMS: ReadonlyArray<
  | { kind: "crop"; id: string; label: string }
  | { kind: "fish"; id: string; label: string }
> = [
  { kind: "crop", id: "garlic", label: "Bawang Putih" },
  { kind: "crop", id: "scallion", label: "Daun Bawang" },
  { kind: "crop", id: "carrot", label: "Wortel" },
  { kind: "crop", id: "cabbage", label: "Sawi" },
  { kind: "crop", id: "ginger", label: "Jahe" },
  { kind: "crop", id: "chili", label: "Cabai Merah" },
  { kind: "fish", id: "river-carp", label: "Ikan" },
];

const SWIPE_THRESHOLD_PX = 44;

/**
 * Tactile 2-page retro parchment recipe book for Toko Pangsit:
 * - Page 0: Daftar Resep Pangsit
 * - Page 1 (swipe/drag left on paper or tap page edge): Stok Bahan lengkap tanpa teks x1/x2/x3
 */
export const PangsitRecipeBookModal: React.FC<PangsitRecipeBookModalProps> = ({
  isOpen,
  pangsitLevel,
  unlockedSecretRecipeIds,
  activeOrderedRecipeIds = [],
  onClose,
}) => {
  const pantryInventory = useGameStore((s) => s.pantryInventory);
  useFarmStore((s) => s.cropInventory);
  useGameStore((s) => s.caughtFish);

  const [pageIndex, setPageIndex] = useState<0 | 1>(0);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDraggingPage, setIsDraggingPage] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; locked: "h" | "v" | null } | null>(null);

  const handleClose = () => {
    setPageIndex(0);
    setDragOffsetPx(0);
    setIsDraggingPage(false);
    soundEffects.playDismiss();
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setPageIndex(0);
        setDragOffsetPx(0);
        setIsDraggingPage(false);
        soundEffects.playDismiss();
        onClose();
      } else if (e.key === "ArrowRight") {
        setPageIndex((prev) => {
          if (prev !== 1) soundEffects.playTab();
          return 1;
        });
      } else if (e.key === "ArrowLeft") {
        setPageIndex((prev) => {
          if (prev !== 0) soundEffects.playTab();
          return 0;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const recipes = getPangsitRecipes();
  const orderedSet = new Set<RecipeId>(activeOrderedRecipeIds);
  const secretUnlockedSet = new Set<RecipeId>(unlockedSecretRecipeIds);

  const goToPage = (next: 0 | 1) => {
    if (next !== pageIndex) {
      soundEffects.playTab();
      setPageIndex(next);
    }
    setDragOffsetPx(0);
    setIsDraggingPage(false);
  };

  const handlePaperPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY, locked: null };
  };

  const handlePaperPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (!start.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.locked = Math.abs(dx) > Math.abs(dy) * 1.15 ? "h" : "v";
      if (start.locked === "h") {
        setIsDraggingPage(true);
      }
    }

    if (start.locked !== "h") return;

    // Apply soft rubber-band resistance at outer edges
    let clamped = dx;
    if ((pageIndex === 0 && dx > 0) || (pageIndex === 1 && dx < 0)) {
      clamped = dx * 0.24;
    } else {
      clamped = Math.max(-220, Math.min(220, dx));
    }
    setDragOffsetPx(clamped);
  };

  const handlePaperPointerEnd = () => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start || start.locked !== "h") {
      setDragOffsetPx(0);
      setIsDraggingPage(false);
      return;
    }

    if (pageIndex === 0 && dragOffsetPx <= -SWIPE_THRESHOLD_PX) {
      goToPage(1);
    } else if (pageIndex === 1 && dragOffsetPx >= SWIPE_THRESHOLD_PX) {
      goToPage(0);
    } else {
      setDragOffsetPx(0);
      setIsDraggingPage(false);
    }
  };

  const content = (
    <div
      data-testid="pangsit-recipe-book-modal"
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 bg-[#1A1008]/60 select-none"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Buku Resep"
        className="ui-wood-shell w-full max-w-lg max-h-[calc(100dvh-1.25rem)] flex flex-col rounded-[12px] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Wood Header */}
        <div className="ui-wood-header px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#FEF3C7] shrink-0" />
            <h2 className="font-sans text-xs font-extrabold uppercase tracking-wide text-[#FFFBEB] truncate">
              {pageIndex === 0 ? "Buku Resep" : "Stok Bahan"}
            </h2>
            <HelpHintPopover
              label="Info Buku Resep"
              text="Geser kertas buku ke kiri untuk melihat seluruh stok bahan dapur, kebun, dan ikan."
            />
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup Buku Resep"
            className="w-7 h-7 rounded-[6px] bg-[#FAF3E3] hover:bg-[#FFF7ED] border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center text-[#2D1A0E] cursor-pointer shrink-0"
          >
            <RpgCloseIcon size={12} />
          </button>
        </div>

        {/* Swipeable 2-Page Parchment Paper Viewport */}
        <div
          onPointerDown={handlePaperPointerDown}
          onPointerMove={handlePaperPointerMove}
          onPointerUp={handlePaperPointerEnd}
          onPointerCancel={handlePaperPointerEnd}
          className="ui-parchment-well m-2 rounded-[9px] flex-1 min-h-0 flex flex-col overflow-hidden cursor-grab active:cursor-grabbing"
          style={{ touchAction: "pan-y" }}
        >
          <div className="flex-1 min-h-0 overflow-hidden relative">
            <div
              className={`flex w-[200%] h-full ${
                isDraggingPage ? "" : "transition-transform duration-200 ease-out"
              }`}
              style={{
                transform: `translate3d(calc(${pageIndex === 0 ? "0%" : "-50%"} + ${dragOffsetPx}px), 0, 0)`,
              }}
            >
              {/* PAGE 1: DAFTAR RESEP */}
              <div className="w-1/2 h-full overflow-y-auto overflow-x-hidden divide-y divide-[#3B2314]/15">
                {/* Ringkasan Bahan Dasar & Panduan Racik Singkat */}
                <div className="px-3 py-2.5 bg-[#FFF9ED] space-y-1.5">
                  <span className="block font-sans text-[10px] font-extrabold uppercase tracking-wide text-[#6B4B32]">
                    Bahan Dasar Semua Pangsit
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SHOP_PANTRY_ITEMS.map((item) => {
                      const stock = pantryInventory?.[item.id] ?? 0;
                      const outOfStock = stock <= 0;
                      return (
                        <span
                          key={`base-summary-${item.id}`}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border text-[10px] font-sans font-bold ${
                            outOfStock
                              ? "bg-[#FEE2E2] border-[#B91C1C]/45 text-[#B91C1C]"
                              : "bg-[#FAF3E3] border-[#3B2314]/40 text-[#2D1A0E]"
                          }`}
                        >
                          <ItemIllustration id={item.illustrationId} size={13} />
                          <span>{getBookPantryLabel(item.id, item.name)}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                {recipes.map((recipe) => {
                  const reqLevel = recipe.requiredPangsitLevel ?? 1;
                  const isSecretLocked =
                    Boolean(recipe.secretUnlockCustomerId) && !secretUnlockedSet.has(recipe.id);
                  const isLevelLocked = pangsitLevel < reqLevel;
                  const isLocked = isSecretLocked || isLevelLocked;
                  const isOrderedNow = orderedSet.has(recipe.id);

                  return (
                    <div
                      key={recipe.id}
                      className={`flex items-stretch ${
                        isOrderedNow
                          ? "bg-[#FFF7ED]"
                          : isLocked
                          ? "opacity-65"
                          : ""
                      }`}
                    >
                      {isOrderedNow && (
                        <div className="w-4 shrink-0 bg-[#E86A17] text-[#FFFBEB] flex items-center justify-center py-1 select-none">
                          <span className="[writing-mode:vertical-rl] rotate-180 font-sans text-[8px] font-extrabold uppercase tracking-wider leading-none">
                            Dipesan
                          </span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0 px-3 py-2.5 flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <DishIllustration id={recipe.id} size={32} className="shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                              <span className="font-sans text-xs font-extrabold text-[#2D1A0E]">
                                {recipe.name}
                              </span>
                              <span
                                title={
                                  recipe.pangsitMethod === "boil"
                                    ? "Rebus"
                                    : recipe.pangsitMethod === "fry"
                                    ? "Goreng"
                                    : "Rebus atau Goreng"
                                }
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] bg-[#EFE4CE] border border-[#3B2314]/35 shrink-0"
                              >
                                {recipe.pangsitMethod ? (
                                  <PangsitMethodBadgeIcon method={recipe.pangsitMethod} size={13} />
                                ) : (
                                  <>
                                    <PangsitMethodBadgeIcon method="boil" size={12} />
                                    <PangsitMethodBadgeIcon method="fry" size={12} />
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold">
                            {recipe.ingredients.length === 0 ? (
                              SHOP_PANTRY_ITEMS.map((item) => {
                                const enough = (pantryInventory?.[item.id] ?? 0) > 0;
                                return (
                                  <span
                                    key={`${recipe.id}-base-${item.id}`}
                                    className={`inline-flex items-center gap-1 ${
                                      enough ? "text-[#3B2314]" : "text-[#B91C1C]"
                                    }`}
                                  >
                                    <ItemIllustration id={item.illustrationId} size={12} />
                                    <span>{getBookPantryLabel(item.id, item.name)}</span>
                                  </span>
                                );
                              })
                            ) : (
                              <>
                                <span className="text-[#6B4B32]">Bahan Dasar +</span>
                                {recipe.ingredients.map((ing, idx) => {
                                  const available =
                                    ing.kind === "any_fish"
                                      ? countAvailableFish()
                                      : ing.seedId
                                      ? countAvailableCrop(ing.seedId)
                                      : 0;
                                  const enough = available >= ing.qty;
                                  return (
                                    <span
                                      key={`${recipe.id}-ing-${idx}`}
                                      className={`inline-flex items-center gap-1 ${
                                        enough ? "text-[#3B2314]" : "text-[#B91C1C]"
                                      }`}
                                    >
                                      {ing.kind === "any_fish" ? (
                                        <GameItemSvg kind="fish" itemId="river-carp" size={12} />
                                      ) : ing.seedId ? (
                                        <GameItemSvg kind="crop" itemId={ing.seedId} size={12} />
                                      ) : null}
                                      <span>{getBookIngredientLabel(ing.kind, ing.label)}</span>
                                    </span>
                                  );
                                })}
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center pt-0.5">
                        {isLocked ? (
                          <span
                            title={
                              isSecretLocked
                                ? "Layani Pak Bima hingga Pelanggan Setia"
                                : `Kedai Lv.${reqLevel}`
                            }
                            className="inline-flex items-center gap-1 font-mono-hud text-[10px] font-bold text-[#6B4B32]"
                          >
                            <Lock className="w-3 h-3" />
                            <span>{isSecretLocked ? "Rahasia" : `Lv.${reqLevel}`}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono-hud text-[11px] font-bold text-[#9A3412]">
                            <RpgCoinIcon size={12} />
                            <span>{recipe.sellPrice}</span>
                          </span>
                        )}
                      </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* PAGE 2: STOK BAHAN (GESER KERTAS KE KIRI) */}
              <div className="w-1/2 h-full overflow-y-auto overflow-x-hidden p-3 space-y-3.5">
                <section className="space-y-2">
                  <h3 className="font-sans text-[10px] font-extrabold uppercase tracking-wide text-[#6B4B32]">
                    Bahan Dasar
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {SHOP_PANTRY_ITEMS.map((item) => {
                      const stock = pantryInventory?.[item.id] ?? 0;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] bg-[#FFF9ED] border border-[#3B2314]/55"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ItemIllustration id={item.illustrationId} size={22} />
                            <span className="font-sans text-[11px] font-bold text-[#2D1A0E] truncate">
                              {getBookPantryLabel(item.id, item.name)}
                            </span>
                          </div>
                          <span className="shrink-0 min-w-[24px] h-[20px] px-1.5 rounded-[5px] border border-[#3B2314]/40 bg-[#EFE4CE] text-[#2D1A0E] font-mono-hud text-[11px] font-bold inline-flex items-center justify-center">
                            {stock}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="pt-2.5 border-t border-[#3B2314]/15 space-y-2">
                  <h3 className="font-sans text-[10px] font-extrabold uppercase tracking-wide text-[#6B4B32]">
                    Kebun & Ikan
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {BOOK_EXTRA_STOCK_ITEMS.map((item) => {
                      const stock =
                        item.kind === "fish" ? countAvailableFish() : countAvailableCrop(item.id);
                      return (
                        <div
                          key={`${item.kind}-${item.id}`}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] bg-[#FFF9ED] border border-[#3B2314]/55"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <GameItemSvg kind={item.kind} itemId={item.id} size={20} />
                            <span className="font-sans text-[11px] font-bold text-[#2D1A0E] truncate">
                              {item.label}
                            </span>
                          </div>
                          <span className="shrink-0 min-w-[24px] h-[20px] px-1.5 rounded-[5px] border border-[#3B2314]/40 bg-[#EFE4CE] text-[#2D1A0E] font-mono-hud text-[11px] font-bold inline-flex items-center justify-center">
                            {stock}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          </div>

          {/* Tactile Book Page-Turn Footer (Swipe or Click Page Edge) */}
          <div className="shrink-0 px-3 py-1.5 border-t border-[#3B2314]/20 bg-[#EFE4CE]/70 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => goToPage(0)}
              disabled={pageIndex === 0}
              aria-label="Halaman Daftar Resep"
              className={`h-6 px-2 rounded-[6px] inline-flex items-center gap-1 font-sans text-[10px] font-extrabold uppercase tracking-wide transition-colors ${
                pageIndex === 0
                  ? "text-[#8C7055]/60 cursor-default"
                  : "text-[#5C3D23] hover:bg-[#FAF3E3] cursor-pointer"
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Resep</span>
            </button>

            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span
                className={`h-1.5 rounded-full transition-all ${
                  pageIndex === 0 ? "w-4 bg-[#E86A17]" : "w-1.5 bg-[#3B2314]/30"
                }`}
              />
              <span
                className={`h-1.5 rounded-full transition-all ${
                  pageIndex === 1 ? "w-4 bg-[#E86A17]" : "w-1.5 bg-[#3B2314]/30"
                }`}
              />
            </div>

            <button
              type="button"
              onClick={() => goToPage(1)}
              disabled={pageIndex === 1}
              aria-label="Halaman Stok Bahan"
              className={`h-6 px-2 rounded-[6px] inline-flex items-center gap-1 font-sans text-[10px] font-extrabold uppercase tracking-wide transition-colors ${
                pageIndex === 1
                  ? "text-[#8C7055]/60 cursor-default"
                  : "text-[#5C3D23] hover:bg-[#FAF3E3] cursor-pointer"
              }`}
            >
              <span>Stok</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
};
