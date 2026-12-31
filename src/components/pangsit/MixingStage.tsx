import React, { useMemo, useState } from "react";
import {
  PANGSIT_PANTRY_INGREDIENTS,
  type CookingRecipe,
} from "../../data/recipeCatalog";
import { CropIllustration } from "../farm/CropIllustration";
import { PangsitPantryIcon } from "./PangsitIllustration";
import { soundEffects } from "../../engine/audio/soundEffects";
import { RpgFishIcon } from "../ui/JuroRpgIcons";

export interface MixingStageProps {
  recipe: CookingRecipe;
  onComplete: () => void;
  onCancel: () => void;
}

interface MixToken {
  key: string;
  label: string;
  kind: "pantry" | "crop" | "fish";
  pantryId?: "chicken" | "egg" | "tapioca" | "seasoning";
  seedId?: string;
}

const REQUIRED_STIRS = 3;

export const MixingStage: React.FC<MixingStageProps> = ({
  recipe,
  onComplete,
  onCancel,
}) => {
  const requiredTokens = useMemo<MixToken[]>(() => {
    const tokens: MixToken[] = [];
    const pantryList = recipe.pantrySteps ?? ["chicken", "egg", "tapioca", "seasoning"];
    for (const pid of pantryList) {
      const spec = PANGSIT_PANTRY_INGREDIENTS.find((p) => p.id === pid);
      if (spec) {
        tokens.push({
          key: `pantry:${pid}`,
          label: spec.shortLabel,
          kind: "pantry",
          pantryId: pid,
        });
      }
    }
    for (const ing of recipe.ingredients) {
      if (ing.kind === "any_fish") {
        tokens.push({
          key: "fish:any",
          label: "Ikan Segar",
          kind: "fish",
        });
      } else if (ing.seedId) {
        tokens.push({
          key: `crop:${ing.seedId}`,
          label: ing.label,
          kind: "crop",
          seedId: ing.seedId,
        });
      }
    }
    return tokens;
  }, [recipe]);

  const [addedKeys, setAddedKeys] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [stirCount, setStirCount] = useState(0);

  const allAdded = requiredTokens.every((t) => addedKeys.includes(t.key));

  const addToken = (key: string) => {
    if (addedKeys.includes(key)) return;
    soundEffects.playDrop();
    setAddedKeys((prev) => [...prev, key]);
  };

  const handleStir = () => {
    if (!allAdded) return;
    soundEffects.playPop();
    const next = stirCount + 1;
    setStirCount(next);
    if (next >= REQUIRED_STIRS) {
      soundEffects.playSuccess();
      onComplete();
    }
  };

  const handleDropOnBowl = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const tokenKey = e.dataTransfer.getData("text/plain");
    if (tokenKey) {
      addToken(tokenKey);
    }
  };

  return (
    <div
      data-testid="pangsit-stage-mixing"
      className="flex flex-col gap-2.5 p-3 rounded-[10px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[0_4px_0_#241409]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded-[5px] bg-[#E86A17] text-white border-2 border-[#3B2314] text-[10px] font-extrabold uppercase">
            Tahap 1 · Campur Adonan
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

      <div className="grid grid-cols-1 md:grid-cols-[1fr_210px] gap-2.5 items-center">
        {/* Draggable / Tappable Ingredients Tray */}
        <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-3 gap-1.5">
          {requiredTokens.map((token) => {
            const used = addedKeys.includes(token.key);
            return (
              <button
                key={token.key}
                type="button"
                draggable={!used}
                disabled={used}
                data-testid={`mix-item-${token.key}`}
                onDragStart={(e) => {
                  soundEffects.playPickup();
                  e.dataTransfer.setData("text/plain", token.key);
                }}
                onClick={() => addToken(token.key)}
                className={`p-1.5 rounded-[8px] border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                  used
                    ? "bg-[#E7DCC7] border-[#3B2314]/35 opacity-50 cursor-default"
                    : "bg-[#FFF9ED] border-[#3B2314] shadow-[0_2px_0_#241409] hover:-translate-y-0.5 hover:border-[#E86A17] cursor-grab active:cursor-grabbing"
                }`}
              >
                {token.kind === "pantry" && token.pantryId && (
                  <PangsitPantryIcon id={token.pantryId} size={24} />
                )}
                {token.kind === "crop" && token.seedId && (
                  <CropIllustration seedId={token.seedId} size={24} variant="crop" />
                )}
                {token.kind === "fish" && (
                  <RpgFishIcon size={20} className="text-[#0284C7]" />
                )}
                <span className="text-[10px] font-extrabold text-[#2D1A0E] leading-none truncate max-w-full">
                  {token.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Central Mixing Bowl Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDropOnBowl}
          className={`p-2.5 rounded-[10px] border-2 flex flex-col items-center justify-center gap-2 transition-colors ${
            dragOver
              ? "bg-[#FFEDD5] border-[#E86A17]"
              : "bg-[#EFE4CE] border-[#3B2314]"
          }`}
        >
          {/* Ceramic Mixing Bowl Graphic */}
          <div className="relative w-28 h-16 flex items-center justify-center">
            <svg viewBox="0 0 96 56" width="112" height="64" shapeRendering="crispEdges">
              <rect x="10" y="20" width="76" height="22" fill="#3B2314" />
              <rect x="18" y="42" width="60" height="8" fill="#3B2314" />
              <rect x="14" y="22" width="68" height="18" fill="#B45309" />
              <rect x="22" y="40" width="52" height="6" fill="#78350F" />
              {/* Batter fill */}
              <rect
                x="16"
                y="14"
                width="64"
                height="10"
                fill={
                  addedKeys.length === 0
                    ? "#DDD1BC"
                    : stirCount > 0
                    ? "#F59E0B"
                    : "#FDBA74"
                }
              />
              {addedKeys.length > 0 && (
                <>
                  <rect x="26" y="16" width="8" height="4" fill="#22C55E" />
                  <rect x="44" y="15" width="10" height="5" fill="#FEF3C7" />
                  <rect x="60" y="17" width="8" height="4" fill="#EA580C" />
                </>
              )}
            </svg>
          </div>

          {/* Progress Dots (no X/Y text) */}
          <div className="flex items-center gap-1" aria-label="Progres bahan">
            {requiredTokens.map((t) => (
              <span
                key={`dot-${t.key}`}
                className={`w-2.5 h-2.5 rounded-full border border-[#3B2314] ${
                  addedKeys.includes(t.key) ? "bg-[#16A34A]" : "bg-[#FAF3E3]"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            disabled={!allAdded}
            data-testid="mix-stir-btn"
            onClick={handleStir}
            className={`w-full py-1.5 px-3 rounded-[7px] font-sans text-xs font-extrabold uppercase border-2 transition-colors ${
              allAdded
                ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border-[#3B2314] shadow-[0_2px_0_#241409] cursor-pointer"
                : "bg-[#E7DCC7] text-[#8A735B] border-[#3B2314]/40 cursor-not-allowed"
            }`}
          >
            {allAdded ? "Aduk Adonan" : "Tarik Bahan"}
          </button>
        </div>
      </div>
    </div>
  );
};
