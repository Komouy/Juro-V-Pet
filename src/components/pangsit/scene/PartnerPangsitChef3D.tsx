import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getSkinById } from "../../../data/economyCatalog";
import {
  formatChefActivityLabel,
  type PangsitChefActivity,
} from "../../../domain/pangsit/pangsitCoopRules";
import type { PartnerPangsitChefState } from "../../../ports/pangsitSyncPort";
import { NOOP_RAYCAST } from "../../pet/environment/worldBuilderTypes";
import { WorldOverlay } from "../../pet/viewport/WorldOverlay";

interface StationAnchor {
  x: number;
  z: number;
  yaw: number;
}

const CHEF_STATION_ANCHORS: Record<PangsitChefActivity, StationAnchor> = {
  idle: { x: 2.1, z: 2.55, yaw: -2.45 },
  mixing: { x: -1.55, z: 2.38, yaw: Math.PI },
  wrapping: { x: -0.25, z: 2.38, yaw: Math.PI },
  cooking: { x: 1.35, z: 2.38, yaw: Math.PI },
  serving: { x: 0.45, z: 0.72, yaw: Math.PI },
};

interface SharedChefAssets {
  bodyGeo: THREE.SphereGeometry;
  pleatGeo: THREE.ConeGeometry;
  armGeo: THREE.SphereGeometry;
  eyeGeo: THREE.SphereGeometry;
  cheekGeo: THREE.SphereGeometry;
  hatBandGeo: THREE.CylinderGeometry;
  hatPuffGeo: THREE.SphereGeometry;
  shadowGeo: THREE.CircleGeometry;
  eyeMat: THREE.MeshBasicMaterial;
  cheekMat: THREE.MeshBasicMaterial;
  hatMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
}

let _sharedChefAssets: SharedChefAssets | null = null;

function getSharedChefAssets(): SharedChefAssets {
  if (_sharedChefAssets) return _sharedChefAssets;
  _sharedChefAssets = {
    bodyGeo: new THREE.SphereGeometry(0.46, 20, 16),
    pleatGeo: new THREE.ConeGeometry(0.16, 0.16, 8),
    armGeo: new THREE.SphereGeometry(0.115, 12, 10),
    eyeGeo: new THREE.SphereGeometry(0.048, 10, 8),
    cheekGeo: new THREE.SphereGeometry(0.052, 10, 8),
    hatBandGeo: new THREE.CylinderGeometry(0.24, 0.26, 0.18, 16),
    hatPuffGeo: new THREE.SphereGeometry(0.29, 16, 12),
    shadowGeo: new THREE.CircleGeometry(0.5, 18),
    eyeMat: new THREE.MeshBasicMaterial({ color: "#1E1410" }),
    cheekMat: new THREE.MeshBasicMaterial({
      color: "#F48B8B",
      transparent: true,
      opacity: 0.65,
    }),
    hatMat: new THREE.MeshStandardMaterial({
      color: "#FFFDF8",
      roughness: 0.85,
      metalness: 0.0,
    }),
    shadowMat: new THREE.MeshBasicMaterial({
      color: "#2D1A0E",
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  };
  return _sharedChefAssets;
}

const _skinMatCache = new Map<string, THREE.MeshStandardMaterial>();

function getPartnerChefBodyMaterial(skinId?: string): THREE.MeshStandardMaterial {
  const key = skinId || "classic-orange";
  const existing = _skinMatCache.get(key);
  if (existing) return existing;
  const skin = getSkinById(key);
  const mat = new THREE.MeshStandardMaterial({
    color: skin?.midColor || "#F6BA7E",
    roughness: 0.78,
    metalness: 0.0,
  });
  _skinMatCache.set(key, mat);
  return mat;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export interface PartnerPangsitChef3DProps {
  partnerChef: PartnerPangsitChefState | null;
  partnerSkinId?: string;
}

/**
 * 3D soft-clay Partner Juro Chef rendered inside Toko Pangsit during Pairing Mode.
 * Glides smoothly between kitchen stations matching the partner's live activity.
 */
export const PartnerPangsitChef3D: React.FC<PartnerPangsitChef3DProps> = React.memo(
  ({ partnerChef, partnerSkinId }) => {
    const rootRef = useRef<THREE.Group>(null);
    const bodyRef = useRef<THREE.Group>(null);
    const leftArmRef = useRef<THREE.Mesh>(null);
    const rightArmRef = useRef<THREE.Mesh>(null);

    const assets = useMemo(() => getSharedChefAssets(), []);
    const bodyMat = useMemo(
      () => getPartnerChefBodyMaterial(partnerSkinId),
      [partnerSkinId]
    );

    const activity: PangsitChefActivity = partnerChef?.activity ?? "idle";
    const targetAnchor = CHEF_STATION_ANCHORS[activity] ?? CHEF_STATION_ANCHORS.idle;

    useFrame((state, delta) => {
      if (!partnerChef || !rootRef.current || !bodyRef.current) return;
      const dt = Math.min(delta, 0.05);
      const t = state.clock.elapsedTime;
      const lerpF = 1 - Math.exp(-dt * 4.8);

      rootRef.current.position.x = THREE.MathUtils.lerp(
        rootRef.current.position.x,
        targetAnchor.x,
        lerpF
      );
      rootRef.current.position.z = THREE.MathUtils.lerp(
        rootRef.current.position.z,
        targetAnchor.z,
        lerpF
      );
      rootRef.current.rotation.y = dampAngle(
        rootRef.current.rotation.y,
        targetAnchor.yaw,
        6.5,
        dt
      );

      const isBusy = activity !== "idle";
      const bobSpeed = isBusy ? 7.5 : 2.6;
      const bobAmp = isBusy ? 0.045 : 0.022;
      bodyRef.current.position.y = 0.44 + Math.abs(Math.sin(t * bobSpeed)) * bobAmp;
      bodyRef.current.rotation.z = isBusy ? Math.sin(t * 5.2) * 0.06 : 0;

      if (leftArmRef.current && rightArmRef.current) {
        if (activity === "mixing" || activity === "cooking") {
          const stir = Math.sin(t * 10.5) * 0.09;
          leftArmRef.current.position.set(-0.46, 0.02 + stir, 0.16);
          rightArmRef.current.position.set(0.46, 0.02 - stir, 0.22 + stir * 0.5);
        } else if (activity === "wrapping") {
          const fold = Math.sin(t * 8.0) * 0.06;
          leftArmRef.current.position.set(-0.40 + fold, 0.02, 0.24);
          rightArmRef.current.position.set(0.40 - fold, 0.02, 0.24);
        } else if (activity === "serving") {
          const wave = Math.sin(t * 9.0) * 0.08;
          leftArmRef.current.position.set(-0.46, 0.04, 0.14);
          rightArmRef.current.position.set(0.46, 0.16 + wave, 0.18);
        } else {
          const idleSway = Math.sin(t * 2.4) * 0.02;
          leftArmRef.current.position.set(-0.46, -0.02 + idleSway, 0.06);
          rightArmRef.current.position.set(0.46, -0.02 - idleSway, 0.06);
        }
      }
    });

    if (!partnerChef || !partnerChef.inShop) return null;

    const activityLabel = formatChefActivityLabel(activity);

    return (
      <group
        ref={rootRef}
        name="PartnerPangsitChef3D"
        position={[targetAnchor.x, 0.01, targetAnchor.z]}
        rotation={[0, targetAnchor.yaw, 0]}
      >
        {/* Ground contact shadow */}
        <mesh
          geometry={assets.shadowGeo}
          material={assets.shadowMat}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.01, 0]}
          raycast={NOOP_RAYCAST}
          dispose={null}
        />

        {/* Animated dumpling chef body */}
        <group ref={bodyRef} position={[0, 0.44, 0]}>
          <mesh
            geometry={assets.bodyGeo}
            material={bodyMat}
            scale={[1.08, 0.92, 1.02]}
            raycast={NOOP_RAYCAST}
            dispose={null}
          />
          <mesh
            geometry={assets.pleatGeo}
            material={bodyMat}
            position={[0, 0.42, 0]}
            raycast={NOOP_RAYCAST}
            dispose={null}
          />

          {/* Eyes & rosy cheeks (no eyebrows per Juro visual rules) */}
          <mesh
            geometry={assets.eyeGeo}
            material={assets.eyeMat}
            position={[-0.16, 0.06, 0.42]}
            raycast={NOOP_RAYCAST}
            dispose={null}
          />
          <mesh
            geometry={assets.eyeGeo}
            material={assets.eyeMat}
            position={[0.16, 0.06, 0.42]}
            raycast={NOOP_RAYCAST}
            dispose={null}
          />
          <mesh
            geometry={assets.cheekGeo}
            material={assets.cheekMat}
            position={[-0.27, -0.02, 0.37]}
            scale={[1.2, 0.72, 0.5]}
            raycast={NOOP_RAYCAST}
            dispose={null}
          />
          <mesh
            geometry={assets.cheekGeo}
            material={assets.cheekMat}
            position={[0.27, -0.02, 0.37]}
            scale={[1.2, 0.72, 0.5]}
            raycast={NOOP_RAYCAST}
            dispose={null}
          />

          {/* Dumpling arms */}
          <mesh
            ref={leftArmRef}
            geometry={assets.armGeo}
            material={bodyMat}
            position={[-0.46, -0.02, 0.06]}
            raycast={NOOP_RAYCAST}
            dispose={null}
          />
          <mesh
            ref={rightArmRef}
            geometry={assets.armGeo}
            material={bodyMat}
            position={[0.46, -0.02, 0.06]}
            raycast={NOOP_RAYCAST}
            dispose={null}
          />

          {/* Soft-clay Chef Hat (Toque) */}
          <mesh
            geometry={assets.hatBandGeo}
            material={assets.hatMat}
            position={[0, 0.50, 0]}
            raycast={NOOP_RAYCAST}
            dispose={null}
          />
          <mesh
            geometry={assets.hatPuffGeo}
            material={assets.hatMat}
            position={[0, 0.70, 0]}
            scale={[1.1, 0.82, 1.05]}
            raycast={NOOP_RAYCAST}
            dispose={null}
          />
        </group>

        {/* Clean floating chef nameplate */}
        <WorldOverlay position={[0, 1.52, 0]} zIndex={25}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full bg-[#FAF3E3]/92 dark:bg-[#1C1917]/92 border border-[#3B2314]/65 px-2.5 py-0.5 text-[10px] font-black text-[#2D1A0E] dark:text-[#FAF3E3] shadow-[0_1.5px_0_rgba(36,20,9,0.35)]">
            {partnerChef.name} · {activityLabel}
          </div>
        </WorldOverlay>
      </group>
    );
  }
);
