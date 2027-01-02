import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type * as THREE from "three";
import {
  HALF_WORLD,
  ISLAND_RADIUS,
  WORLD_SIZE,
  grassPatchFactor,
  groundHeightAt,
  isInCanalOrPond,
  isOnCobblePath,
  isOnTrail,
} from "../../../engine/world/mapTerrain";
import { soundEffects } from "../../../engine/audio/soundEffects";
import {
  RpgBenchIcon,
  RpgCampfireIcon,
  RpgCloseIcon,
  RpgFishIcon,
  RpgFootprintsIcon,
  RpgPickaxeIcon,
  RpgQuestScrollIcon,
  RpgShopIcon,
  RpgSleepIcon,
  RpgSproutIcon,
} from "../../ui/JuroRpgIcons";
import { clientPointToWorld, getMapLandmarkPins } from "./miniMapUtils";
import type { PartnerPetState } from "../../../types/caregiver";
import { triggerHaptic } from "../../../utils/haptics";

const LandmarkPinSvg: React.FC<{ id: string }> = ({ id }) => {
  switch (id) {
    case "tunnel":
      return <RpgPickaxeIcon size={15} />;
    case "lounge":
      return <RpgSleepIcon size={15} />;
    case "cafe":
      return <RpgShopIcon size={15} />;
    case "fishing_pier":
      return <RpgFishIcon size={15} />;
    case "overlook":
      return <RpgBenchIcon size={15} />;
    case "campfire":
      return <RpgCampfireIcon size={15} />;
    case "farm":
      return <RpgSproutIcon size={15} />;
    case "notice_board":
      return <RpgQuestScrollIcon size={15} />;
    case "trampoline":
      return (
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" className="shrink-0">
          <path
            d="M4 12 C4 6.5 20 6.5 20 12 Z"
            fill="#ef4444"
            stroke="#18181b"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="9.5" cy="9.5" r="1.4" fill="#fdfbf7" />
          <circle cx="14.5" cy="9.5" r="1.4" fill="#fdfbf7" />
          <rect
            x="9.5"
            y="12"
            width="5"
            height="7"
            rx="1"
            fill="#fef3c7"
            stroke="#18181b"
            strokeWidth="2"
          />
        </svg>
      );
    default:
      return <RpgFootprintsIcon size={14} />;
  }
};

export interface MiniMapProps {
  playerX: number;
  playerZ: number;
  yaw?: number;
  isPaused?: boolean;
  juroWorldPosRef?: React.RefObject<THREE.Vector3>;
  juroYawRef?: React.RefObject<number>;
  partnerPet?: PartnerPetState | null;
  onNavigateToPoint?: (point: { x: number; z: number }) => void;
  onActivateLandmarkPin?: (pinId: string, target: { x: number; z: number }) => void;
}

const MINI_PX = 144;
const EXPANDED_PX = 320;
const BASE_RES = 72;
const MIN_POLL_MS =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(pointer: coarse)").matches
    ? 200
    : 100;
const MOVE_THRESHOLD_SQ = 0.12 * 0.12;
const YAW_THRESHOLD = 0.04;
const COLLAPSE_ANIM_MS = 180;

function drawMapFrame(
  canvas: HTMLCanvasElement | null,
  base: HTMLCanvasElement | null,
  pxSize: number,
  curX: number,
  curZ: number,
  curYaw: number,
  target: { x: number; z: number; until: number } | null
) {
  if (!canvas || !base) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const toPx = (val: number) => ((val + HALF_WORLD) / WORLD_SIZE) * pxSize;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0, pxSize, pxSize);

  if (target && Date.now() < target.until) {
    const tx = toPx(target.x);
    const tz = toPx(target.z);
    const radiusScale = pxSize / MINI_PX;
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = Math.max(2.5, 3 * radiusScale);
    ctx.beginPath();
    ctx.arc(tx, tz, 4.8 * radiusScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = Math.max(1.5, 1.8 * radiusScale);
    ctx.beginPath();
    ctx.arc(tx, tz, 4.8 * radiusScale, 0, Math.PI * 2);
    ctx.stroke();
  }

  const px = toPx(curX);
  const pz = toPx(curZ);
  const arrowScale = pxSize / MINI_PX;
  ctx.save();
  ctx.translate(px, pz);
  ctx.rotate(-curYaw + Math.PI);

  ctx.fillStyle = "#2d3a2f";
  ctx.beginPath();
  ctx.moveTo(0, -6.5 * arrowScale);
  ctx.lineTo(5 * arrowScale, 5 * arrowScale);
  ctx.lineTo(0, 2.5 * arrowScale);
  ctx.lineTo(-5 * arrowScale, 5 * arrowScale);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#f28b42";
  ctx.beginPath();
  ctx.moveTo(0, -4.5 * arrowScale);
  ctx.lineTo(3.5 * arrowScale, 3.5 * arrowScale);
  ctx.lineTo(0, 1.5 * arrowScale);
  ctx.lineTo(-3.5 * arrowScale, 3.5 * arrowScale);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export const MiniMap: React.FC<MiniMapProps> = ({
  playerX,
  playerZ,
  yaw = 0,
  isPaused = false,
  juroWorldPosRef,
  juroYawRef,
  partnerPet = null,
  onNavigateToPoint,
  onActivateLandmarkPin,
}) => {
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const expandedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseTerrainRef = useRef<HTMLCanvasElement | null>(null);
  const clickedTargetRef = useRef<{ x: number; z: number; until: number } | null>(null);
  const forceRedrawRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);

  const [isExpanded, setIsExpanded] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const landmarkPins = useMemo(() => getMapLandmarkPins(), []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Pre-render static terrain, island outline, grid, and landmark dots once
  useEffect(() => {
    if (typeof document === "undefined") return;
    const terrainOff = document.createElement("canvas");
    terrainOff.width = BASE_RES;
    terrainOff.height = BASE_RES;
    const tCtx = terrainOff.getContext("2d");
    if (!tCtx) return;

    for (let gz = 0; gz < BASE_RES; gz++) {
      for (let gx = 0; gx < BASE_RES; gx++) {
        const wx = ((gx + 0.5) / BASE_RES) * WORLD_SIZE - HALF_WORLD;
        const wz = ((gz + 0.5) / BASE_RES) * WORLD_SIZE - HALF_WORLD;
        const radialDist = Math.hypot(wx, wz);

        if (radialDist > ISLAND_RADIUS) {
          tCtx.fillStyle = "#b8d6ea";
          tCtx.fillRect(gx, gz, 1, 1);
          continue;
        }

        if (isInCanalOrPond(wx, wz)) {
          tCtx.fillStyle = "#52b6f0";
        } else if (isOnTrail(wx, wz)) {
          tCtx.fillStyle = "#f2cb77";
        } else if (isOnCobblePath(wx, wz)) {
          tCtx.fillStyle = "#dfd3bd";
        } else if (radialDist > ISLAND_RADIUS - 2.6) {
          tCtx.fillStyle = "#589f39";
        } else {
          const patch = grassPatchFactor(wx, wz);
          const h = groundHeightAt(wx, wz);
          if (h > 1.7) tCtx.fillStyle = "#97d464";
          else if (patch > 0.35) tCtx.fillStyle = "#6db246";
          else tCtx.fillStyle = "#85c758";
        }
        tCtx.fillRect(gx, gz, 1, 1);
      }
    }

    const baked = document.createElement("canvas");
    baked.width = EXPANDED_PX;
    baked.height = EXPANDED_PX;
    const ctx = baked.getContext("2d");
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(terrainOff, 0, 0, EXPANDED_PX, EXPANDED_PX);

    // Circular island outline ring
    ctx.strokeStyle = "#3a4c38";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      EXPANDED_PX / 2,
      EXPANDED_PX / 2,
      (ISLAND_RADIUS / WORLD_SIZE) * EXPANDED_PX,
      0,
      Math.PI * 2
    );
    ctx.stroke();

    // Subtle soft grid lines (3x3 grid)
    ctx.strokeStyle = "rgba(58, 76, 56, 0.12)";
    ctx.lineWidth = 1.5;
    const step = EXPANDED_PX / 4;
    for (let p = step; p < EXPANDED_PX; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, EXPANDED_PX);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(EXPANDED_PX, p);
      ctx.stroke();
    }

    baseTerrainRef.current = baked;
    forceRedrawRef.current = true;
  }, []);

  // Throttled RAF loop (~20fps) updating compact & expanded map canvases
  useEffect(() => {
    if (isPaused && !isExpanded) return;

    let animId = 0;
    let lastX = Number.NaN;
    let lastZ = Number.NaN;
    let lastYaw = Number.NaN;
    let lastCheckAt = 0;
    let needsInitialDraw = true;

    const tick = (nowMs: number) => {
      if (needsInitialDraw || nowMs - lastCheckAt >= MIN_POLL_MS) {
        lastCheckAt = nowMs;
        const curX = juroWorldPosRef?.current ? juroWorldPosRef.current.x : playerX;
        const curZ = juroWorldPosRef?.current ? juroWorldPosRef.current.z : playerZ;
        const curYaw = juroYawRef?.current !== undefined ? juroYawRef.current : yaw;

        if (clickedTargetRef.current && Date.now() >= clickedTargetRef.current.until) {
          clickedTargetRef.current = null;
          forceRedrawRef.current = true;
        }

        const dx = curX - lastX;
        const dz = curZ - lastZ;
        const moved =
          needsInitialDraw ||
          forceRedrawRef.current ||
          dx * dx + dz * dz >= MOVE_THRESHOLD_SQ ||
          Math.abs(curYaw - lastYaw) >= YAW_THRESHOLD;

        if (moved) {
          drawMapFrame(
            miniCanvasRef.current,
            baseTerrainRef.current,
            MINI_PX,
            curX,
            curZ,
            curYaw,
            clickedTargetRef.current
          );
          if (isExpanded) {
            drawMapFrame(
              expandedCanvasRef.current,
              baseTerrainRef.current,
              EXPANDED_PX,
              curX,
              curZ,
              curYaw,
              clickedTargetRef.current
            );
          }
          lastX = curX;
          lastZ = curZ;
          lastYaw = curYaw;
          needsInitialDraw = false;
          forceRedrawRef.current = false;
        }
      }

      if (juroWorldPosRef || juroYawRef || isExpanded) {
        animId = requestAnimationFrame(tick);
      }
    };

    tick(0);

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [playerX, playerZ, yaw, isPaused, isExpanded, juroWorldPosRef, juroYawRef]);

  const collapseMap = useCallback((immediate = false) => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (immediate) {
      setIsClosing(false);
      setIsExpanded(false);
      return;
    }
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setIsClosing(false);
      setIsExpanded(false);
    }, COLLAPSE_ANIM_MS);
  }, []);

  const openExpandedMap = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    soundEffects.playPop();
    setIsClosing(false);
    setIsExpanded(true);
    forceRedrawRef.current = true;
  }, []);

  const navigateFromExpandedMap = useCallback(
    (target: { x: number; z: number }, pinId?: string) => {
      clickedTargetRef.current = {
        x: target.x,
        z: target.z,
        until: Date.now() + 2600,
      };
      forceRedrawRef.current = true;
      soundEffects.playClick();
      if (
        pinId &&
        onActivateLandmarkPin &&
        (pinId === "trampoline" ||
          pinId === "lounge" ||
          pinId === "overlook" ||
          pinId === "notice_board")
      ) {
        onActivateLandmarkPin(pinId, target);
      } else {
        onNavigateToPoint?.(target);
      }
      collapseMap(false);
    },
    [onNavigateToPoint, onActivateLandmarkPin, collapseMap]
  );

  // Close expanded map on Escape
  useEffect(() => {
    if (!isExpanded) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        collapseMap(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isExpanded, collapseMap]);

  const expandedModal =
    isExpanded && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Peta Lembah Interaktif"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => {
          soundEffects.playDismiss();
          collapseMap(false);
        }}
        className="fixed inset-0 z-[115] flex items-center justify-center p-2.5 sm:p-4 bg-charcoal/55 animate-fade-in select-none"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`ui-wood-shell w-full max-w-[376px] juro-expanded-map max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[12px] ${
            isClosing ? "animate-map-collapse" : "animate-map-expand"
          }`}
        >
          <div className="ui-wood-header px-3.5 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-[5px] bg-[#5B3618] border border-[#3E2411]/80 flex items-center justify-center shrink-0">
                <RpgFootprintsIcon size={14} className="text-[#FDE68A]" />
              </span>
              <h2 className="font-sans text-xs font-bold uppercase text-[#FFFBEB] tracking-wide truncate">
                Peta Lembah
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                collapseMap(false);
              }}
              aria-label="Tutup peta"
              className="rpg-slot w-7 h-7 rounded-[6px] bg-[#FDFBF7] dark:bg-[#09090B] border border-[#3E2411]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center text-[#3E2411] dark:text-white cursor-pointer"
            >
              <RpgCloseIcon size={13} />
            </button>
          </div>

          <div className="ui-parchment-well m-2 rounded-[10px] p-2.5 flex flex-col gap-2">
            <div className="relative w-full aspect-square rounded-[8px] border border-[#3E2411]/75 shadow-[inset_0_1px_0_rgba(24,24,27,0.18)] overflow-hidden bg-[#b8d6ea]">
              <canvas
                ref={expandedCanvasRef}
                width={EXPANDED_PX}
                height={EXPANDED_PX}
                onClick={(e) => {
                  if (!onNavigateToPoint) return;
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const target = clientPointToWorld(e.clientX, e.clientY, rect);
                  navigateFromExpandedMap(target);
                }}
                className={`w-full h-full block ${
                  onNavigateToPoint ? "cursor-crosshair" : "cursor-default"
                }`}
                aria-label="Peta besar, klik tujuan untuk menggerakkan Juro"
              />

              {/* Interactive SVG Landmark Pins */}
              {onNavigateToPoint &&
                landmarkPins.map((pin) => (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic("tap");
                      navigateFromExpandedMap(pin.target, pin.id);
                    }}
                    style={{
                      left: `${pin.leftPct}%`,
                      top: `${pin.topPct}%`,
                    }}
                    className="rpg-slot absolute -translate-x-1/2 -translate-y-1/2 w-6.5 h-6.5 sm:w-7 sm:h-7 rounded-[6px] bg-[#FDFBF7]/95 hover:bg-[#FFF5E9] hover:border-juro-orange text-charcoal border border-[#3E2411]/80 shadow-[0_1.5px_0_rgba(36,20,9,0.45)] flex items-center justify-center cursor-pointer hover:scale-110"
                    title={pin.label}
                    aria-label={pin.label}
                  >
                    <LandmarkPinSvg id={pin.id} />
                  </button>
                ))}

              {/* Partner Juro Pin (tap to walk toward partner in Pairing Mode) */}
              {onNavigateToPoint &&
                partnerPet?.isOnline &&
                partnerPet.position &&
                Number.isFinite(partnerPet.position.x) &&
                Number.isFinite(partnerPet.position.z) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic("confirm");
                      navigateFromExpandedMap({
                        x: partnerPet.position!.x,
                        z: partnerPet.position!.z,
                      });
                    }}
                    style={{
                      left: `${((partnerPet.position.x + HALF_WORLD) / WORLD_SIZE) * 100}%`,
                      top: `${((partnerPet.position.z + HALF_WORLD) / WORLD_SIZE) * 100}%`,
                    }}
                    title={`Hampiri ${partnerPet.ownerName || "Rekan"}`}
                    aria-label={`Hampiri ${partnerPet.ownerName || "Rekan"}`}
                    className="rpg-slot absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#FB7185] hover:bg-[#F43F5E] text-white border border-[#3E2411]/85 shadow-[0_1.5px_0_rgba(36,20,9,0.5)] flex items-center justify-center cursor-pointer hover:scale-110"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#FFFDF7]" aria-hidden="true" />
                  </button>
                )}
            </div>
          </div>
        </div>
      </div>
    );

  return (
    <>
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          openExpandedMap();
        }}
        title="Klik untuk memperbesar peta lembah"
        aria-label="Perbesar peta lembah"
        className="rpg-slot relative rounded-[9px] border border-[#3E2411]/80 dark:border-[#4A3728] bg-[#8B5A2B] dark:bg-[#231914] p-1 shadow-[0_2px_0_rgba(36,20,9,0.45)] dark:shadow-[0_2px_0_#000000] hover:border-juro-orange select-none pointer-events-auto cursor-pointer"
      >
        <div className="relative border border-[#3E2411]/70 dark:border-[#232328] rounded-[4px] overflow-hidden">
          <canvas
            ref={miniCanvasRef}
            width={MINI_PX}
            height={MINI_PX}
            className="w-[82px] h-[82px] sm:w-[90px] sm:h-[90px] juro-minimap-canvas block"
          />
          {/* Corner Radar Brackets */}
          <span aria-hidden="true" className="pointer-events-none absolute top-0.5 left-0.5 w-1.5 h-1.5 border-t border-l border-[#3E2411]/70" />
          <span aria-hidden="true" className="pointer-events-none absolute top-0.5 right-0.5 w-1.5 h-1.5 border-t border-r border-[#3E2411]/70" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-0.5 left-0.5 w-1.5 h-1.5 border-b border-l border-[#3E2411]/70" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-0.5 right-0.5 w-1.5 h-1.5 border-b border-r border-[#3E2411]/70" />
        </div>
      </button>

      {expandedModal &&
        (typeof document !== "undefined"
          ? createPortal(expandedModal, document.body)
          : expandedModal)}
    </>
  );
};
