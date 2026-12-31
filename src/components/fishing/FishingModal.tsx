import React from "react";
import { RpgCloseIcon, RpgFishIcon } from "../ui/JuroRpgIcons";
import {
  CAST_MEDIUM_MIN,
  CAST_SWEET_MAX,
  CAST_SWEET_MIN,
  DEFAULT_QUICK_CAST_POWER,
  getCastZone,
  isCastOvercast,
  isCastSweetSpot,
} from "../../engine/fishing/fishingPhysics";
import { FishIllustration } from "./FishIllustration";
import { FishingBobberSvg, TreasureChestSvg } from "./FishingStageArt";
import { FishingCaughtCard, FishingMissedCard } from "./FishingResultCards";
import { TAP_DRAG_THRESHOLD_PX, useFishingMinigame } from "./useFishingMinigame";

export { TAP_DRAG_THRESHOLD_PX };

interface FishingModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDockMode?: boolean;
}

/**
 * Interactive Stardew Valley-style river fishing HUD overlay with:
 * 1) Hold-and-release Cast Power Gauge (or quick tap for medium cast)
 * 2) Nibble ripples & radial Bite reaction ring
 * 3) Reeling tension bar + optional bonus Treasure Chest + Perfect catch
 */
export const FishingModal: React.FC<FishingModalProps> = ({
  isOpen,
  onClose,
  isDockMode = true,
}) => {
  if (!isOpen) return null;
  return <FishingOverlayContent onClose={onClose} isDockMode={isDockMode} />;
};

const FishingOverlayContent: React.FC<{ onClose: () => void; isDockMode: boolean }> = ({
  onClose,
  isDockMode,
}) => {
  const {
    stage,
    stageRef,
    castPower,
    nibbleActive,
    biteRemainingRatio,
    activeFish,
    caughtWeight,
    isNewRecord,
    lastRewards,
    soldCurrentCatch,
    unlockedRewardSkinName,
    missReason,
    reelAngleDeg,
    treasureNotice,
    simView,
    isPressingRef,
    resetToReady,
    handleClose,
    launchCast,
    beginCastCharge,
    releaseCastCharge,
    handleSellCaughtFish,
  } = useFishingMinigame(onClose);

  const progressPct = Math.round(simView.progress * 100);
  const progressBarColor =
    progressPct >= 72
      ? "bg-[#4ADE80]"
      : progressPct >= 35
      ? "bg-[#FACC15]"
      : "bg-[#F97316]";

  const isLowTensionDanger = stage === "reeling" && progressPct < 24 && !simView.isCatching;
  const showTreasureChest =
    simView.hasTreasure && !simView.treasureCaptured && simView.elapsed >= simView.treasureDelaySec;
  const castZonePreview = getCastZone(castPower);
  const isCastSweet = stage === "charging" && isCastSweetSpot(castPower);
  const isCastOver = stage === "charging" && isCastOvercast(castPower);
  const castPowerPct = stage === "charging" ? Math.round(castPower * 100) : 0;

  const bottomAnchorClass = isDockMode
    ? "bottom-[86px] sm:bottom-[104px] juro-dock-offset"
    : "bottom-5 sm:bottom-7";

  return (
    <div
      className="absolute inset-0 z-40 pointer-events-none select-none"
      data-testid="fishing-overlay"
      data-fishing-stage={stage}
    >
      {/* STAGE: READY & CHARGING — Direct Interactive Bobber & Cast Gauge Stage */}
      {(stage === "ready" || stage === "charging") && (
        <div
          className={`pointer-events-auto absolute ${bottomAnchorClass} left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[228px]`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="relative rounded-[10px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/75 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,0_2.5px_0_rgba(36,20,9,0.42)] p-2.5 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="absolute top-2 right-2 z-20 w-6 h-6 rounded-[6px] border border-[#3B2314]/45 hover:border-[#3B2314] bg-[#EFE4CE] text-[#3B2314] inline-flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Tutup dermaga"
              title="Tutup"
            >
              <RpgCloseIcon size={12} />
            </button>

            <button
              type="button"
              aria-label="Lempar Kail"
              title="Tahan lalu lepas untuk melempar kail"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (e.pointerType === "mouse" && e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // synthetic pointer events without active pointerId
                }
                beginCastCharge("pointer", e.pointerId);
              }}
              onPointerUp={(e) => {
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // ignore if not captured
                }
                releaseCastCharge("pointer", e.pointerId);
              }}
              onPointerCancel={(e) => {
                releaseCastCharge("pointer", e.pointerId);
              }}
              onClick={(e) => {
                if (e.detail === 0 && stageRef.current === "ready") {
                  launchCast(DEFAULT_QUICK_CAST_POWER);
                }
              }}
              className={`console-btn-bevel touch-none select-none w-full pt-2 pb-2.5 px-3 rounded-[8px] border flex flex-col items-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange ${
                stage === "charging"
                  ? isCastSweet
                    ? "bg-[#EAF7EF] dark:bg-[#132219] border-[#267347]"
                    : isCastOver
                    ? "bg-[#FDECEC] dark:bg-[#261415] border-[#C83E43]"
                    : "bg-[#FFF3DE] dark:bg-[#241B12] border-[#D85E10]"
                  : "bg-[#EFE4CE] hover:bg-[#FFF3DE] dark:bg-[#141210] border-[#3B2314]/65"
              }`}
            >
              <div
                className={`w-11 h-11 rounded-full border flex items-center justify-center transition-transform ${
                  stage === "charging"
                    ? "scale-105 bg-[#2473A8] text-white border-[#3B2314]/80"
                    : "bg-[#E86A17] text-white border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)]"
                }`}
              >
                <RpgFishIcon size={20} />
              </div>

              {/* Cast Depth Power Meter */}
              <div
                role="progressbar"
                aria-label="Kekuatan lemparan kail"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={castPowerPct}
                data-testid="fishing-cast-meter"
                data-cast-zone={stage === "charging" ? castZonePreview : "idle"}
                data-cast-sweet={isCastSweet ? "true" : "false"}
                className="relative h-3.5 w-full rounded-[4px] bg-[#E2D4B8] dark:bg-[#141210] border border-[#3B2314]/75 overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-[1.5px] bg-[#3A2B20]/25 dark:bg-white/20 z-10 pointer-events-none"
                  style={{ left: `${CAST_MEDIUM_MIN * 100}%` }}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 right-0 bg-[#C84B50]/30 pointer-events-none"
                  style={{ width: `${(1 - CAST_SWEET_MAX) * 100}%` }}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 bg-[#48A878]/40 pointer-events-none"
                  style={{
                    left: `${CAST_SWEET_MIN * 100}%`,
                    width: `${(CAST_SWEET_MAX - CAST_SWEET_MIN) * 100}%`,
                  }}
                />
                <div
                  style={{ transform: `scaleX(${stage === "charging" ? castPower : 0})` }}
                  className={`h-full w-full origin-left ${
                    isCastSweet
                      ? "bg-[#2F855A]"
                      : isCastOver
                      ? "bg-[#C84B50]"
                      : "bg-[#E0702B]"
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 border-x border-[#1E6040] dark:border-emerald-300 z-20 pointer-events-none"
                  style={{
                    left: `${CAST_SWEET_MIN * 100}%`,
                    width: `${(CAST_SWEET_MAX - CAST_SWEET_MIN) * 100}%`,
                  }}
                />
                {stage === "charging" && (
                  <div
                    aria-hidden="true"
                    style={{ left: `clamp(2px, calc(${castPower * 100}% - 2px), calc(100% - 4px))` }}
                    className="absolute top-0 bottom-0 w-1 bg-[#FCFAF6] border-x border-[#3A2B20]/70 z-30 pointer-events-none"
                  />
                )}
              </div>
            </button>
          </div>
        </div>
      )}

      {/* STAGE: WAITING & BITE ("!") — Pure visual bobber & splash cues */}
      {(stage === "waiting" || stage === "bite") && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center select-none px-4">
          <div className="h-11 mb-1 flex items-end justify-center">
            {stage === "bite" && (
              <div className="px-4 py-1 rounded-[9px] bg-[#F2C94C] border-2 border-[#3B2314] shadow-[0_3px_0_#241409] animate-bounce">
                <span className="font-sans text-2xl font-extrabold text-[#2E241D] leading-none block">
                  !
                </span>
              </div>
            )}
          </div>

          <FishingBobberSvg
            stage={stage}
            nibbleActive={nibbleActive}
            biteRemainingRatio={biteRemainingRatio}
          />
        </div>
      )}

      {/* STAGE: REELING — Stardew Tackle HUD + Bonus Treasure Chest */}
      {stage === "reeling" && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            isPressingRef.current = true;
          }}
          onPointerUp={() => {
            isPressingRef.current = false;
          }}
          onPointerCancel={() => {
            isPressingRef.current = false;
          }}
          onPointerLeave={() => {
            isPressingRef.current = false;
          }}
          className="pointer-events-auto absolute inset-0 touch-none flex flex-col items-center justify-center cursor-pointer select-none px-4"
        >
          <div className="h-6 mb-1.5 flex items-center justify-center pointer-events-none">
            {treasureNotice && (
              <span className="font-sans text-xs font-extrabold uppercase text-[#FEF08A] drop-shadow-[0_2px_0_#18181B]">
                Peti Harta Didapat!
              </span>
            )}
          </div>

          <div
            className={`relative flex items-end gap-1.5 p-2 rounded-[10px] bg-[#DFC397] border border-[#6C492B] shadow-[0_8px_20px_-8px_rgba(46,36,29,0.34),0_2px_0_rgba(78,47,20,0.42)] transition-transform duration-75 ${
              isLowTensionDanger ? "translate-x-[2px]" : ""
            }`}
          >
            {/* Left Rod & Spinning Reel Column */}
            <div className="relative w-7 h-[245px] sm:h-[280px] juro-fishing-rod flex flex-col items-center justify-end pb-1">
              <div className="relative w-1.5 flex-1 bg-gradient-to-r from-[#525866] to-[#94A3B8] border border-[#18181B] rounded-t-sm">
                {[16, 48, 86, 128, 170].map((topPx) => (
                  <span
                    key={topPx}
                    style={{ top: `${topPx}px` }}
                    className="absolute left-1.5 w-2 h-1 bg-[#334155] border border-[#18181B]"
                  />
                ))}
              </div>
              <div className="w-3 h-10 bg-[#A16227] border border-[#3E240B] rounded-b-[2px]" />
              <div
                style={{ transform: `rotate(${reelAngleDeg}deg)` }}
                className="absolute bottom-7 -left-1 w-6 h-6 rounded-full bg-[#C48234] border border-[#3E240B] flex items-center justify-center shadow-sm"
              >
                <div className="w-4 h-1 bg-[#4E2F14] rounded-full" />
              </div>
            </div>

            {/* Center Bamboo Water Tube */}
            <div className="relative p-1.5 rounded-[4px] bg-[#C28640] border border-[#4E2F14] shadow-inner">
              <div className="relative w-13 h-[232px] sm:h-[268px] juro-fishing-tube rounded-[2px] border border-[#3E240B] bg-gradient-to-b from-[#6DB8F2] via-[#3A84D6] to-[#1D4E89] overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-20 bg-[repeating-linear-gradient(0deg,transparent,transparent_18px,#E0F2FE_18px,#E0F2FE_20px)]"
                />

                {/* Green Catch Bar */}
                <div
                  style={{
                    bottom: `${simView.barBottom * 100}%`,
                    height: `${simView.barHeight * 100}%`,
                  }}
                  className={`absolute left-0.5 right-0.5 rounded-[2px] border-2 transition-colors duration-75 ${
                    simView.isCatching
                      ? simView.isPerfect
                        ? "bg-[#76EE34] border-[#FEF08A] shadow-[inset_0_0_6px_rgba(255,255,255,0.7)]"
                        : "bg-[#76EE34] border-[#1A5311] shadow-[inset_0_0_6px_rgba(255,255,255,0.6)]"
                      : simView.isOverTreasure
                      ? "bg-[#FACC15]/90 border-[#78350F]"
                      : "bg-[#43B829]/75 border-[#1A5311]"
                  }`}
                />

                {/* Optional Bonus Treasure Chest + Capture Fill Gauge */}
                {showTreasureChest && (
                  <div
                    style={{
                      bottom: `calc(${simView.treasureY * 100}% - 13px)`,
                    }}
                    className="absolute left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-0.5"
                  >
                    <TreasureChestSvg
                      size={22}
                      captured={simView.isOverTreasure}
                      className="drop-shadow-[0_1px_0_rgba(0,0,0,0.6)]"
                    />
                    <div className="w-8 h-1.5 bg-[#18181B] p-[1px] rounded-[1px]">
                      <div
                        style={{ transform: `scaleX(${simView.treasureProgress})` }}
                        className="h-full w-full origin-left bg-[#FACC15]"
                      />
                    </div>
                  </div>
                )}

                {/* Fish Sprite with Directional Tilt & Surge Bubbles */}
                <div
                  style={{
                    bottom: `calc(${simView.fishY * 100}% - 14px)`,
                    transform: `translateX(-50%) rotate(${simView.fishDirection > 0 ? -12 : 12}deg)`,
                  }}
                  className="absolute left-1/2 pointer-events-none drop-shadow-[0_1px_0_rgba(0,0,0,0.45)] transition-transform duration-75"
                >
                  <FishIllustration fishId={activeFish.id} size={28} mysteryHidden />
                </div>

                {simView.fishSurging && (
                  <span
                    aria-hidden="true"
                    style={{ bottom: `calc(${simView.fishY * 100}% - 18px)` }}
                    className="absolute left-2.5 w-1.5 h-1.5 rounded-full bg-[#E0F2FE]/85 pointer-events-none"
                  />
                )}
              </div>
            </div>

            {/* Right Catch Tension Progress Bar */}
            <div className="relative w-4 h-[245px] sm:h-[280px] juro-fishing-rod p-0.5 rounded-[3px] bg-[#A56C30] border border-[#4E2F14] flex flex-col justify-end">
              <div className="w-full h-full bg-[#3A200D] rounded-[1px] overflow-hidden flex flex-col justify-end">
                <div
                  style={{ height: `${progressPct}%` }}
                  className={`w-full transition-colors duration-100 ${progressBarColor}`}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {stage === "caught" && (
        <FishingCaughtCard
          activeFish={activeFish}
          caughtWeight={caughtWeight}
          isNewRecord={isNewRecord}
          lastRewards={lastRewards}
          soldCurrentCatch={soldCurrentCatch}
          unlockedRewardSkinName={unlockedRewardSkinName}
          onFishAgain={resetToReady}
          onSellFish={handleSellCaughtFish}
          onClose={handleClose}
        />
      )}

      {stage === "missed" && (
        <FishingMissedCard
          missReason={missReason}
          onRetry={resetToReady}
          onClose={handleClose}
        />
      )}
    </div>
  );
};
