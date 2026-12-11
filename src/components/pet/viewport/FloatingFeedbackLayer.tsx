import React, { useEffect, useState } from "react";
import {
  Coins,
  Droplets,
  Gem,
  Heart,
  Smile,
  Star,
  Sun,
  Utensils,
  Zap,
} from "lucide-react";
import {
  useFloatingFeedbackStore,
  type FloatingFeedbackItem,
} from "../../../stores/floatingFeedbackStore";

export interface FloatingFeedbackLayerProps {
  targetPosRef?: React.RefObject<{
    x: number;
    y: number;
    headY?: number;
    visible?: boolean;
  } | null>;
  containerRef?: React.RefObject<HTMLDivElement | null>;
}

export const FloatingFeedbackLayer: React.FC<FloatingFeedbackLayerProps> = ({
  targetPosRef,
}) => {
  const items = useFloatingFeedbackStore((s) => s.items);
  const hasItems = items.length > 0;
  const [juroPos, setJuroPos] = useState<{ x: number; y: number } | null>(null);

  // Track Juro's screen position only while feedback badges are actively displayed
  useEffect(() => {
    if (!hasItems) return;

    let animId = 0;
    let lastX = Number.NaN;
    let lastY = Number.NaN;

    const tick = () => {
      const cur = targetPosRef?.current;
      if (cur) {
        const nextX = Math.round(cur.x);
        const nextY = Math.round(cur.headY !== undefined ? cur.headY - 20 : cur.y - 40);
        if (
          Number.isNaN(lastX) ||
          Math.abs(nextX - lastX) >= 2 ||
          Math.abs(nextY - lastY) >= 2
        ) {
          lastX = nextX;
          lastY = nextY;
          setJuroPos({ x: nextX, y: nextY });
        }
      }
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [hasItems, targetPosRef]);

  if (!hasItems) return null;

  const defaultX = juroPos?.x ?? 200;
  const defaultY = juroPos?.y ?? 200;

  const renderIcon = (type?: FloatingFeedbackItem["iconType"]) => {
    const iconSize = 12;
    switch (type) {
      case "coin":
        return <Coins size={iconSize} className="text-amber-500 fill-amber-500 shrink-0" />;
      case "xp":
        return <Star size={iconSize} className="text-sky-500 fill-sky-500 shrink-0" />;
      case "heart":
        return <Heart size={iconSize} className="text-rose-500 fill-rose-500 shrink-0" />;
      case "happy":
        return <Smile size={iconSize} className="text-rose-500 shrink-0" />;
      case "clean":
        return <Droplets size={iconSize} className="text-sky-500 fill-sky-500 shrink-0" />;
      case "food":
        return <Utensils size={iconSize} className="text-amber-600 shrink-0" />;
      case "energy":
        return <Sun size={iconSize} className="text-amber-500 fill-amber-500 shrink-0" />;
      case "crystal":
        return <Gem size={iconSize} className="text-purple-500 fill-purple-500 shrink-0" />;
      default:
        return <Zap size={iconSize} className="text-amber-500 shrink-0" />;
    }
  };

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none select-none z-30 overflow-hidden"
    >
      <style>{`
        @keyframes floatRpgBadge {
          0% {
            opacity: 0;
            transform: translate(-50%, 4px) scale(0.72);
          }
          18% {
            opacity: 1;
            transform: translate(-50%, -16px) scale(1.12);
          }
          72% {
            opacity: 1;
            transform: translate(-50%, -36px) scale(1.0);
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -52px) scale(0.88);
          }
        }
      `}</style>

      {items.map((item, idx) => {
        // Slight stagger offset for multiple floaters
        const jitterX = ((idx * 27) % 36) - 18;
        const jitterY = -((idx * 14) % 28);
        const posX = (item.x ?? defaultX) + jitterX;
        const posY = (item.y ?? defaultY) + jitterY;

        return (
          <div
            key={item.id}
            style={{
              left: `${posX}px`,
              top: `${posY}px`,
              animation: "floatRpgBadge 1.3s cubic-bezier(0.2, 0.85, 0.3, 1) forwards",
            }}
            className={`
              absolute pointer-events-none select-none
              flex items-center gap-1.5 px-2 py-0.5 rounded-[4px]
              border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B]
              font-pixel text-[11px] font-bold uppercase leading-none whitespace-nowrap
              ${item.colorClass}
            `}
          >
            {renderIcon(item.iconType)}
            <span>{item.text}</span>
          </div>
        );
      })}
    </div>
  );
};
