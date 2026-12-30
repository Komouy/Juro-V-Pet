import React, { useEffect, useRef, useState } from "react";
import type { CookingRecipe } from "../../data/recipeCatalog";
import { RawPangsitVisual } from "./PangsitIllustration";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface WrappingStageProps {
  recipe: CookingRecipe;
  onComplete: () => void;
  onCancel: () => void;
}

const FOLD_LABELS = ["Lipat Kiri", "Lipat Kanan", "Cubit Rapat"] as const;

export const WrappingStage: React.FC<WrappingStageProps> = ({
  recipe,
  onComplete,
  onCancel,
}) => {
  const [hasFilling, setHasFilling] = useState(false);
  const [foldStep, setFoldStep] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const completeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (completeTimerRef.current !== null) {
        window.clearTimeout(completeTimerRef.current);
        completeTimerRef.current = null;
      }
    };
  }, []);

  const placeFilling = () => {
    if (hasFilling) return;
    soundEffects.playDrop();
    setHasFilling(true);
  };

  const triggerFold = () => {
    if (!hasFilling || foldStep >= 3) return;
    soundEffects.playPop();
    const next = foldStep + 1;
    setFoldStep(next);
    if (next >= 3) {
      soundEffects.playSuccess();
      if (completeTimerRef.current !== null) {
        window.clearTimeout(completeTimerRef.current);
      }
      completeTimerRef.current = window.setTimeout(() => {
        completeTimerRef.current = null;
        onComplete();
      }, 160);
    }
  };

  return (
    <div
      data-testid="pangsit-stage-wrapping"
      className="flex flex-col gap-2.5 p-3 rounded-[10px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[0_4px_0_#241409]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded-[5px] bg-[#D97706] text-white border-2 border-[#3B2314] text-[10px] font-extrabold uppercase">
            Tahap 2 · Bungkus Kulit
          </span>
          <span className="text-xs font-extrabold text-[#2D1A0E] truncate">
            {recipe.name}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEffects.playDismiss();
            onCancel();
          }}
          className="px-2 py-0.5 rounded-[6px] bg-[#EFE4CE] border-2 border-[#3B2314] text-[10px] font-bold uppercase text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
        >
          Batal
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-2.5 items-center">
        {/* Filling Scoop Source */}
        <button
          type="button"
          draggable={!hasFilling}
          disabled={hasFilling}
          data-testid="wrap-scoop-btn"
          onDragStart={(e) => {
            soundEffects.playPickup();
            e.dataTransfer.setData("text/plain", "filling");
          }}
          onClick={placeFilling}
          className={`p-3 rounded-[9px] border-2 flex flex-col items-center justify-center gap-1.5 transition-all ${
            hasFilling
              ? "bg-[#E7DCC7] border-[#3B2314]/35 opacity-55 cursor-default"
              : "bg-[#FFF9ED] border-[#3B2314] shadow-[0_3px_0_#241409] hover:-translate-y-0.5 hover:border-[#E86A17] cursor-grab"
          }`}
        >
          <span className="w-10 h-10 rounded-full bg-[#F59E0B] border-2 border-[#3B2314] flex items-center justify-center">
            <span className="w-5 h-5 rounded-full bg-[#EA580C] border border-[#3B2314]" />
          </span>
          <span className="text-[11px] font-extrabold text-[#2D1A0E] uppercase">
            {hasFilling ? "Isian Terpasang" : "Sendok Isian"}
          </span>
        </button>

        {/* Wooden Folding Board */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.getData("text/plain") === "filling") {
              placeFilling();
            }
          }}
          className={`p-2.5 rounded-[10px] border-2 flex flex-col sm:flex-row items-center justify-between gap-3 transition-colors ${
            dragOver
              ? "bg-[#FFEDD5] border-[#E86A17]"
              : "bg-[#EFE4CE] border-[#3B2314]"
          }`}
        >
          <div className="flex items-center justify-center bg-[#D6B98C] rounded-[8px] border-2 border-[#3B2314] p-2">
            <RawPangsitVisual foldProgress={foldStep} hasFilling={hasFilling} size={84} />
          </div>

          <div className="flex-1 flex flex-col gap-2 w-full">
            {/* Step Dots */}
            <div className="flex items-center gap-1.5">
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className={`h-2 flex-1 rounded-[4px] border border-[#3B2314] ${
                    foldStep > idx ? "bg-[#16A34A]" : "bg-[#FAF3E3]"
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              disabled={!hasFilling || foldStep >= 3}
              data-testid="wrap-fold-btn"
              onClick={triggerFold}
              className={`w-full py-2 px-3 rounded-[7px] font-sans text-xs font-extrabold uppercase border-2 transition-colors ${
                hasFilling && foldStep < 3
                  ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border-[#3B2314] shadow-[0_2px_0_#241409] cursor-pointer"
                  : "bg-[#E7DCC7] text-[#8A735B] border-[#3B2314]/40 cursor-not-allowed"
              }`}
            >
              {!hasFilling
                ? "Letakkan Isian"
                : foldStep < 3
                ? FOLD_LABELS[foldStep]
                : "Siap Dimasak"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
