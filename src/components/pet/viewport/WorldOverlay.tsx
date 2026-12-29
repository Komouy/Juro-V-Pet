import React, { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  bindWorldOverlayDom,
  getWorldOverlayEntry,
  getWorldOverlaysSnapshot,
  removeWorldOverlay,
  subscribeWorldOverlays,
  upsertWorldOverlay,
} from "./worldOverlayStore";

const _worldPos = new THREE.Vector3();
const _camToObj = new THREE.Vector3();
const _camDir = new THREE.Vector3();

export interface WorldOverlayProps {
  id?: string;
  position: [number, number, number];
  zIndex?: number;
  children: React.ReactNode;
}

/**
 * Projects a 3D anchor position onto the 2D viewport and syncs its React DOM
 * content into WorldOverlayHost without creating nested React roots inside R3F.
 */
export const WorldOverlay: React.FC<WorldOverlayProps> = ({
  id,
  position,
  zIndex = 20,
  children,
}) => {
  const autoId = useId();
  const overlayId = id ?? autoId;
  const anchorRef = useRef<THREE.Group>(null);
  const lastMotionSigRef = useRef<string>("");

  useEffect(() => {
    upsertWorldOverlay(overlayId, zIndex, children);
    lastMotionSigRef.current = "";
  }, [overlayId, zIndex, children]);

  useEffect(() => {
    return () => {
      removeWorldOverlay(overlayId);
    };
  }, [overlayId]);

  useFrame((state) => {
    const entry = getWorldOverlayEntry(overlayId);
    const domEl = entry?.domEl;
    const anchor = anchorRef.current;
    if (!entry || !domEl || !anchor) return;

    anchor.getWorldPosition(_worldPos);
    const cam = state.camera;
    const sig = `${cam.position.x.toFixed(3)},${cam.position.y.toFixed(3)},${cam.position.z.toFixed(3)},${cam.quaternion.x.toFixed(4)},${cam.quaternion.y.toFixed(4)},${_worldPos.x.toFixed(3)},${_worldPos.y.toFixed(3)},${_worldPos.z.toFixed(3)},${state.size.width}x${state.size.height}`;
    if (sig === lastMotionSigRef.current && entry.lastX !== -9999) {
      return;
    }
    lastMotionSigRef.current = sig;

    _camToObj.copy(_worldPos).sub(cam.position);
    cam.getWorldDirection(_camDir);
    const inFront = _camToObj.dot(_camDir) > 0;

    _worldPos.project(cam);
    const sx = (_worldPos.x * 0.5 + 0.5) * state.size.width;
    const sy = (-_worldPos.y * 0.5 + 0.5) * state.size.height;
    const inBounds =
      inFront &&
      _worldPos.z >= -1 &&
      _worldPos.z <= 1 &&
      sx >= -160 &&
      sx <= state.size.width + 160 &&
      sy >= -120 &&
      sy <= state.size.height + 120;

    if (
      inBounds !== entry.lastVisible ||
      Math.abs(sx - entry.lastX) > 0.5 ||
      Math.abs(sy - entry.lastY) > 0.5
    ) {
      domEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      domEl.style.visibility = inBounds ? "visible" : "hidden";
      entry.lastX = sx;
      entry.lastY = sy;
      entry.lastVisible = inBounds;
    }
  });

  return <group ref={anchorRef} position={position} />;
};

/**
 * Renders all active 3D-projected WorldOverlay elements inside the standard
 * React DOM tree so React 19 StrictMode never hits nested root unmount races.
 */
export const WorldOverlayHost: React.FC = () => {
  const entries = useSyncExternalStore(
    subscribeWorldOverlays,
    getWorldOverlaysSnapshot,
    getWorldOverlaysSnapshot
  );

  return (
    <>
      {entries.map((entry) => (
        <div
          key={entry.id}
          ref={(el) => bindWorldOverlayDom(entry.id, el)}
          className="absolute top-0 left-0 pointer-events-none"
          style={{
            zIndex: entry.zIndex,
            visibility: "hidden",
            willChange: "transform",
          }}
        >
          {entry.content}
        </div>
      ))}
    </>
  );
};
