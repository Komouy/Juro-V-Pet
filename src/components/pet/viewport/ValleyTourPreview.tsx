import React from "react";
import type { ValleyTourIconName } from "../../../data/valleyTourSteps";
import { GameItemSvg } from "../../items/GameItemSvg";
import {
  RpgArrowUpIcon,
  RpgBackpackIcon,
  RpgBathIcon,
  RpgBenchIcon,
  RpgCampfireIcon,
  RpgChatIcon,
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgDropletIcon,
  RpgEnergyBoltIcon,
  RpgEvolutionIcon,
  RpgFishIcon,
  RpgFloraNpcIcon,
  RpgFoodIcon,
  RpgGearIcon,
  RpgGemIcon,
  RpgHeartIcon,
  RpgLanternFoxIcon,
  RpgLockIcon,
  RpgMealBowlIcon,
  RpgMoonIcon,
  RpgPaletteIcon,
  RpgQuestScrollIcon,
  RpgShopIcon,
  RpgSkilletIcon,
  RpgSleepIcon,
  RpgSmileIcon,
  RpgSoundOnIcon,
  RpgSproutIcon,
  RpgToyIcon,
  RpgTravelerIcon,
} from "../../ui/JuroRpgIcons";

interface ValleyTourPreviewProps {
  stepId: ValleyTourIconName;
}

const ScreenFrame: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => (
  <div
    data-testid="valley-tour-preview"
    className="mt-2.5 rounded-[6px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal dark:border-[#232328] p-2.5"
  >
    {children}
  </div>
);

/**
 * Miniature authentic UI previews of each Juro Living page, modal, or landmark
 * interaction shown inside the guided tour card.
 */
export const ValleyTourPreview: React.FC<ValleyTourPreviewProps> = ({ stepId }) => {
  switch (stepId) {
    case "ui_hud":
      return (
        <ScreenFrame>
          <div className="grid grid-cols-2 gap-2">
            {/* Left: StatBars (5 stats) + Evolusi */}
            <div className="p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40 space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  <RpgFoodIcon size={11} />
                  <RpgMoonIcon size={11} />
                  <RpgSmileIcon size={11} />
                  <RpgDropletIcon size={11} />
                  <RpgHeartIcon size={11} />
                </div>
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px] bg-[#EFE9DC] border border-charcoal/50 font-sans text-[9px] font-bold uppercase text-charcoal">
                  <RpgEvolutionIcon size={10} />
                  Evolusi
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 pt-1 border-t border-charcoal/15">
                <span className="font-sans text-[8px] font-bold uppercase text-[#5C3D23] dark:text-neutral-300 truncate">
                  Status Juro
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <span className="w-2.5 h-1.5 rounded-[2px] bg-juro-orange border border-charcoal/60" />
                  <span className="w-2.5 h-1.5 rounded-[2px] bg-juro-orange border border-charcoal/60" />
                  <span className="w-2.5 h-1.5 rounded-[2px] bg-juro-orange border border-charcoal/60" />
                  <span className="w-2.5 h-1.5 rounded-[2px] bg-[#DFD5C1] border border-charcoal/50" />
                </div>
              </div>
              <div className="flex items-center gap-1 pt-1 border-t border-charcoal/15">
                <span className="p-1 rounded-[3px] bg-juro-orange text-white">
                  <RpgFoodIcon size={10} />
                </span>
                <span className="p-1 rounded-[3px] bg-[#EFE9DC] text-charcoal">
                  <RpgToyIcon size={10} />
                </span>
                <span className="p-1 rounded-[3px] bg-[#EFE9DC] text-charcoal">
                  <RpgBathIcon size={10} />
                </span>
                <span className="p-1 rounded-[3px] bg-[#EFE9DC] text-charcoal">
                  <RpgBackpackIcon size={10} />
                </span>
                <span className="p-1 rounded-[3px] bg-[#EFE9DC] text-charcoal">
                  <RpgChatIcon size={10} />
                </span>
              </div>
            </div>

            {/* Right: Dompet Gabungan (Top Up) + Peta Mini + Misi + Pengaturan */}
            <div className="p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#3E2411] border border-[#D97706] shadow-[0_1px_0_#241409] text-[9px] font-mono-hud font-bold">
                  <span className="inline-flex items-center gap-0.5 text-[#FEF3C7]">
                    <RpgCoinIcon size={10} />
                    150
                  </span>
                  <span aria-hidden="true" className="text-[#D97706]">|</span>
                  <span className="inline-flex items-center gap-0.5 text-[#7DD3FC]">
                    <RpgDiamondIcon size={10} />
                    2
                  </span>
                </span>
                <span className="font-sans text-[8px] font-bold uppercase text-juro-orange shrink-0">
                  Top Up
                </span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="px-1.5 py-0.5 rounded-[3px] bg-[#b8d6ea] border border-charcoal/50 font-sans text-[9px] font-bold uppercase text-charcoal">
                  Peta Mini
                </span>
                <div className="flex items-center gap-1 text-charcoal dark:text-neutral-200">
                  <RpgQuestScrollIcon size={11} />
                  <RpgSoundOnIcon size={11} />
                  <RpgGearIcon size={11} />
                </div>
              </div>
            </div>
          </div>
        </ScreenFrame>
      );

    case "bed":
      return (
        <ScreenFrame>
          <div className="flex items-center justify-between gap-2 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-[4px] bg-indigo-600 text-white border border-charcoal flex items-center justify-center shrink-0">
                <RpgSleepIcon size={15} />
              </span>
              <div className="min-w-0">
                <div className="font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white">
                  Tidur Lelap
                </div>
                <div className="font-mono-hud text-[10px] text-indigo-700 dark:text-indigo-300">
                  +Energi bertahap
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-[4px] bg-indigo-600 text-white border border-charcoal font-sans text-[10px] font-bold uppercase shrink-0">
              Tidur
            </span>
          </div>
        </ScreenFrame>
      );

    case "trampoline":
      return (
        <ScreenFrame>
          <div className="flex items-center justify-between gap-2 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-[4px] bg-juro-orange text-white border border-charcoal flex items-center justify-center shrink-0">
                <RpgArrowUpIcon size={15} />
              </span>
              <div className="min-w-0">
                <div className="font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white">
                  Melompat Ceria
                </div>
                <div className="font-mono-hud text-[10px] text-rose-600 dark:text-rose-400">
                  +Senang · +Afeksi
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-[4px] bg-juro-orange text-white border border-charcoal font-sans text-[10px] font-bold uppercase shrink-0">
              Lompat
            </span>
          </div>
        </ScreenFrame>
      );

    case "overlook":
      return (
        <ScreenFrame>
          <div className="flex items-center justify-between gap-2 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="flex items-center gap-2">
              <RpgBenchIcon size={16} />
              <span className="font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white">
                Bangku Tebing
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-[4px] bg-emerald-600 text-white border border-charcoal font-sans text-[10px] font-bold uppercase">
              Duduk
            </span>
          </div>
        </ScreenFrame>
      );

    case "campfire":
      return (
        <ScreenFrame>
          <div className="space-y-2 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <RpgCampfireIcon size={14} />
                <GameItemSvg kind="dish" itemId="cabbage-warm-soup" size={14} />
                <span className="font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white truncate">
                  Sup Sawi
                </span>
              </div>
              <div className="flex items-center gap-1 font-sans text-[9px] font-bold uppercase shrink-0">
                <span className="px-1.5 py-0.5 rounded-[3px] bg-juro-orange text-white">Masak</span>
                <span className="px-1.5 py-0.5 rounded-[3px] bg-[#EFE9DC] text-charcoal">
                  Hidangan
                </span>
              </div>
            </div>
            {/* Authentic miniature ember gauge */}
            <div className="relative w-full h-3.5 rounded-[3px] bg-[#2D1A0E] border border-charcoal overflow-hidden">
              <div
                className="absolute top-0 bottom-0 bg-emerald-400/80 border-x border-emerald-700"
                style={{ left: "38%", width: "26%" }}
              />
              <div
                className="absolute top-0 bottom-0 right-0 bg-rose-600/65"
                style={{ left: "82%" }}
              />
              <div
                className="absolute top-0 bottom-0 w-1.5 bg-[#FDFBF7] border border-charcoal"
                style={{ left: "49%" }}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-hud text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                Zona Hijau · Panas Ideal
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-juro-orange text-white border border-charcoal font-sans text-[9px] font-bold uppercase">
                <RpgSkilletIcon size={10} />
                Tahan Kipas Api
              </span>
            </div>
          </div>
        </ScreenFrame>
      );

    case "farm":
      return (
        <ScreenFrame>
          <div className="flex items-center justify-between gap-2.5 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="grid grid-cols-3 gap-1 shrink-0">
              {Array.from({ length: 6 }, (_, i) => (
                <div
                  key={i}
                  className={`w-5 h-5 rounded-[3px] border border-charcoal/60 flex items-center justify-center ${
                    i < 2 ? "bg-[#D7E8BA] dark:bg-[#1E2E1A]" : "bg-[#D4B483]/60"
                  }`}
                >
                  {i < 2 && <RpgSproutIcon size={11} />}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1">
              <span className="px-2 py-1 rounded-[3px] bg-juro-orange text-white border border-charcoal font-sans text-[9px] font-bold uppercase">
                Tanam
              </span>
              <span className="px-2 py-1 rounded-[3px] bg-sky-600 text-white border border-charcoal font-sans text-[9px] font-bold uppercase">
                Siram
              </span>
              <span className="px-2 py-1 rounded-[3px] bg-emerald-600 text-white border border-charcoal font-sans text-[9px] font-bold uppercase">
                Panen
              </span>
            </div>
          </div>
        </ScreenFrame>
      );

    case "bibi_flora":
      return (
        <ScreenFrame>
          <div className="space-y-1.5 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="flex items-center justify-between gap-1.5">
              <div className="grid grid-cols-3 gap-1 font-sans text-[8.5px] font-bold uppercase text-center flex-1">
                <span className="py-0.5 rounded-[3px] bg-[#15803D] text-white border border-[#14532D]">
                  Benih
                </span>
                <span className="py-0.5 rounded-[3px] bg-[#EFE9DC] text-charcoal border border-charcoal/40">
                  Panen
                </span>
                <span className="py-0.5 rounded-[3px] bg-[#EFE9DC] text-charcoal border border-charcoal/40">
                  Renovasi
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded-[3px] bg-[#3E2411] border border-charcoal font-mono-hud text-[8.5px] font-bold text-[#FDE68A] shrink-0">
                Kios Lv.4
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-charcoal/15">
              <div className="flex items-center gap-1.5 min-w-0">
                <RpgFloraNpcIcon size={14} />
                <GameItemSvg kind="crop" itemId="garlic" size={14} />
                <GameItemSvg kind="seed" itemId="chili" size={14} />
                <span className="font-sans text-[9.5px] font-bold text-charcoal dark:text-white truncate">
                  Permintaan Harian
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0 font-sans text-[8.5px] font-bold uppercase">
                <span className="ui-plaque-locked inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px]">
                  <RpgLockIcon size={9} />
                  <span>Lv.2</span>
                </span>
                <span className="px-1.5 py-0.5 rounded-[3px] bg-[#15803D] text-white border border-[#14532D]">
                  Serahkan
                </span>
              </div>
            </div>
          </div>
        </ScreenFrame>
      );

    case "notice_board":
      return (
        <ScreenFrame>
          <div className="space-y-1.5 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="grid grid-cols-3 gap-1 font-sans text-[9px] font-bold uppercase text-center">
              <span className="py-0.5 rounded-[3px] bg-[#EFE9DC] text-charcoal border border-charcoal/40">
                Harian
              </span>
              <span className="py-0.5 rounded-[3px] bg-juro-orange text-white border border-charcoal">
                Pesanan
              </span>
              <span className="py-0.5 rounded-[3px] bg-[#EFE9DC] text-charcoal border border-charcoal/40">
                Tonggak
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-charcoal/15">
              <div className="flex items-center gap-1.5 min-w-0">
                <GameItemSvg kind="crop" itemId="carrot" size={13} />
                <GameItemSvg kind="crystal" itemId="amber" size={13} />
                <span className="font-sans text-[10px] font-bold text-charcoal dark:text-white truncate">
                  Pesanan Lembah
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-[3px] bg-juro-orange text-white border border-charcoal font-sans text-[9px] font-bold uppercase shrink-0">
                Kirim · Klaim
              </span>
            </div>
          </div>
        </ScreenFrame>
      );

    case "shop":
      return (
        <ScreenFrame>
          <div className="space-y-1.5 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="flex flex-wrap items-center gap-1 font-sans text-[8.5px] font-bold uppercase">
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px] bg-juro-orange text-white border border-charcoal">
                <RpgFoodIcon size={9} />
                Makanan
              </span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px] bg-[#EFE9DC] text-charcoal border border-charcoal/40">
                <RpgToyIcon size={9} />
                Mainan
              </span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px] bg-[#EFE9DC] text-charcoal border border-charcoal/40">
                <RpgMealBowlIcon size={9} />
                Bahan
              </span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px] bg-[#EFE9DC] text-charcoal border border-charcoal/40">
                <RpgPaletteIcon size={9} />
                Skin
              </span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px] bg-[#EFE9DC] text-charcoal border border-charcoal/40">
                <RpgGemIcon size={9} />
                Kristal
              </span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px] bg-[#3E2411] text-[#FDE68A] border border-charcoal">
                Renovasi
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-charcoal/15">
              <div className="flex items-center gap-1.5 min-w-0">
                <RpgShopIcon size={12} />
                <GameItemSvg kind="crystal" itemId="amber" size={14} />
                <GameItemSvg kind="food" itemId="melon-cubes" size={14} />
                <span className="font-sans text-[9.5px] font-bold text-charcoal dark:text-neutral-200 truncate">
                  Permintaan Pak Koko
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0 font-sans text-[8.5px] font-bold uppercase">
                <span className="ui-plaque-locked inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px]">
                  <RpgLockIcon size={9} />
                  <span>Lv.2</span>
                </span>
                <span className="px-2 py-0.5 rounded-[3px] bg-juro-orange text-white border border-charcoal">
                  Beli
                </span>
              </div>
            </div>
          </div>
        </ScreenFrame>
      );

    case "fishing":
      return (
        <ScreenFrame>
          <div className="space-y-2 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white">
                <RpgFishIcon size={13} />
                Lempar &amp; Tarik Kail
              </span>
              <span className="inline-flex items-center gap-1 font-mono-hud text-[10px] font-bold text-cyan-700 dark:text-cyan-300">
                <RpgDiamondIcon size={11} />
                Peti Berlian
              </span>
            </div>
            {/* Authentic cast meter bar with green deep-cast sweet spot */}
            <div className="relative h-3 w-full rounded-[3px] bg-[#E5DEC9] border border-charcoal overflow-hidden">
              <div
                className="absolute top-0 bottom-0 bg-emerald-400/60 border-x border-emerald-800"
                style={{ left: "62%", width: "22%" }}
              />
              <div
                className="h-full bg-emerald-500"
                style={{ width: "74%" }}
              />
            </div>
            <div className="flex items-center justify-between font-mono-hud text-[9px] font-bold uppercase">
              <span className="text-emerald-700 dark:text-emerald-400">
                Tahan hingga zona hijau
              </span>
              <span className="px-2 py-0.5 rounded-[3px] bg-sky-600 text-white border border-charcoal font-sans">
                Lempar Kail
              </span>
            </div>
          </div>
        </ScreenFrame>
      );

    case "mine":
      return (
        <ScreenFrame>
          <div className="flex items-center justify-between gap-2.5 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex items-center gap-1.5 font-mono-hud text-[10px] font-bold text-charcoal dark:text-white">
                <RpgEnergyBoltIcon size={12} />
                <span>Stamina</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {Array.from({ length: 5 }, (_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 rounded-[2px] border border-charcoal/50 ${
                      idx < 4 ? "bg-juro-orange" : "bg-[#EFE9DC]"
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1 shrink-0">
              {[0, 1, 2, 3, 4, 5].map((cell) => (
                <div
                  key={cell}
                  className={`w-6 h-6 rounded-[3px] border border-charcoal flex items-center justify-center ${
                    cell === 4
                      ? "bg-amber-950/90 border-amber-400"
                      : cell === 1
                      ? "bg-[#64748B]"
                      : "bg-[#A16207]"
                  }`}
                >
                  {cell === 4 && <RpgGemIcon size={12} />}
                </div>
              ))}
            </div>
          </div>
        </ScreenFrame>
      );

    case "pangsit_portal":
      return (
        <ScreenFrame>
          <div className="flex items-center justify-between gap-2 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="flex items-center gap-2 min-w-0">
              <GameItemSvg kind="dish" itemId="pangsit-kuah-bawang" size={18} />
              <div className="min-w-0">
                <div className="font-sans text-[10px] font-bold uppercase text-charcoal dark:text-white truncate">
                  Toko Pangsit
                </div>
                <div className="font-mono-hud text-[9px] font-bold text-[#6B4B32] dark:text-neutral-400">
                  Racik · Lipat · Rebus/Goreng
                </div>
              </div>
            </div>
            <span className="px-2 py-1 rounded-[3px] bg-juro-orange text-white border border-charcoal font-sans text-[9px] font-bold uppercase shrink-0">
              Masuk
            </span>
          </div>
        </ScreenFrame>
      );

    case "visitors":
      return (
        <ScreenFrame>
          <div className="flex items-center justify-between gap-2 p-2 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border border-charcoal/40">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex -space-x-1 shrink-0">
                <span className="w-6 h-6 rounded-[4px] bg-[#EFE9DC] border border-charcoal flex items-center justify-center">
                  <RpgLanternFoxIcon size={13} />
                </span>
                <span className="w-6 h-6 rounded-[4px] bg-[#EFE9DC] border border-charcoal flex items-center justify-center">
                  <RpgTravelerIcon size={13} />
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-sans text-[10px] font-bold uppercase text-charcoal dark:text-white truncate">
                    Rubah &amp; Pengelana
                  </span>
                  <span className="ui-plaque-done px-1.5 py-0.5 rounded-[3px] font-sans text-[8px] font-bold uppercase shrink-0">
                    Sahabat
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-mono-hud text-[9px] font-bold text-cyan-700 dark:text-cyan-300 mt-0.5">
                  <RpgCoinIcon size={10} />
                  <RpgDiamondIcon size={10} />
                  <span>Berlian</span>
                </div>
              </div>
            </div>
            <span className="px-2 py-1 rounded-[3px] bg-juro-orange text-white border border-charcoal font-sans text-[9px] font-bold uppercase shrink-0">
              Tukar
            </span>
          </div>
        </ScreenFrame>
      );
  }
};
