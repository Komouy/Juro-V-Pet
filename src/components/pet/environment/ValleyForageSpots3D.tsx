import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { groundHeightAt } from "../../../engine/world/mapTerrain";
import type { ActiveForageSpot } from "../../../domain/world/foragingEngine";
import type { ForageKind } from "../../../data/foragingCatalog";
import type { GraphicsTier } from "../../../engine/world/graphicsProfile";

interface SharedForageAssets {
  hitSphereGeo: THREE.SphereGeometry;
  hitMat: THREE.MeshBasicMaterial;
  stemGeo: THREE.CylinderGeometry;
  capGeo: THREE.SphereGeometry;
  dotGeo: THREE.SphereGeometry;
  petalGeo: THREE.SphereGeometry;
  leafGeo: THREE.SphereGeometry;
  berryGeo: THREE.SphereGeometry;
  shellGeo: THREE.SphereGeometry;
  shadowGeo: THREE.CircleGeometry;
  shadowMat: THREE.MeshBasicMaterial;
  stemMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  dotMat: THREE.MeshStandardMaterial;
  petalMat: THREE.MeshStandardMaterial;
  centerMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
  berryMat: THREE.MeshStandardMaterial;
  shellMat: THREE.MeshStandardMaterial;
}

let _sharedAssets: SharedForageAssets | null = null;

function getSharedForageAssets(): SharedForageAssets {
  if (_sharedAssets) return _sharedAssets;
  _sharedAssets = {
    hitSphereGeo: new THREE.SphereGeometry(0.72, 10, 8),
    hitMat: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    stemGeo: new THREE.CylinderGeometry(0.11, 0.14, 0.28, 10),
    capGeo: new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    dotGeo: new THREE.SphereGeometry(0.042, 8, 6),
    petalGeo: new THREE.SphereGeometry(0.12, 10, 8),
    leafGeo: new THREE.SphereGeometry(0.16, 10, 8),
    berryGeo: new THREE.SphereGeometry(0.105, 10, 8),
    shellGeo: new THREE.SphereGeometry(0.22, 14, 10),
    shadowGeo: new THREE.CircleGeometry(0.32, 14),
    shadowMat: new THREE.MeshBasicMaterial({
      color: "#3B2314",
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
    stemMat: new THREE.MeshStandardMaterial({ color: "#F6E7D0", roughness: 0.88 }),
    capMat: new THREE.MeshStandardMaterial({ color: "#D96B43", roughness: 0.72 }),
    dotMat: new THREE.MeshStandardMaterial({ color: "#FFF8EC", roughness: 0.8 }),
    petalMat: new THREE.MeshStandardMaterial({ color: "#FFF9EE", roughness: 0.82 }),
    centerMat: new THREE.MeshStandardMaterial({ color: "#F5B841", roughness: 0.68 }),
    leafMat: new THREE.MeshStandardMaterial({ color: "#689F4E", roughness: 0.84 }),
    berryMat: new THREE.MeshStandardMaterial({ color: "#C84B5B", roughness: 0.62 }),
    shellMat: new THREE.MeshStandardMaterial({ color: "#F3D3C4", roughness: 0.58 }),
  };
  return _sharedAssets;
}

const ForagePropMesh: React.FC<{ kind: ForageKind; assets: SharedForageAssets }> = ({
  kind,
  assets,
}) => {
  if (kind === "dew-mushroom") {
    return (
      <group>
        <mesh geometry={assets.stemGeo} material={assets.stemMat} position={[0, 0.14, 0]} dispose={null} />
        <mesh geometry={assets.capGeo} material={assets.capMat} position={[0, 0.25, 0]} scale={[1, 0.85, 1]} dispose={null} />
        <mesh geometry={assets.dotGeo} material={assets.dotMat} position={[0.12, 0.37, 0.08]} dispose={null} />
        <mesh geometry={assets.dotGeo} material={assets.dotMat} position={[-0.11, 0.36, -0.07]} dispose={null} />
      </group>
    );
  }
  if (kind === "chamomile-bloom") {
    return (
      <group>
        <mesh geometry={assets.leafGeo} material={assets.leafMat} position={[-0.15, 0.07, 0.05]} scale={[1.2, 0.35, 0.75]} dispose={null} />
        <mesh geometry={assets.leafGeo} material={assets.leafMat} position={[0.15, 0.07, -0.04]} scale={[1.2, 0.35, 0.75]} dispose={null} />
        <mesh geometry={assets.stemGeo} material={assets.leafMat} position={[0, 0.15, 0]} scale={[0.42, 1, 0.42]} dispose={null} />
        {[0, 1, 2, 3, 4].map((i) => {
          const angle = (i / 5) * Math.PI * 2;
          return (
            <mesh
              key={i}
              geometry={assets.petalGeo}
              material={assets.petalMat}
              position={[Math.cos(angle) * 0.14, 0.30, Math.sin(angle) * 0.14]}
              scale={[1, 0.45, 0.8]}
              dispose={null}
            />
          );
        })}
        <mesh geometry={assets.dotGeo} material={assets.centerMat} position={[0, 0.32, 0]} scale={[2.2, 1.4, 2.2]} dispose={null} />
      </group>
    );
  }
  if (kind === "river-shell") {
    return (
      <group rotation={[0.18, 0.4, 0]}>
        <mesh geometry={assets.shellGeo} material={assets.shellMat} position={[0, 0.12, 0]} scale={[1.2, 0.58, 1.0]} dispose={null} />
        <mesh geometry={assets.dotGeo} material={assets.dotMat} position={[0, 0.17, 0.1]} scale={[1.4, 0.8, 1.4]} dispose={null} />
      </group>
    );
  }
  // valley-berry
  return (
    <group>
      <mesh geometry={assets.leafGeo} material={assets.leafMat} position={[-0.14, 0.08, 0.06]} scale={[1.25, 0.38, 0.9]} dispose={null} />
      <mesh geometry={assets.leafGeo} material={assets.leafMat} position={[0.14, 0.08, -0.05]} scale={[1.25, 0.38, 0.9]} dispose={null} />
      <mesh geometry={assets.berryGeo} material={assets.berryMat} position={[-0.08, 0.19, 0.05]} dispose={null} />
      <mesh geometry={assets.berryGeo} material={assets.berryMat} position={[0.09, 0.18, 0.03]} dispose={null} />
      <mesh geometry={assets.berryGeo} material={assets.berryMat} position={[0, 0.25, -0.05]} dispose={null} />
    </group>
  );
};

interface SingleForageSpotProps {
  spot: ActiveForageSpot;
  phase: number;
  tier: GraphicsTier;
  isPaused: boolean;
  assets: SharedForageAssets;
  onSelect: (spot: ActiveForageSpot) => void;
}

const SingleForageSpot: React.FC<SingleForageSpotProps> = ({
  spot,
  phase,
  tier,
  isPaused,
  assets,
  onSelect,
}) => {
  const animGroupRef = useRef<THREE.Group>(null);
  const accumRef = useRef(0);
  const isHoveredRef = useRef(false);
  const groundY = useMemo(() => groundHeightAt(spot.x, spot.z), [spot.x, spot.z]);

  useEffect(() => {
    return () => {
      if (isHoveredRef.current && typeof document !== "undefined") {
        document.body.style.cursor = "auto";
        isHoveredRef.current = false;
      }
    };
  }, []);

  useFrame((state, delta) => {
    if (isPaused || !animGroupRef.current) return;
    if (tier !== "high") {
      accumRef.current += delta;
      if (accumRef.current < 1 / 30) return;
      accumRef.current = 0;
    }
    const t = state.clock.elapsedTime + phase;
    const pulse = 1 + Math.sin(t * 2.1) * 0.045;
    animGroupRef.current.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
    animGroupRef.current.rotation.y = Math.sin(t * 0.8) * 0.12;
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(spot);
  };

  return (
    <group position={[spot.x, groundY + 0.02, spot.z]}>
      <mesh
        geometry={assets.shadowGeo}
        material={assets.shadowMat}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, 0]}
        dispose={null}
      />
      <group ref={animGroupRef}>
        <ForagePropMesh kind={spot.kind} assets={assets} />
      </group>
      <mesh
        geometry={assets.hitSphereGeo}
        material={assets.hitMat}
        position={[0, 0.28, 0]}
        onClick={handleClick}
        onPointerOver={() => {
          isHoveredRef.current = true;
          if (typeof document !== "undefined") {
            document.body.style.cursor = "pointer";
          }
        }}
        onPointerOut={() => {
          isHoveredRef.current = false;
          if (typeof document !== "undefined") {
            document.body.style.cursor = "auto";
          }
        }}
        dispose={null}
      />
    </group>
  );
};

export interface ValleyForageSpots3DProps {
  spots: readonly ActiveForageSpot[];
  tier: GraphicsTier;
  isPaused?: boolean;
  onSelectSpot: (spot: ActiveForageSpot) => void;
}

export const ValleyForageSpots3D: React.FC<ValleyForageSpots3DProps> = ({
  spots,
  tier,
  isPaused = false,
  onSelectSpot,
}) => {
  const assets = useMemo(() => getSharedForageAssets(), []);
  if (spots.length === 0) return null;

  return (
    <group name="valley-forage-spots">
      {spots.map((spot, idx) => (
        <SingleForageSpot
          key={spot.id}
          spot={spot}
          phase={idx * 1.9}
          tier={tier}
          isPaused={isPaused}
          assets={assets}
          onSelect={onSelectSpot}
        />
      ))}
    </group>
  );
};
