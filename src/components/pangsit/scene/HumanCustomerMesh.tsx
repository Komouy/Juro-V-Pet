import React, { useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type * as THREE from "three";
import type {
  PangsitCustomer,
  PangsitOrderTicket,
} from "../../../data/pangsitCustomerCatalog";
import { getRecipeById } from "../../../data/recipeCatalog";
import { getSharedContactShadowAssets } from "../../../engine/world/softDioramaKit";
import { WorldOverlay } from "../../pet/viewport/WorldOverlay";
import { DishIllustration } from "../../cooking/DishIllustration";
import { PangsitMethodBadgeIcon } from "../PangsitIllustration";
import { NOOP_RAYCAST } from "../../pet/environment/worldBuilderTypes";
import type { SharedHumanAssets } from "./pangsitSceneTypes";

const AngryCustomerBadgeSvg: React.FC = () => (
  <div className="pointer-events-none select-none p-1 rounded-[10px] bg-[#FEE2E2] border-2 border-[#3B2314] shadow-[0_3px_0_#241409] animate-bounce">
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Pelanggan kesal"
    >
      <circle cx="15" cy="17" r="11" fill="#FCA5A5" stroke="#3B2314" strokeWidth="2.2" />
      <path
        d="M9.5 13L13.5 15.2M20.5 13L16.5 15.2"
        stroke="#3B2314"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <circle cx="11.5" cy="17.5" r="1.5" fill="#3B2314" />
      <circle cx="18.5" cy="17.5" r="1.5" fill="#3B2314" />
      <path
        d="M11 22.8C12.3 21.1 17.7 21.1 19 22.8"
        stroke="#3B2314"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M23.5 4.5L25 7L27.5 5.5M28 8.5L25.5 9.5L27 12M22 8.5L24 9.5L22.5 12"
        stroke="#DC2626"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

export const HumanCustomerMesh: React.FC<{
  customer: PangsitCustomer;
  ticket: PangsitOrderTicket;
  nowMs: number;
  position: [number, number, number];
  isReadyToServe: boolean;
  isCelebrating: boolean;
  isLeaving: boolean;
  assets: SharedHumanAssets;
  isDragClick: (e?: ThreeEvent<MouseEvent>) => boolean;
  onClick: () => void;
}> = React.memo(
  ({
    customer,
    ticket,
    nowMs,
    position,
    isReadyToServe,
    isCelebrating,
    isLeaving,
    assets,
    isDragClick,
    onClick,
  }) => {
    const groupRef = useRef<THREE.Group>(null);
    const upperBodyRef = useRef<THREE.Group>(null);
    const headRef = useRef<THREE.Group>(null);
    const leftArmRef = useRef<THREE.Group>(null);
    const rightArmRef = useRef<THREE.Group>(null);
    const leftEyeRef = useRef<THREE.Group>(null);
    const rightEyeRef = useRef<THREE.Group>(null);
    const leftBrowRef = useRef<THREE.Mesh>(null);
    const rightBrowRef = useRef<THREE.Mesh>(null);
    const [hovered, setHovered] = useState(false);
    const shadow = useMemo(() => getSharedContactShadowAssets(), []);

    const { palette, gender } = customer;
    const isChef = customer.id === "chef-bima";
    const recipe = getRecipeById(ticket.recipeId);
    const phaseSeed = position[0] * 1.7 + 0.5;

    const elapsedSec = Math.max(0, (nowMs - ticket.createdAtMs) / 1000);
    const remainingRatio = Math.max(
      0,
      Math.min(1, 1 - elapsedSec / Math.max(1, ticket.patienceSeconds))
    );
    const isImpatient = !isLeaving && !isCelebrating && remainingRatio <= 0.42;
    const isVeryImpatient = !isLeaving && !isCelebrating && remainingRatio <= 0.22;
    const barColor =
      remainingRatio > 0.5
        ? "bg-[#16A34A]"
        : remainingRatio > 0.25
        ? "bg-[#F59E0B]"
        : "bg-[#DC2626]";

    useFrame((state, delta) => {
      if (!groupRef.current) return;
      const t = state.clock.elapsedTime;
      const damp = 1 - Math.exp(-Math.min(delta, 0.05) * 11);

      const bob = isLeaving
        ? Math.abs(Math.sin(t * 11.5)) * 0.042
        : isCelebrating
        ? Math.abs(Math.sin(t * 8.2)) * 0.095
        : isVeryImpatient
        ? Math.abs(Math.sin(t * 4.8 + phaseSeed)) * 0.014
        : Math.sin(t * 2.0 + phaseSeed) * 0.008;
      const targetY = position[1] + bob + (hovered && !isLeaving ? 0.015 : 0);
      const targetZ = isLeaving ? position[2] - 0.62 : position[2];
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * damp;
      groupRef.current.position.z += (targetZ - groupRef.current.position.z) * (damp * 0.45);

      const targetRootYaw = isLeaving
        ? Math.sin(t * 10.5) * 0.16 + 0.24
        : isReadyToServe
        ? Math.sin(t * 2.2) * 0.045
        : Math.sin(t * 0.85 + phaseSeed) * 0.04;
      groupRef.current.rotation.y += (targetRootYaw - groupRef.current.rotation.y) * damp;

      if (upperBodyRef.current) {
        const breath = 1 + Math.sin(t * 2.4 + phaseSeed) * 0.014;
        upperBodyRef.current.scale.set(1, breath, 1);
        const targetLeanX = isLeaving
          ? 0.08
          : isImpatient
          ? 0.07 + Math.sin(t * 3.8 + phaseSeed) * 0.02
          : isReadyToServe
          ? 0.05
          : Math.sin(t * 1.1 + phaseSeed) * 0.018;
        const targetSwayZ = isLeaving
          ? Math.sin(t * 11.5) * 0.06
          : isCelebrating
          ? Math.sin(t * 6.0) * 0.05
          : Math.sin(t * 1.2 + phaseSeed) * 0.024;
        upperBodyRef.current.rotation.x += (targetLeanX - upperBodyRef.current.rotation.x) * damp;
        upperBodyRef.current.rotation.z += (targetSwayZ - upperBodyRef.current.rotation.z) * damp;
      }

      if (headRef.current) {
        const headYaw = isLeaving
          ? Math.sin(t * 14) * 0.24
          : isCelebrating
          ? Math.sin(t * 6.5) * 0.12
          : isImpatient
          ? Math.sin(t * 2.6 + phaseSeed) * 0.14
          : Math.sin(t * 0.72 + phaseSeed) * 0.16;
        const headPitch = isLeaving
          ? 0.14
          : isCelebrating
          ? -0.06 + Math.sin(t * 8.2) * 0.08
          : isReadyToServe
          ? -0.04 + Math.sin(t * 3.2) * 0.03
          : Math.sin(t * 1.15 + phaseSeed * 1.3) * 0.045;
        const headTilt = isLeaving
          ? Math.sin(t * 12) * 0.08
          : isImpatient
          ? -0.06
          : Math.sin(t * 0.9 + phaseSeed) * 0.04;
        headRef.current.rotation.y += (headYaw - headRef.current.rotation.y) * damp;
        headRef.current.rotation.x += (headPitch - headRef.current.rotation.x) * damp;
        headRef.current.rotation.z += (headTilt - headRef.current.rotation.z) * damp;
      }

      const blinkCycle = (t + Math.abs(phaseSeed) * 1.37) % 3.8;
      const eyeScaleY = isCelebrating
        ? 1
        : blinkCycle > 3.64
        ? 0.12
        : isLeaving
        ? 0.84
        : 1;
      if (leftEyeRef.current && rightEyeRef.current) {
        leftEyeRef.current.scale.y += (eyeScaleY - leftEyeRef.current.scale.y) * 0.45;
        rightEyeRef.current.scale.y += (eyeScaleY - rightEyeRef.current.scale.y) * 0.45;
      }

      if (leftBrowRef.current && rightBrowRef.current) {
        const targetBrowAngle = isLeaving
          ? -0.44
          : isVeryImpatient
          ? -0.28
          : isImpatient
          ? -0.16
          : isCelebrating
          ? 0.18
          : 0.04;
        const targetBrowY = isLeaving ? 0.066 : isCelebrating ? 0.096 : isImpatient ? 0.074 : 0.085;
        leftBrowRef.current.rotation.z += (targetBrowAngle - leftBrowRef.current.rotation.z) * damp;
        rightBrowRef.current.rotation.z +=
          (-targetBrowAngle - rightBrowRef.current.rotation.z) * damp;
        leftBrowRef.current.position.y += (targetBrowY - leftBrowRef.current.position.y) * damp;
        rightBrowRef.current.position.y += (targetBrowY - rightBrowRef.current.position.y) * damp;
      }

      if (leftArmRef.current && rightArmRef.current) {
        let lRotX = -0.16 + Math.sin(t * 1.5 + phaseSeed) * 0.04;
        let rRotX = -0.16 - Math.sin(t * 1.5 + phaseSeed) * 0.04;
        let lRotZ = -0.12;
        let rRotZ = 0.12;

        if (isLeaving) {
          lRotZ = -0.24;
          rRotZ = 0.24;
          lRotX = Math.sin(t * 11.5) * 0.48;
          rRotX = -Math.sin(t * 11.5) * 0.48;
        } else if (isCelebrating) {
          lRotZ = -0.34 - Math.sin(t * 8.0) * 0.14;
          rRotZ = 0.34 + Math.sin(t * 8.0) * 0.14;
          lRotX = -0.58;
          rRotX = -0.58;
        } else if (isReadyToServe) {
          lRotZ = -0.14;
          rRotZ = 0.14;
          lRotX = -0.38 + Math.sin(t * 3.4) * 0.06;
          rRotX = -0.38 + Math.sin(t * 3.4 + 0.4) * 0.06;
        } else if (isImpatient) {
          lRotZ = -0.22;
          lRotX = -0.12;
          rRotZ = 0.14;
          rRotX = -0.44 + Math.abs(Math.sin(t * (isVeryImpatient ? 7.2 : 4.5) + phaseSeed)) * 0.14;
        }

        leftArmRef.current.rotation.x += (lRotX - leftArmRef.current.rotation.x) * damp;
        rightArmRef.current.rotation.x += (rRotX - rightArmRef.current.rotation.x) * damp;
        leftArmRef.current.rotation.z += (lRotZ - leftArmRef.current.rotation.z) * damp;
        rightArmRef.current.rotation.z += (rRotZ - rightArmRef.current.rotation.z) * damp;
      }
    });

    const handleClick = (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (isDragClick(e)) return;
      onClick();
    };

    return (
      <>
        <mesh
          position={[position[0], 0.025, position[2]]}
          scale={[0.38, 1, 0.32]}
          geometry={shadow.geometry}
          material={shadow.material}
          dispose={null}
          raycast={NOOP_RAYCAST}
        />

        <group
          ref={groupRef}
          position={position}
          onClick={handleClick}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
            if (typeof document !== "undefined") document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            setHovered(false);
            if (typeof document !== "undefined") document.body.style.cursor = "auto";
          }}
        >
          <mesh position={[-0.1, 0.28, 0]} geometry={assets.legGeo} dispose={null}>
            <meshStandardMaterial color={palette.pants} roughness={0.82} />
          </mesh>
          <mesh position={[0.1, 0.28, 0]} geometry={assets.legGeo} dispose={null}>
            <meshStandardMaterial color={palette.pants} roughness={0.82} />
          </mesh>

          <group ref={upperBodyRef} position={[0, 0.56, 0]}>
            <mesh position={[0, 0.33, 0]} geometry={assets.torsoGeo} dispose={null}>
              <meshStandardMaterial color={palette.outfit} roughness={0.74} />
            </mesh>
            <mesh position={[0, 0.63, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={assets.collarGeo} dispose={null}>
              <meshStandardMaterial color={palette.accent} roughness={0.74} />
            </mesh>

            <group ref={leftArmRef} position={[-0.205, 0.56, 0.01]}>
              <mesh position={[0, -0.095, 0.01]} rotation={[0.12, 0, 0]} geometry={assets.armGeo} dispose={null}>
                <meshStandardMaterial color={palette.outfit} roughness={0.78} />
              </mesh>
              <mesh position={[0.01, -0.245, 0.075]} rotation={[-0.45, 0, -0.06]} geometry={assets.forearmGeo} dispose={null}>
                <meshStandardMaterial color={palette.outfit} roughness={0.78} />
              </mesh>
              <mesh position={[0.016, -0.325, 0.125]} geometry={assets.handGeo} dispose={null}>
                <meshStandardMaterial color={palette.skin} roughness={0.68} />
              </mesh>
            </group>

            <group ref={rightArmRef} position={[0.205, 0.56, 0.01]}>
              <mesh position={[0, -0.095, 0.01]} rotation={[0.12, 0, 0]} geometry={assets.armGeo} dispose={null}>
                <meshStandardMaterial color={palette.outfit} roughness={0.78} />
              </mesh>
              <mesh position={[-0.01, -0.245, 0.075]} rotation={[-0.45, 0, 0.06]} geometry={assets.forearmGeo} dispose={null}>
                <meshStandardMaterial color={palette.outfit} roughness={0.78} />
              </mesh>
              <mesh position={[-0.016, -0.325, 0.125]} geometry={assets.handGeo} dispose={null}>
                <meshStandardMaterial color={palette.skin} roughness={0.68} />
              </mesh>
            </group>

            <group ref={headRef} position={[0, 0.9, 0]}>
              <mesh position={[0, 0, 0]} geometry={assets.headGeo} dispose={null}>
                <meshStandardMaterial color={palette.skin} roughness={0.66} />
              </mesh>
              <mesh position={[0, 0.06, -0.04]} rotation={[-0.28, 0, 0]} geometry={assets.hairCrownGeo} dispose={null}>
                <meshStandardMaterial color={palette.hair} roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.16, 0.175]} rotation={[0.22, 0, 0]} geometry={assets.hairBangGeo} dispose={null}>
                <meshStandardMaterial color={palette.hair} roughness={0.8} />
              </mesh>

              {gender === "female" && (
                <>
                  <mesh position={[0, -0.1, -0.15]} geometry={assets.hairBackGeo} dispose={null}>
                    <meshStandardMaterial color={palette.hair} roughness={0.8} />
                  </mesh>
                  <mesh position={[0, 0.21, -0.18]} geometry={assets.hairBunGeo} dispose={null}>
                    <meshStandardMaterial color={palette.hair} roughness={0.8} />
                  </mesh>
                </>
              )}

              {isChef && (
                <group position={[0, 0.26, -0.02]} raycast={NOOP_RAYCAST}>
                  <mesh geometry={assets.chefToqueRimGeo} material={assets.toqueMat} dispose={null} />
                  <mesh
                    position={[0, 0.13, 0]}
                    scale={[1.05, 0.78, 1.05]}
                    geometry={assets.chefToquePuffGeo}
                    material={assets.toqueMat}
                    dispose={null}
                  />
                </group>
              )}

              <mesh
                ref={leftBrowRef}
                position={[-0.082, 0.085, 0.226]}
                geometry={assets.browGeo}
                material={assets.browMat}
                dispose={null}
              />
              <mesh
                ref={rightBrowRef}
                position={[0.082, 0.085, 0.226]}
                geometry={assets.browGeo}
                material={assets.browMat}
                dispose={null}
              />

              {isCelebrating ? (
                <>
                  <mesh
                    position={[-0.082, -0.005, 0.228]}
                    geometry={assets.happyEyeGeo}
                    material={assets.eyeMat}
                    dispose={null}
                  />
                  <mesh
                    position={[0.082, -0.005, 0.228]}
                    geometry={assets.happyEyeGeo}
                    material={assets.eyeMat}
                    dispose={null}
                  />
                </>
              ) : (
                <>
                  <group ref={leftEyeRef} position={[-0.082, 0, 0.22]}>
                    <mesh geometry={assets.eyeGeo} material={assets.eyeMat} dispose={null} />
                    <mesh
                      position={[0.009, 0.012, 0.023]}
                      geometry={assets.eyeHighlightGeo}
                      material={assets.whiteMat}
                      dispose={null}
                    />
                  </group>
                  <group ref={rightEyeRef} position={[0.082, 0, 0.22]}>
                    <mesh geometry={assets.eyeGeo} material={assets.eyeMat} dispose={null} />
                    <mesh
                      position={[0.009, 0.012, 0.023]}
                      geometry={assets.eyeHighlightGeo}
                      material={assets.whiteMat}
                      dispose={null}
                    />
                  </group>
                </>
              )}

              {isLeaving ? (
                <mesh
                  position={[0, -0.095, 0.225]}
                  geometry={assets.frownMouthGeo}
                  material={assets.mouthMat}
                  dispose={null}
                />
              ) : isImpatient ? (
                <mesh
                  position={[0, -0.078, 0.226]}
                  geometry={assets.flatMouthGeo}
                  material={assets.mouthMat}
                  dispose={null}
                />
              ) : (
                <mesh
                  position={[0, -0.062, 0.224]}
                  rotation={[0, 0, Math.PI]}
                  scale={isCelebrating ? [1.28, 1.32, 1] : [0.85, 0.72, 1]}
                  geometry={assets.smileMouthGeo}
                  material={assets.mouthMat}
                  dispose={null}
                />
              )}

              <mesh
                position={[-0.132, -0.05, 0.2]}
                scale={isLeaving ? [1.4, 0.85, 0.55] : [1.25, 0.65, 0.5]}
                geometry={assets.blushGeo}
                material={isLeaving ? assets.angryBlushMat : assets.blushMat}
                dispose={null}
              />
              <mesh
                position={[0.132, -0.05, 0.2]}
                scale={isLeaving ? [1.4, 0.85, 0.55] : [1.25, 0.65, 0.5]}
                geometry={assets.blushGeo}
                material={isLeaving ? assets.angryBlushMat : assets.blushMat}
                dispose={null}
              />
            </group>
          </group>
        </group>

        {isLeaving ? (
          <WorldOverlay
            id={`pangsit-cust-angry-${ticket.ticketId}`}
            position={[position[0], position[1] + 2.12, position[2]]}
            zIndex={32}
          >
            <AngryCustomerBadgeSvg />
          </WorldOverlay>
        ) : (
          recipe && (
            <WorldOverlay
              id={`pangsit-cust-${ticket.ticketId}`}
              position={[position[0], position[1] + 2.08, position[2]]}
              zIndex={isReadyToServe ? 30 : 20}
            >
              <button
                type="button"
                aria-label={`Pesanan ${customer.name}: ${recipe.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onClick();
                }}
                onPointerUp={(e) => {
                  if (isReadyToServe) {
                    e.stopPropagation();
                    onClick();
                  }
                }}
                className={`pointer-events-auto cursor-pointer flex flex-col items-center gap-1 px-2 py-1.5 rounded-[9px] border-2 transition-transform hover:-translate-y-0.5 active:scale-95 select-none ${
                  isReadyToServe
                    ? "bg-[#16A34A] text-white border-[#14532D] shadow-[0_3px_0_#14532D] scale-105"
                    : "bg-[#FAF3E3] text-[#2D1A0E] border-[#3B2314] shadow-[0_3px_0_#241409]"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <DishIllustration id={recipe.id} size={26} />
                  <PangsitMethodBadgeIcon method={ticket.preferredMethod} size={14} />
                </div>
                <div className="w-16 h-1.5 rounded-[3px] bg-[#E5D7BF] border border-[#3B2314] overflow-hidden">
                  <div
                    className={`h-full transition-all ${isReadyToServe ? "bg-[#FEF08A]" : barColor}`}
                    style={{ width: `${Math.round(remainingRatio * 100)}%` }}
                  />
                </div>
              </button>
            </WorldOverlay>
          )
        )}
      </>
    );
  }
);
HumanCustomerMesh.displayName = "HumanCustomerMesh";
