import React from "react";
import { RpgSkipIcon } from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";

export interface IntroOverlayHUDProps {
  onSkip: () => void;
}

/**
 * Sleek filmic letterbox frame with a tactile Skip keycap during the 3D Toko Pangsit
 * awakening cutscene. Thin 1px warm-gold hairlines, safe-area aware, zero AI-slop.
 */
export const IntroOverlayHUD: React.FC<IntroOverlayHUDProps> = ({ onSkip }) => {
  const handleSkip = () => {
    soundEffects.playClick();
    onSkip();
  };

  return (
    <div className="absolute inset-0 z-50 pointer-events-none select-none flex flex-col justify-between">
      {/* Top cinematic letterbox bar */}
      <div
        style={{
          paddingTop: "env(safe-area-inset-top)",
          paddingRight: "max(0.85rem, env(safe-area-inset-right))",
          paddingLeft: "max(0.85rem, env(safe-area-inset-left))",
        }}
        className="w-full min-h-[36px] sm:min-h-[44px] land-short:min-h-[34px] bg-[#160E09]/92 border-b border-[#F59E0B]/30 flex items-center justify-end py-1"
      >
        <button
          type="button"
          onClick={handleSkip}
          className="pointer-events-auto ui-keycap inline-flex items-center gap-1.5 min-h-[30px] sm:min-h-[34px] px-3 py-1 rounded-[7px] bg-[#FAF3E3] hover:bg-[#FFF7ED] text-[#2D1A0E] border border-[#3B2314]/80 font-sans text-[11px] font-bold uppercase tracking-wide cursor-pointer transition-colors"
          aria-label="Lewati animasi pembuka"
        >
          <span>Lewati</span>
          <RpgSkipIcon size={13} className="text-[#E86A17]" />
        </button>
      </div>

      {/* Bottom cinematic letterbox bar */}
      <div
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        className="w-full min-h-[34px] sm:min-h-[44px] land-short:min-h-[30px] bg-[#160E09]/92 border-t border-[#F59E0B]/30"
      />
    </div>
  );
};
