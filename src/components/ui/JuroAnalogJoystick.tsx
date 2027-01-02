import React, { useCallback, useEffect, useRef, useState } from "react";
import { isTouchMobileDevice } from "../../utils/deviceInput";

export interface JuroAnalogJoystickProps {
  onMove: (x: number, y: number) => void;
  ariaLabel?: string;
  /** Default true (hanya perangkat mobile/touch). Set false untuk tampil di desktop juga. */
  mobileOnly?: boolean;
  /** Opsional: kelas posisi kustom untuk menggantikan posisi kiri-bawah bawaan. */
  positionClassName?: string;
  className?: string;
}

const DEFAULT_POSITION_CLASS =
  "left-[max(3.5rem,calc(env(safe-area-inset-left)+3rem))] bottom-[max(3.25rem,calc(env(safe-area-inset-bottom)+2.75rem))] land-short:left-[max(3.5rem,calc(env(safe-area-inset-left)+3rem))] land-short:bottom-[max(2.75rem,calc(env(safe-area-inset-bottom)+2.35rem))]";

/**
 * Shared warm translucent circular analog joystick with Juro's dumpling thumbstick emblem.
 * Emits normalized continuous 2D vectors (x, y) in [-1, 1] for smooth 360-degree / diagonal movement.
 */
export const JuroAnalogJoystick: React.FC<JuroAnalogJoystickProps> = ({
  onMove,
  ariaLabel = "Analog Jalan Juro",
  mobileOnly = true,
  positionClassName = DEFAULT_POSITION_CLASS,
  className = "",
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [isAnalogActive, setIsAnalogActive] = useState(false);
  const [isMobileTouch] = useState<boolean>(isTouchMobileDevice);
  const analogBaseRef = useRef<HTMLDivElement>(null);
  const analogPointerIdRef = useRef<number | null>(null);

  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  const resetAnalog = useCallback(() => {
    analogPointerIdRef.current = null;
    setIsAnalogActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMoveRef.current(0, 0);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleBlurOrHide = () => {
      if (analogPointerIdRef.current !== null) {
        resetAnalog();
      } else {
        onMoveRef.current(0, 0);
      }
    };
    const handleVisibility = () => {
      if (typeof document !== "undefined" && document.hidden) {
        handleBlurOrHide();
      }
    };
    window.addEventListener("blur", handleBlurOrHide);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("blur", handleBlurOrHide);
      document.removeEventListener("visibilitychange", handleVisibility);
      analogPointerIdRef.current = null;
      onMoveRef.current(0, 0);
    };
  }, [resetAnalog]);

  if (mobileOnly && !isMobileTouch) return null;

  const emitFromClient = (clientX: number, clientY: number) => {
    const base = analogBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxRadius = rect.width * 0.34;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxRadius);
    const angle = dist > 0.0001 ? Math.atan2(dy, dx) : 0;
    const ox = Math.cos(angle) * clampedDist;
    const oy = Math.sin(angle) * clampedDist;
    const normX = maxRadius > 0 ? ox / maxRadius : 0;
    const normY = maxRadius > 0 ? -oy / maxRadius : 0;

    setKnobOffset({ x: ox, y: oy });
    onMove(normX, normY);
  };

  return (
    <div
      ref={analogBaseRef}
      data-juro-analog="true"
      role="application"
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (analogPointerIdRef.current !== null) return;
        analogPointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setIsAnalogActive(true);
        emitFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (analogPointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        emitFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (analogPointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        resetAnalog();
      }}
      onPointerCancel={(e) => {
        if (analogPointerIdRef.current !== e.pointerId) return;
        resetAnalog();
      }}
      onLostPointerCapture={() => {
        if (analogPointerIdRef.current !== null) {
          resetAnalog();
        }
      }}
      className={`absolute ${positionClassName} z-20 pointer-events-auto w-28 h-28 land-short:w-26 land-short:h-26 rounded-full bg-[#FAF3E3]/38 backdrop-blur-[2px] border border-[#3B2314]/55 shadow-[inset_0_2px_6px_rgba(36,20,9,0.18)] flex items-center justify-center select-none touch-none cursor-grab active:cursor-grabbing ${className}`}
    >
      <div className="w-20 h-20 land-short:w-18 land-short:h-18 rounded-full border border-dashed border-[#3B2314]/25 pointer-events-none" />
      <div
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`absolute w-13 h-13 land-short:w-12 land-short:h-12 rounded-full border shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_0_rgba(36,20,9,0.38)] flex items-center justify-center pointer-events-none ${
          isAnalogActive
            ? "bg-[#FFF3DE] border-[#E86A17]"
            : "bg-[#FAF3E3]/92 border-[#3B2314]/65 transition-transform duration-150 ease-out"
        }`}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M5.5 14.2C5.2 9.8 7.8 7.2 10.1 5.8C11.1 5 12.9 5 13.9 5.8C16.2 7.2 18.8 9.8 18.5 14.2C18.2 16.8 15.6 18 12 18C8.4 18 5.8 16.8 5.5 14.2Z"
            fill="#FFFBEB"
            stroke="#3B2314"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M10.2 6.6C9.5 8.8 9.3 10.4 9.5 11.8M12 6.2V12M13.8 6.6C14.5 8.8 14.7 10.4 14.5 11.8"
            stroke="#D6B98C"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
};
