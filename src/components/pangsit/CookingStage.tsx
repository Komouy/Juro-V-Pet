import React, { useCallback, useEffect, useRef, useState } from "react";
import type { CookingRecipe, PangsitCookMethod } from "../../data/recipeCatalog";
import { getPangsitTier, type PangsitShopLevel } from "../../data/pangsitUpgradeCatalog";
import type { PangsitCookQuality } from "../../stores/cookingStore";
import { PangsitMethodBadgeIcon, RawPangsitVisual } from "./PangsitIllustration";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface CookingStageProps {
  recipe: CookingRecipe;
  preferredMethod?: PangsitCookMethod;
  pangsitLevel: PangsitShopLevel;
  mode: "orders" | "juro";
  onFinish: (result: { method: PangsitCookMethod; quality: PangsitCookQuality }) => void;
  onDiscardAndRetry: () => void;
  onLiveVisualChange?: (state: {
    method: PangsitCookMethod;
    isCooking: boolean;
  }) => void;
}

const BASE_COOK_DURATION_MS = 4600;

export const CookingStage: React.FC<CookingStageProps> = ({
  recipe,
  preferredMethod,
  pangsitLevel,
  mode,
  onFinish,
  onDiscardAndRetry,
  onLiveVisualChange,
}) => {
  const defaultMethod: PangsitCookMethod =
    preferredMethod ?? recipe.pangsitMethod ?? "boil";
  const [selectedMethod, setSelectedMethod] = useState<PangsitCookMethod>(defaultMethod);
  const [phase, setPhase] = useState<"choose" | "cooking" | "poor-decision">("choose");
  const [progress, setProgress] = useState(0); // 0..1.25 (past 1.0 = burnt/mushy)

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastSoundTickRef = useRef<number>(0);
  const progressRef = useRef<number>(0);
  const handleLiftRef = useRef<() => void>(() => {});

  const tier = getPangsitTier(pangsitLevel);
  const perfectCenter = 0.72;
  const perfectMin = Math.max(0.45, perfectCenter - tier.perfectZoneWidth / 2);
  const perfectMax = Math.min(0.95, perfectCenter + tier.perfectZoneWidth / 2);
  const normalMin = Math.max(0.32, perfectMin - 0.14);
  const normalMax = Math.min(1.04, perfectMax + 0.11);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    onLiveVisualChange?.({
      method: selectedMethod,
      isCooking: phase === "cooking",
    });
  }, [selectedMethod, phase, onLiveVisualChange]);

  useEffect(() => () => stopLoop(), [stopLoop]);

  useEffect(() => {
    if (phase !== "cooking") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        handleLiftRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase]);

  const startCooking = () => {
    stopLoop();
    const durationMs = Math.max(2200, Math.round(BASE_COOK_DURATION_MS * tier.cookSpeedMultiplier));
    startTimeRef.current = performance.now();
    lastSoundTickRef.current = 0;
    progressRef.current = 0;
    setProgress(0);
    setPhase("cooking");
    if (selectedMethod === "boil") {
      soundEffects.playSplash();
    } else {
      soundEffects.playCookSizzle(0.6);
    }

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      const nextProgress = Math.min(1.22, elapsed / durationMs);
      progressRef.current = nextProgress;
      setProgress(nextProgress);

      if (now - lastSoundTickRef.current > 620) {
        lastSoundTickRef.current = now;
        if (selectedMethod === "boil") {
          soundEffects.playBubble();
        } else {
          soundEffects.playCookSizzle(Math.min(1, 0.4 + nextProgress * 0.6));
        }
      }

      if (nextProgress >= 1.22) {
        stopLoop();
        soundEffects.playWarning();
        if (mode === "orders") {
          setPhase("poor-decision");
        } else {
          onFinish({ method: selectedMethod, quality: "poor" });
        }
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const evaluateQuality = (val: number): PangsitCookQuality => {
    if (val >= perfectMin && val <= perfectMax) return "perfect";
    if (val >= normalMin && val <= normalMax) return "normal";
    return "poor";
  };

  const handleLift = () => {
    if (phase !== "cooking") return;
    stopLoop();
    const quality = evaluateQuality(progressRef.current);
    if (quality === "perfect") {
      soundEffects.playCookComplete("istimewa");
    } else if (quality === "normal") {
      soundEffects.playCookComplete("lezat");
    } else {
      soundEffects.playWarning();
    }

    if (quality === "poor" && mode === "orders") {
      setPhase("poor-decision");
      return;
    }

    onFinish({ method: selectedMethod, quality });
  };

  useEffect(() => {
    handleLiftRef.current = handleLift;
  });

  const getVisualCookColor = (): string => {
    if (selectedMethod === "boil") {
      if (progress > normalMax) return "#D6D3D1";
      if (progress >= perfectMin) return "#FFFBEB";
      return "#FEF3C7";
    }
    if (progress < normalMin) return "#FEF3C7";
    if (progress <= perfectMax) return "#F59E0B";
    if (progress <= normalMax) return "#B45309";
    return "#451A03";
  };

  const floatOffsetPx =
    selectedMethod === "boil" ? Math.round(Math.min(1, progress / perfectCenter) * 14) : 0;

  return (
    <div
      data-testid="pangsit-stage-cooking"
      className="flex flex-col gap-2.5 p-3 rounded-[10px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[0_4px_0_#241409]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded-[5px] bg-[#B45309] text-white border-2 border-[#3B2314] text-[10px] font-extrabold uppercase">
            Tahap 3 · Masak Pangsit
          </span>
          <span className="text-xs font-extrabold text-[#2D1A0E] truncate">
            {recipe.name}
          </span>
        </div>
        {preferredMethod && mode === "orders" && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-[#EFE4CE] border border-[#3B2314] text-[10px] font-extrabold text-[#2D1A0E]">
            <PangsitMethodBadgeIcon method={preferredMethod} size={13} />
            Pesanan: {preferredMethod === "boil" ? "Kuah" : "Goreng"}
          </span>
        )}
      </div>

      {phase === "choose" && (
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_140px] gap-2 items-center">
          {(["boil", "fry"] as const).map((method) => {
            const active = selectedMethod === method;
            const isPreferred = preferredMethod === method;
            return (
              <button
                key={method}
                type="button"
                data-testid={`cook-method-${method}`}
                onClick={() => {
                  soundEffects.playClick();
                  setSelectedMethod(method);
                }}
                className={`p-2.5 rounded-[8px] border-2 flex items-center gap-2.5 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#FFF7ED] border-[#E86A17] shadow-[0_3px_0_#9A3412]"
                    : "bg-[#EFE4CE] border-[#3B2314] hover:border-[#D97706]"
                }`}
              >
                <PangsitMethodBadgeIcon method={method} size={24} />
                <div className="text-left min-w-0">
                  <p className="text-xs font-extrabold text-[#2D1A0E]">
                    {method === "boil" ? "Rebus (Kuah)" : "Goreng (Wajan)"}
                  </p>
                  <p className="text-[10px] font-bold text-[#7A593E]">
                    {isPreferred ? "Sesuai pesanan" : method === "boil" ? "Tunggu mengapung" : "Tunggu keemasan"}
                  </p>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            data-testid="cook-start-btn"
            onClick={startCooking}
            className="h-full py-2.5 px-3 rounded-[8px] bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[0_3px_0_#241409] font-sans text-xs font-extrabold uppercase cursor-pointer"
          >
            Mulai Masak
          </button>
        </div>
      )}

      {phase === "cooking" && (
        <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr_140px] gap-3 items-center">
          {/* Live Pot/Wok Indicator */}
          <div
            className={`h-20 rounded-[9px] border-2 border-[#3B2314] flex items-end justify-center pb-1 overflow-hidden ${
              selectedMethod === "boil" ? "bg-[#BAE6FD]" : "bg-[#FDE68A]"
            }`}
          >
            <div
              style={{ transform: `translateY(-${floatOffsetPx}px)` }}
              className="transition-transform duration-100"
            >
              <RawPangsitVisual
                foldProgress={3}
                hasFilling
                cookColor={getVisualCookColor()}
                size={58}
              />
            </div>
          </div>

          {/* Timing Bar with Golden Sweet Spot */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-[#4F3520]">
              <span>{selectedMethod === "boil" ? "Tenggelam" : "Mentah"}</span>
              <span className="text-[#B45309]">
                {selectedMethod === "boil" ? "Mengapung Pas" : "Keemasan Pas"}
              </span>
              <span className="text-[#B91C1C]">
                {selectedMethod === "boil" ? "Lembek" : "Gosong"}
              </span>
            </div>

            <div className="relative h-6 rounded-[6px] bg-[#E5D7BF] border-2 border-[#3B2314] overflow-hidden">
              {/* Normal zone */}
              <div
                className="absolute top-0 bottom-0 bg-[#FDE68A]"
                style={{
                  left: `${(normalMin / 1.22) * 100}%`,
                  width: `${((normalMax - normalMin) / 1.22) * 100}%`,
                }}
              />
              {/* Perfect zone */}
              <div
                className="absolute top-0 bottom-0 bg-[#22C55E]"
                style={{
                  left: `${(perfectMin / 1.22) * 100}%`,
                  width: `${((perfectMax - perfectMin) / 1.22) * 100}%`,
                }}
              />
              {/* Live Needle */}
              <div
                className="absolute top-0 bottom-0 w-2 bg-[#2D1A0E] border-x border-white"
                style={{
                  left: `calc(${Math.min(100, (progress / 1.22) * 100)}% - 4px)`,
                }}
              />
            </div>
          </div>

          <button
            type="button"
            data-testid="cook-lift-btn"
            onClick={handleLift}
            className="h-12 px-3 rounded-[8px] bg-[#16A34A] hover:bg-[#15803D] text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(20,83,45,0.65)] font-sans text-xs font-extrabold uppercase cursor-pointer"
          >
            Angkat Sekarang
          </button>
        </div>
      )}

      {phase === "poor-decision" && (
        <div
          data-testid="pangsit-poor-decision"
          className="p-2.5 rounded-[8px] bg-[#FEF2F2] border border-[#B91C1C]/80 flex flex-col sm:flex-row items-center justify-between gap-2.5"
        >
          <div>
            <p className="text-xs font-extrabold text-[#991B1B]">
              {selectedMethod === "boil" ? "Pangsit Belum Pas" : "Pangsit Gosong"}
            </p>
            <p className="text-[11px] font-semibold text-[#7F1D1D]">
              Ulangi racikan atau tetap sajikan dengan bayaran separuh.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="cook-discard-retry-btn"
              onClick={() => {
                soundEffects.playDismiss();
                onDiscardAndRetry();
              }}
              className="px-3 py-1.5 rounded-[7px] bg-[#FAF3E3] hover:bg-[#EFE4CE] text-[#2D1A0E] border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-extrabold uppercase cursor-pointer"
            >
              Buang &amp; Ulang
            </button>
            <button
              type="button"
              data-testid="cook-serve-poor-btn"
              onClick={() => {
                soundEffects.playClick();
                onFinish({ method: selectedMethod, quality: "poor" });
              }}
              className="px-3 py-1.5 rounded-[7px] bg-[#D97706] hover:bg-[#B45309] text-white border-2 border-[#3B2314] shadow-[0_2px_0_#241409] text-xs font-extrabold uppercase cursor-pointer"
            >
              Tetap Sajikan
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
