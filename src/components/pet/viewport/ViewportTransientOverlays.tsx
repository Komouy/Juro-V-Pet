import React, { useEffect, useRef } from "react";
import { ItemIllustration } from "../../items/ItemIllustration";
import type { JuroScreenTarget } from "../../../features/character/juroTypes";
import {
  getDraggedIllustrationId,
  type DragBubbleItem,
  type DragVisualState,
} from "./viewportConstants";

export const WorldLoadingOverlay: React.FC = () => (
  <div
    aria-live="polite"
    aria-label="Menyiapkan Lembah Juro"
    className="pointer-events-auto absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#F4EFE6]/95 backdrop-blur-[2px] transition-opacity duration-300"
  >
    <div className="flex flex-col items-center gap-3 px-6 py-5 rounded-[14px] bg-[#FAF3E3] border border-[#3B2314]/70 shadow-[inset_0_1px_0_#FFFFFF,0_3px_0_rgba(36,20,9,0.35)]">
      <svg
        viewBox="0 0 36 36"
        width={44}
        height={44}
        className="animate-bounce"
        aria-hidden="true"
      >
        <path
          d="M13 10.5 C14 7 16.5 6 18 7.6 C19.5 6 22 7 23 10.5"
          fill="#FFF3D6"
          stroke="#3B2314"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M6.5 22 C6.5 14.2 11.2 10 18 10 C24.8 10 29.5 14.2 29.5 22 C29.5 27.6 24.6 30 18 30 C11.4 30 6.5 27.6 6.5 22 Z"
          fill="#FFF7E6"
          stroke="#3B2314"
          strokeWidth="1.8"
        />
        <circle cx="13.8" cy="18.6" r="1.8" fill="#2D1A0E" />
        <circle cx="22.2" cy="18.6" r="1.8" fill="#2D1A0E" />
        <circle cx="13.2" cy="18" r="0.6" fill="#FFFFFF" />
        <circle cx="21.6" cy="18" r="0.6" fill="#FFFFFF" />
        <ellipse cx="11" cy="21.4" rx="2" ry="1.1" fill="#F43F5E" opacity="0.52" />
        <ellipse cx="25" cy="21.4" rx="2" ry="1.1" fill="#F43F5E" opacity="0.52" />
        <path
          d="M15.6 22.4 Q18 24.4 20.4 22.4"
          fill="none"
          stroke="#2D1A0E"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <div className="text-center space-y-1">
        <p className="font-sans text-xs font-extrabold text-[#2D1A0E] tracking-wide">
          Menyiapkan Lembah Juro
        </p>
        <div className="w-36 h-2 rounded-full bg-[#E2D4B8] border border-[#3B2314]/50 overflow-hidden p-[1px]">
          <div className="h-full w-2/3 rounded-full bg-[#E86A17] animate-pulse" />
        </div>
      </div>
    </div>
  </div>
);

interface DraggedItemGhostProps {
  dragVisual: DragVisualState | null;
  ghostRef: React.RefObject<HTMLDivElement | null>;
  juroScreenPosRef?: React.RefObject<JuroScreenTarget>;
}

export const DraggedItemGhost: React.FC<DraggedItemGhostProps> = ({
  dragVisual,
  ghostRef,
  juroScreenPosRef,
}) => {
  const dropRingRef = useRef<HTMLDivElement>(null);
  const isDragging = Boolean(dragVisual?.moved);

  useEffect(() => {
    if (!isDragging || !juroScreenPosRef) return;
    let rafId = 0;
    const syncRing = () => {
      const el = dropRingRef.current;
      const target = juroScreenPosRef.current;
      if (el && target) {
        const ringRadius = Math.max(44, Math.min(96, target.radiusPx * 0.78));
        el.style.left = `${target.x - ringRadius}px`;
        el.style.top = `${target.y - ringRadius}px`;
        el.style.width = `${ringRadius * 2}px`;
        el.style.height = `${ringRadius * 2}px`;
      }
      rafId = window.requestAnimationFrame(syncRing);
    };
    syncRing();
    return () => window.cancelAnimationFrame(rafId);
  }, [isDragging, juroScreenPosRef]);

  if (!dragVisual || !dragVisual.moved) return null;

  return (
    <>
      {juroScreenPosRef && (
        <div
          ref={dropRingRef}
          data-testid="juro-drop-zone"
          aria-hidden="true"
          className={`pointer-events-none absolute z-30 rounded-full border-[1.5px] border-dashed transition-colors duration-150 ${
            dragVisual.overJuro
              ? "border-[#E86A17] bg-[#FDE68A]/22 scale-105"
              : "border-[#FFFDF7]/80 bg-[#FFFDF7]/10 scale-100"
          }`}
        />
      )}
      <div
        ref={ghostRef}
        className="absolute top-0 left-0 z-40 pointer-events-none select-none will-change-transform"
      >
        <div
          className={`transition-transform duration-150 ${
            dragVisual.payload.kind === "bucket" && dragVisual.overJuro
              ? "-rotate-6 scale-115"
              : dragVisual.payload.kind === "soap" && dragVisual.overJuro
              ? "rotate-12 scale-110"
              : dragVisual.overJuro
              ? "scale-120"
              : "scale-105"
          }`}
        >
          <ItemIllustration
            id={getDraggedIllustrationId(dragVisual.payload)}
            size={60}
            className="drop-shadow-[3px_4px_0px_rgba(23,23,23,0.45)]"
          />
        </div>
      </div>
    </>
  );
};

interface SoapBubblesOverlayProps {
  bubbles: DragBubbleItem[];
  onPopBubble: (id: number) => void;
}

export const SoapBubblesOverlay: React.FC<SoapBubblesOverlayProps> = ({
  bubbles,
  onPopBubble,
}) => {
  if (bubbles.length === 0) return null;
  return (
    <>
      {bubbles.map((b) => (
        <div
          key={b.id}
          onClick={() => onPopBubble(b.id)}
          style={
            {
              left: `${b.x}px`,
              top: `${b.y}px`,
              width: `${b.size}px`,
              height: `${b.size}px`,
              "--bubble-dx": `${b.dx}px`,
            } as React.CSSProperties
          }
          className={`pointer-events-auto cursor-pointer absolute z-40 select-none will-change-transform ${
            b.popped ? "animate-soap-pop" : "animate-soap-bubble"
          }`}
        >
          <div className="relative w-full h-full rounded-full border border-white/80 bg-sky-200/45 shadow-sm">
            <div className="absolute top-[16%] left-[20%] w-[26%] h-[26%] rounded-full bg-white/90" />
            <div className="absolute bottom-[20%] right-[22%] w-[14%] h-[14%] rounded-full bg-pink-200/60" />
          </div>
        </div>
      ))}
    </>
  );
};
