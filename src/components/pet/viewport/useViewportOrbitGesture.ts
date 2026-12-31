import { useCallback, useEffect, useRef } from "react";
import type React from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

interface UseViewportOrbitGestureParams {
  containerRef: React.RefObject<HTMLDivElement | null>;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  onDismissMenusOnDrag: () => void;
}

/**
 * Tracks pointer drag & OrbitControls gestures so camera orbit/zoom never
 * accidentally triggers pet clicks or leaves 3D landmark menus floating.
 */
export function useViewportOrbitGesture({
  containerRef,
  controlsRef,
  onDismissMenusOnDrag,
}: UseViewportOrbitGestureParams) {
  const isCameraDraggingRef = useRef(false);
  const cameraDragEndTimeRef = useRef(0);
  const isUserOrbitGestureRef = useRef(false);
  const didOrbitMoveRef = useRef(false);
  const orbitStartCamDistRef = useRef(0);
  const pointerGestureRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    maxDist: number;
    isTouch: boolean;
    dragged: boolean;
  } | null>(null);
  const onDismissMenusOnDragRef = useRef(onDismissMenusOnDrag);

  useEffect(() => {
    onDismissMenusOnDragRef.current = onDismissMenusOnDrag;
  }, [onDismissMenusOnDrag]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    // Listen on parent container (which also wraps the persistent WebGL canvas) when available
    const downTarget: EventTarget = el.parentElement?.parentElement ?? el;

    const onDown = (e: Event) => {
      const pe = e as PointerEvent;
      const targetEl = pe.target instanceof Element ? pe.target : null;
      if (targetEl?.closest("[data-juro-analog='true']")) {
        return;
      }
      if (pointerGestureRef.current !== null) return;
      pointerGestureRef.current = {
        pointerId: pe.pointerId,
        x: pe.clientX,
        y: pe.clientY,
        maxDist: 0,
        isTouch: pe.pointerType === "touch",
        dragged: false,
      };
      isCameraDraggingRef.current = false;
    };

    const onMove = (e: PointerEvent) => {
      const g = pointerGestureRef.current;
      if (!g || e.pointerId !== g.pointerId) return;
      const dist = Math.hypot(e.clientX - g.x, e.clientY - g.y);
      if (dist > g.maxDist) g.maxDist = dist;
      const threshold = g.isTouch ? 22 : 12;
      if (!g.dragged && g.maxDist > threshold) {
        g.dragged = true;
        didOrbitMoveRef.current = true;
        isCameraDraggingRef.current = true;
        cameraDragEndTimeRef.current = Date.now();
        onDismissMenusOnDragRef.current();
      }
    };

    const onUp = (e: PointerEvent) => {
      const g = pointerGestureRef.current;
      if (g && e.pointerId !== g.pointerId) return;
      if (g?.dragged || didOrbitMoveRef.current) {
        cameraDragEndTimeRef.current = Date.now();
      }
      pointerGestureRef.current = null;
      isCameraDraggingRef.current = false;
    };

    downTarget.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });

    return () => {
      downTarget.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [containerRef]);

  const handleOrbitStart = useCallback(() => {
    const controls = controlsRef.current;
    isUserOrbitGestureRef.current = true;
    didOrbitMoveRef.current = false;
    if (controls && controls.object && controls.target) {
      orbitStartCamDistRef.current = controls.object.position.distanceTo(controls.target);
    }
  }, [controlsRef]);

  const handleOrbitChange = useCallback(() => {
    if (!isUserOrbitGestureRef.current) return;
    const controls = controlsRef.current;
    if (!controls || !controls.object || !controls.target) return;

    const currDist = controls.object.position.distanceTo(controls.target);
    const zoomChanged = Math.abs(currDist - orbitStartCamDistRef.current) > 0.45;
    const pointerDragged = pointerGestureRef.current?.dragged ?? false;

    if (pointerDragged || zoomChanged) {
      didOrbitMoveRef.current = true;
      isCameraDraggingRef.current = true;
      cameraDragEndTimeRef.current = Date.now();
      onDismissMenusOnDragRef.current();
    }
  }, [controlsRef]);

  const handleOrbitEnd = useCallback(() => {
    if (didOrbitMoveRef.current) {
      cameraDragEndTimeRef.current = Date.now();
    }
    isUserOrbitGestureRef.current = false;
    isCameraDraggingRef.current = false;
    didOrbitMoveRef.current = false;
  }, []);

  const isCameraDragActive = useCallback(() => {
    return (
      isCameraDraggingRef.current ||
      Boolean(pointerGestureRef.current?.dragged) ||
      Date.now() - cameraDragEndTimeRef.current < 160
    );
  }, []);

  return {
    isCameraDraggingRef,
    cameraDragEndTimeRef,
    pointerGestureRef,
    isCameraDragActive,
    handleOrbitStart,
    handleOrbitChange,
    handleOrbitEnd,
  };
}
