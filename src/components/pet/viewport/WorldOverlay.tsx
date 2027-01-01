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
  const lastMotionRef = useRef({
    cx: Number.NaN,
    cy: Number.NaN,
    cz: Number.NaN,
    qx: Number.NaN,
    qy: Number.NaN,
    wx: Number.NaN,
    wy: Number.NaN,
    wz: Number.NaN,
    w: 0,
    h: 0,
  });

  useEffect(() => {
    upsertWorldOverlay(overlayId, zIndex, children);
    lastMotionRef.current.w = 0;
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
    const m = lastMotionRef.current;
    if (
      entry.lastX !== -9999 &&
      m.w === state.size.width &&
      m.h === state.size.height &&
      Math.abs(cam.position.x - m.cx) < 0.001 &&
      Math.abs(cam.position.y - m.cy) < 0.001 &&
      Math.abs(cam.position.z - m.cz) < 0.001 &&
      Math.abs(cam.quaternion.x - m.qx) < 0.0002 &&
      Math.abs(cam.quaternion.y - m.qy) < 0.0002 &&
      Math.abs(_worldPos.x - m.wx) < 0.001 &&
      Math.abs(_worldPos.y - m.wy) < 0.001 &&
      Math.abs(_worldPos.z - m.wz) < 0.001
    ) {
      return;
    }
    m.cx = cam.position.x;
    m.cy = cam.position.y;
    m.cz = cam.position.z;
    m.qx = cam.quaternion.x;
    m.qy = cam.quaternion.y;
    m.wx = _worldPos.x;
    m.wy = _worldPos.y;
    m.wz = _worldPos.z;
    m.w = state.size.width;
    m.h = state.size.height;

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

    const desiredVisibility = inBounds ? "visible" : "hidden";
    if (
      inBounds !== entry.lastVisible ||
      domEl.style.visibility !== desiredVisibility ||
      Math.abs(sx - entry.lastX) > 0.5 ||
      Math.abs(sy - entry.lastY) > 0.5
    ) {
      domEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      domEl.style.visibility = desiredVisibility;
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
            willChange: "transform",
          }}
        >
          {entry.content}
        </div>
      ))}
    </>
  );
};
