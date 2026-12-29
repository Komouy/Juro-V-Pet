import React, { useEffect, useRef } from "react";
import type * as THREE from "three";
import {
  HALF_WORLD,
  ISLAND_RADIUS,
  JURO_FARM_POS,
  JURO_TRAMPOLINE_POS,
  LANDMARKS,
  WORLD_SIZE,
  grassPatchFactor,
  groundHeightAt,
  isInCanalOrPond,
  isOnCobblePath,
  isOnTrail,
} from "../../../engine/world/mapTerrain";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { clientPointToWorld } from "./miniMapUtils";

export interface MiniMapProps {
  playerX: number;
  playerZ: number;
  yaw?: number;
  isPaused?: boolean;
  juroWorldPosRef?: React.RefObject<THREE.Vector3>;
  juroYawRef?: React.RefObject<number>;
  onNavigateToPoint?: (point: { x: number; z: number }) => void;
}

const MAP_PX = 144;
const BASE_RES = 72;
const MIN_POLL_MS = 50;
const MOVE_THRESHOLD_SQ = 0.12 * 0.12;
const YAW_THRESHOLD = 0.04;

export const MiniMap: React.FC<MiniMapProps> = ({
  playerX,
  playerZ,
  yaw = 0,
  isPaused = false,
  juroWorldPosRef,
  juroYawRef,
  onNavigateToPoint,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseTerrainRef = useRef<HTMLCanvasElement | null>(null);
  const clickedTargetRef = useRef<{ x: number; z: number; until: number } | null>(null);
  const forceRedrawRef = useRef(false);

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
    baked.width = MAP_PX;
    baked.height = MAP_PX;
    const ctx = baked.getContext("2d");
    if (!ctx) return;

    const toPx = (val: number) => ((val + HALF_WORLD) / WORLD_SIZE) * MAP_PX;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(terrainOff, 0, 0, MAP_PX, MAP_PX);

    // Circular island outline ring
    ctx.strokeStyle = "#3a4c38";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(MAP_PX / 2, MAP_PX / 2, (ISLAND_RADIUS / WORLD_SIZE) * MAP_PX, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle soft grid lines (3x3 grid)
    ctx.strokeStyle = "rgba(58, 76, 56, 0.1)";
    ctx.lineWidth = 1;
    for (let p = 36; p < MAP_PX; p += 36) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, MAP_PX);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(MAP_PX, p);
      ctx.stroke();
    }

    // Storybook Landmarks
    for (const lm of LANDMARKS) {
      const lx = Math.round(toPx(lm.position.x));
      const lz = Math.round(toPx(lm.position.z));
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(lx, lz, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(lx, lz, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Interactive Mushroom Trampoline Marker
    const tx = Math.round(toPx(JURO_TRAMPOLINE_POS.x));
    const tz = Math.round(toPx(JURO_TRAMPOLINE_POS.z));
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(tx, tz, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.arc(tx, tz, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Kebun Lembah (3D Farm) Marker
    const fx = Math.round(toPx(JURO_FARM_POS.x));
    const fz = Math.round(toPx(JURO_FARM_POS.z));
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(fx, fz, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.arc(fx, fz, 2.5, 0, Math.PI * 2);
    ctx.fill();

    baseTerrainRef.current = baked;
  }, []);

  // Throttled RAF loop (~20fps) when live refs are active and viewport is not paused
  useEffect(() => {
    if (isPaused) return;

    const toPx = (val: number) => ((val + HALF_WORLD) / WORLD_SIZE) * MAP_PX;

    const drawOverlay = (curX: number, curZ: number, curYaw: number) => {
      const canvas = canvasRef.current;
      const base = baseTerrainRef.current;
      if (!canvas || !base) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(base, 0, 0, MAP_PX, MAP_PX);

      const target = clickedTargetRef.current;
      if (target && Date.now() < target.until) {
        const tx = toPx(target.x);
        const tz = toPx(target.z);
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tx, tz, 4.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#f97316";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(tx, tz, 4.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (target) {
        clickedTargetRef.current = null;
      }

      // Explorer / Juro Directional Chevron Arrow (dark outline with orange body)
      const px = toPx(curX);
      const pz = toPx(curZ);
      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(-curYaw + Math.PI);

      // Dark background chevron
      ctx.fillStyle = "#2d3a2f";
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();

      // Orange inner chevron
      ctx.fillStyle = "#f28b42";
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(3.5, 3.5);
      ctx.lineTo(0, 1.5);
      ctx.lineTo(-3.5, 3.5);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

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

        const dx = curX - lastX;
        const dz = curZ - lastZ;
        const moved =
          needsInitialDraw ||
          forceRedrawRef.current ||
          (clickedTargetRef.current !== null && Date.now() >= clickedTargetRef.current.until) ||
          dx * dx + dz * dz >= MOVE_THRESHOLD_SQ ||
          Math.abs(curYaw - lastYaw) >= YAW_THRESHOLD;

        if (moved) {
          drawOverlay(curX, curZ, curYaw);
          lastX = curX;
          lastZ = curZ;
          lastYaw = curYaw;
          needsInitialDraw = false;
          forceRedrawRef.current = false;
        }
      }

      if (juroWorldPosRef || juroYawRef) {
        animId = requestAnimationFrame(tick);
      }
    };

    tick(0);

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [playerX, playerZ, yaw, isPaused, juroWorldPosRef, juroYawRef]);

  return (
    <div className="relative rounded-[6px] border-2 border-charcoal dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#121216] p-1 shadow-[0_3px_0_#18181B] dark:shadow-[0_3px_0_#000000] select-none pointer-events-auto">
      <div className="relative border border-charcoal/40 dark:border-[#232328] rounded-[3px] overflow-hidden">
        <canvas
          ref={canvasRef}
          width={MAP_PX}
          height={MAP_PX}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            if (!onNavigateToPoint) return;
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            const target = clientPointToWorld(e.clientX, e.clientY, rect);
            clickedTargetRef.current = {
              x: target.x,
              z: target.z,
              until: Date.now() + 2600,
            };
            forceRedrawRef.current = true;
            soundEffects.playClick();
            onNavigateToPoint(target);
          }}
          className={`w-[76px] h-[76px] sm:w-[88px] sm:h-[88px] block ${
            onNavigateToPoint ? "cursor-pointer" : "cursor-default"
          }`}
          title={onNavigateToPoint ? "Klik peta untuk menggerakkan Juro" : "Peta lembah"}
          aria-label={onNavigateToPoint ? "Peta lembah, klik untuk menggerakkan Juro" : "Peta lembah"}
        />
        {/* Corner Radar Brackets */}
        <span aria-hidden="true" className="pointer-events-none absolute top-0.5 left-0.5 w-1.5 h-1.5 border-t-2 border-l-2 border-charcoal/60" />
        <span aria-hidden="true" className="pointer-events-none absolute top-0.5 right-0.5 w-1.5 h-1.5 border-t-2 border-r-2 border-charcoal/60" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-0.5 left-0.5 w-1.5 h-1.5 border-b-2 border-l-2 border-charcoal/60" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-0.5 right-0.5 w-1.5 h-1.5 border-b-2 border-r-2 border-charcoal/60" />
      </div>
      <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 font-sans text-[10px] font-bold text-charcoal bg-[#FDFBF7] border-2 border-charcoal px-1 rounded-[2px] leading-none">
        U
      </span>
    </div>
  );
};
