import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type * as THREE from "three";
import type {
  PangsitCustomer,
  PangsitOrderTicket,
} from "../../../data/pangsitCustomerCatalog";
import { getRecipeById } from "../../../data/recipeCatalog";
import {
  getSharedContactShadowAssets,
  getSharedSoftClayMaterial,
} from "../../../engine/world/softDioramaKit";
import { WorldOverlay } from "../../pet/viewport/WorldOverlay";
import { DishIllustration } from "../../cooking/DishIllustration";
import { PangsitMethodBadgeIcon } from "../PangsitIllustration";
import { NOOP_RAYCAST } from "../../pet/environment/worldBuilderTypes";
import {
  getCachedCustomerCarryBowlGeo,
  getCachedTipCoinStackGeo,
  getSharedCustomerClayMaterial,
  getSharedInvisibleHitboxMaterial,
} from "./pangsitShopGeometries";
import type { SharedHumanAssets } from "./pangsitSceneTypes";

const SHORT_PANGSIT_LABELS: Record<string, string> = {
  "pangsit-ayam-klasik": "Ayam",
  "pangsit-kuah-bawang": "Bawang",
  "pangsit-goreng-renyah": "Wortel",
  "pangsit-kuah-ikan": "Ikan",
  "pangsit-goreng-emas": "Emas",
  "pangsit-kuah-rempah": "Rempah",
  "pangsit-kuah-rahasia": "Cabai",
  "pangsit-goreng-rahasia": "Istana",
};

const CUSTOMER_GAUL_LINES: readonly string[] = [
  "Wih, wanginya bikin laper banget nih!",
  "Pangsit di sini emang paling juara sih.",
  "Santai aja bang, aku sambil nongkrong.",
  "Gila, antriannya rame banget hari ini!",
  "Kocak banget dah alun-alun sore ini.",
  "Laper poll, untung nemu kedai ini.",
  "Gaskeun bang, lagi pengen yang gurih!",
  "Fix ini bakal jadi langganan gue.",
  "Bumbunya nampol banget pasti nih.",
  "Duh, ngiler liat yang lagi dimasak.",
  "Enak banget buat ngemil santai.",
  "Mantap jiwa nih vibes kedainya!",
];

const CUSTOMER_IMPATIENT_LINES: readonly string[] = [
  "Duh, lama juga ya, perut udah bunyi.",
  "Bang, masih lama gak nih?",
  "Aduh keburu laper berat nih.",
  "Cepetan dikit dong bos, udah ngantuk nunggu.",
];

const CUSTOMER_HAPPY_LINES: readonly string[] = [
  "Mantap banget! Makasih banyak ya!",
  "Gokil enaknya! Langsung cabut dulu.",
  "Top markotop, besok balik lagi fix!",
  "Wih sedap poll, makasih bang!",
];

const AngryCustomerBadgeSvg: React.FC = () => (
  <div className="pointer-events-none select-none p-1 rounded-[9px] bg-[#FEE2E2] border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] animate-bounce">
    <svg
      width="28"
      height="28"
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
    const shadowRef = useRef<THREE.Mesh>(null);
    const leftLegRef = useRef<THREE.Group>(null);
    const rightLegRef = useRef<THREE.Group>(null);
    const upperBodyRef = useRef<THREE.Group>(null);
    const headRef = useRef<THREE.Group>(null);
    const leftArmRef = useRef<THREE.Group>(null);
    const rightArmRef = useRef<THREE.Group>(null);
    const leftEyeRef = useRef<THREE.Group>(null);
    const rightEyeRef = useRef<THREE.Group>(null);
    const leftBrowRef = useRef<THREE.Mesh>(null);
    const rightBrowRef = useRef<THREE.Mesh>(null);
    const tipCoinsRef = useRef<THREE.Mesh>(null);
    const [hovered, setHovered] = useState(false);
    const [ambientLine, setAmbientLine] = useState<string | null>(null);
    const shadow = useMemo(() => getSharedContactShadowAssets(), []);

    const { palette, gender } = customer;
    const isChef = customer.id === "chef-bima";
    const recipe = getRecipeById(ticket.recipeId);
    const phaseSeed = position[0] * 1.7 + 0.5;
    const pantsMat = getSharedCustomerClayMaterial(palette.pants);
    const outfitMat = getSharedCustomerClayMaterial(palette.outfit);
    const accentMat = getSharedCustomerClayMaterial(palette.accent);
    const skinMat = getSharedCustomerClayMaterial(palette.skin);
    const hairMat = getSharedCustomerClayMaterial(palette.hair);
    const carryBowlGeo = getCachedCustomerCarryBowlGeo();
    const tipCoinStackGeo = getCachedTipCoinStackGeo();
    const clayMatteMat = getSharedSoftClayMaterial("matte");

    // Arah datang dan pergi dari sisi trotoar agar pelanggan tidak muncul tiba-tiba
    const sideDir = useMemo(() => {
      if (position[0] > 0.25) return 1;
      if (position[0] < -0.25) return -1;
      let hash = 0;
      for (let i = 0; i < ticket.ticketId.length; i++) {
        hash = (hash * 31 + ticket.ticketId.charCodeAt(i)) | 0;
      }
      return hash % 2 === 0 ? 1 : -1;
    }, [position, ticket.ticketId]);

    const initialSpawnPos = useMemo<[number, number, number]>(
      () => [position[0] + sideDir * 2.45, position[1], position[2] - 1.85],
      // eslint-disable-next-line react-hooks/exhaustive-deps -- spawn awal hanya dihitung sekali saat pelanggan mount
      []
    );

    const walkInElapsedRef = useRef(0);
    const celebrateElapsedRef = useRef(0);
    const leaveElapsedRef = useRef(0);
    const stridePhaseRef = useRef(Math.abs(phaseSeed) * 2.1);
    const [localTickMs, setLocalTickMs] = useState(() => nowMs);

    useEffect(() => {
      if (isLeaving || isCelebrating) return;
      const timer = window.setInterval(() => {
        setLocalTickMs(Date.now());
      }, 1000);
      return () => window.clearInterval(timer);
    }, [isLeaving, isCelebrating]);

    const effectiveNowMs = Math.max(nowMs, localTickMs);
    const elapsedSec = Math.max(0, (effectiveNowMs - ticket.createdAtMs) / 1000);
    const remainingRatio = Math.max(
      0,
      Math.min(1, 1 - elapsedSec / Math.max(1, ticket.patienceSeconds))
    );
    const isImpatient = !isLeaving && !isCelebrating && remainingRatio <= 0.42;
    const isVeryImpatient = !isLeaving && !isCelebrating && remainingRatio <= 0.22;
    const isImpatientRef = useRef(isImpatient);
    useEffect(() => {
      isImpatientRef.current = isImpatient;
    }, [isImpatient]);
    const posX = position[0];

    // Obrolan santai bergaya gaul Indonesia yang muncul bergantian stabil antar pelanggan (tanpa kedip saat nowMs tick)
    useEffect(() => {
      if (isLeaving) {
        setAmbientLine(null);
        return;
      }
      if (isCelebrating) {
        const pick =
          CUSTOMER_HAPPY_LINES[Math.floor(Math.random() * CUSTOMER_HAPPY_LINES.length)];
        setAmbientLine(pick);
        return;
      }

      const slotOffsetMs = posX < -0.25 ? 2200 : posX > 0.25 ? 7400 : 4800;
      let hideTimer: number | null = null;
      let intervalId: number | null = null;

      const speakOnce = () => {
        const pool = isImpatientRef.current ? CUSTOMER_IMPATIENT_LINES : CUSTOMER_GAUL_LINES;
        const line = pool[Math.floor(Math.random() * pool.length)];
        setAmbientLine(line);
        if (hideTimer !== null) window.clearTimeout(hideTimer);
        hideTimer = window.setTimeout(() => {
          setAmbientLine(null);
          hideTimer = null;
        }, 4200);
      };

      const startTimer = window.setTimeout(() => {
        speakOnce();
        intervalId = window.setInterval(() => {
          speakOnce();
        }, 11500);
      }, slotOffsetMs);

      return () => {
        window.clearTimeout(startTimer);
        if (intervalId !== null) window.clearInterval(intervalId);
        if (hideTimer !== null) window.clearTimeout(hideTimer);
      };
    }, [isCelebrating, isLeaving, posX]);
    const barColor =
      remainingRatio > 0.5
        ? "bg-[#16A34A]"
        : remainingRatio > 0.25
        ? "bg-[#F59E0B]"
        : "bg-[#DC2626]";

    useFrame((state, delta) => {
      if (!groupRef.current) return;
      const dt = Math.min(delta, 0.05);
      const t = state.clock.elapsedTime;
      const damp = 1 - Math.exp(-dt * 10.5);

      // Kemajuan fase datang, merayakan pesanan, atau pergi kesal
      const walkInDuration = 1.18;
      if (walkInElapsedRef.current < walkInDuration) {
        walkInElapsedRef.current = Math.min(walkInDuration, walkInElapsedRef.current + dt);
      }
      const walkInT = walkInElapsedRef.current / walkInDuration;
      const isArriving = walkInT < 0.995 && !isCelebrating && !isLeaving;

      if (isCelebrating) {
        celebrateElapsedRef.current += dt;
      } else {
        celebrateElapsedRef.current = 0;
      }
      const isHappyWalkingAway = isCelebrating && celebrateElapsedRef.current > 0.52;

      if (isLeaving) {
        leaveElapsedRef.current += dt;
      } else {
        leaveElapsedRef.current = 0;
      }

      // Hitung posisi target X dan Z yang alami
      let targetX = position[0];
      let targetZ = position[2];
      let posDamp = damp * 0.72;

      if (isLeaving) {
        const leaveP = Math.min(1, leaveElapsedRef.current / 1.45);
        const easedLeave = leaveP * leaveP * (3 - 2 * leaveP);
        targetX = position[0] + sideDir * 2.35 * easedLeave;
        targetZ = position[2] - 2.05 * easedLeave;
        posDamp = 1 - Math.exp(-dt * 7.5);
      } else if (isHappyWalkingAway) {
        const exitP = Math.min(1, (celebrateElapsedRef.current - 0.52) / 1.25);
        const easedExit = exitP * exitP * (3 - 2 * exitP);
        targetX = position[0] + sideDir * 2.55 * easedExit;
        targetZ = position[2] - 1.95 * easedExit;
        posDamp = 1 - Math.exp(-dt * 7.2);
      } else if (isArriving) {
        const easedIn = 1 - Math.pow(1 - walkInT, 3);
        targetX = initialSpawnPos[0] + (position[0] - initialSpawnPos[0]) * easedIn;
        targetZ = initialSpawnPos[2] + (position[2] - initialSpawnPos[2]) * easedIn;
        posDamp = 1 - Math.exp(-dt * 12);
      }

      const prevX = groupRef.current.position.x;
      const prevZ = groupRef.current.position.z;
      const nextX = prevX + (targetX - prevX) * posDamp;
      const nextZ = prevZ + (targetZ - prevZ) * posDamp;
      const moveDx = nextX - prevX;
      const moveDz = nextZ - prevZ;
      const moveSpeed = dt > 0.0001 ? Math.hypot(moveDx, moveDz) / dt : 0;
      const isMoving = moveSpeed > 0.14;

      if (isMoving) {
        stridePhaseRef.current += dt * Math.min(14, 5.8 + moveSpeed * 2.6);
      }
      const stride = stridePhaseRef.current;
      const strideWeight = Math.min(1, moveSpeed / 1.15);

      const bob = isMoving
        ? Math.abs(Math.sin(stride)) * 0.044 * strideWeight
        : isCelebrating
        ? Math.abs(Math.sin(celebrateElapsedRef.current * 9.5)) * 0.075
        : isVeryImpatient
        ? Math.abs(Math.sin(t * 4.8 + phaseSeed)) * 0.014
        : Math.sin(t * 2.0 + phaseSeed) * 0.008;

      const targetY = position[1] + bob + (hovered && !isLeaving && !isCelebrating ? 0.015 : 0);
      groupRef.current.position.x = nextX;
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * damp;
      groupRef.current.position.z = nextZ;

      if (shadowRef.current) {
        shadowRef.current.position.set(nextX, 0.025, nextZ);
      }

      if (tipCoinsRef.current && isCelebrating) {
        const dropT = Math.min(1, celebrateElapsedRef.current / 0.36);
        const hop = Math.sin(dropT * Math.PI) * 0.24;
        const scalePop = Math.min(1, dropT * 2.2);
        tipCoinsRef.current.position.set(position[0], 1.105 + hop, -0.22);
        tipCoinsRef.current.rotation.y = celebrateElapsedRef.current * 2.6;
        tipCoinsRef.current.scale.setScalar(0.85 + scalePop * 0.35);
      }

      // Arah hadap tubuh mengikuti arah jalan saat berjalan, lalu menghadap ke konter saat berhenti
      let targetRootYaw = isReadyToServe
        ? Math.sin(t * 2.2) * 0.045
        : Math.sin(t * 0.85 + phaseSeed) * 0.04;
      if (isMoving) {
        targetRootYaw = Math.atan2(moveDx, moveDz);
      } else if (isCelebrating && !isHappyWalkingAway) {
        targetRootYaw = Math.sin(celebrateElapsedRef.current * 6.5) * 0.08;
      }
      let yawDiff = targetRootYaw - groupRef.current.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      groupRef.current.rotation.y += yawDiff * damp;

      // Ayunan kaki kiri-kanan alami saat berjalan
      if (leftLegRef.current && rightLegRef.current) {
        const legSwing = isMoving ? Math.sin(stride) * 0.52 * strideWeight : 0;
        leftLegRef.current.rotation.x += (legSwing - leftLegRef.current.rotation.x) * damp;
        rightLegRef.current.rotation.x += (-legSwing - rightLegRef.current.rotation.x) * damp;
      }

      if (upperBodyRef.current) {
        const breath = 1 + Math.sin(t * 2.4 + phaseSeed) * 0.014;
        upperBodyRef.current.scale.set(1, breath, 1);
        const targetLeanX = isLeaving
          ? 0.1
          : isMoving
          ? 0.065 * strideWeight
          : isImpatient
          ? 0.07 + Math.sin(t * 3.8 + phaseSeed) * 0.02
          : isReadyToServe
          ? 0.05
          : Math.sin(t * 1.1 + phaseSeed) * 0.018;
        const targetSwayZ = isMoving
          ? Math.sin(stride) * 0.045 * strideWeight
          : isCelebrating
          ? Math.sin(t * 6.0) * 0.05
          : Math.sin(t * 1.2 + phaseSeed) * 0.024;
        upperBodyRef.current.rotation.x += (targetLeanX - upperBodyRef.current.rotation.x) * damp;
        upperBodyRef.current.rotation.z += (targetSwayZ - upperBodyRef.current.rotation.z) * damp;
      }

      if (headRef.current) {
        const headYaw = isLeaving
          ? Math.sin(t * 14) * 0.18
          : isMoving
          ? Math.sin(stride * 0.5) * 0.06 * strideWeight
          : isCelebrating
          ? Math.sin(t * 6.5) * 0.12
          : isImpatient
          ? Math.sin(t * 2.6 + phaseSeed) * 0.14
          : Math.sin(t * 0.72 + phaseSeed) * 0.16;
        const headPitch = isLeaving
          ? 0.14
          : isCelebrating
          ? -0.05 + Math.sin(celebrateElapsedRef.current * 9.0) * 0.11
          : isMoving
          ? -0.02 + Math.abs(Math.sin(stride)) * 0.03 * strideWeight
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

        if (isCelebrating) {
          // Kedua tangan memegang mangkuk pangsit dengan senang sambil menerima & berjalan pergi
          lRotZ = 0.18;
          rRotZ = -0.18;
          lRotX = -0.78 + Math.sin(stride) * (isHappyWalkingAway ? 0.06 : 0.08);
          rRotX = -0.78 - Math.sin(stride) * (isHappyWalkingAway ? 0.06 : 0.08);
        } else if (isLeaving) {
          lRotZ = -0.22;
          rRotZ = 0.22;
          lRotX = -Math.sin(stride) * 0.56;
          rRotX = Math.sin(stride) * 0.56;
        } else if (isMoving) {
          // Ayunan lengan berlawanan dengan kaki saat berjalan datang
          lRotZ = -0.1;
          rRotZ = 0.1;
          lRotX = -Math.sin(stride) * 0.44 * strideWeight;
          rRotX = Math.sin(stride) * 0.44 * strideWeight;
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
    void handleClick;
    void setHovered;

    return (
      <>
        <mesh
          ref={shadowRef}
          position={[initialSpawnPos[0], 0.025, initialSpawnPos[2]]}
          scale={[0.38, 1, 0.32]}
          geometry={shadow.geometry}
          material={shadow.material}
          dispose={null}
          raycast={NOOP_RAYCAST}
        />

        <group ref={groupRef} position={initialSpawnPos}>
          <mesh
            position={[0, 0.92, 0]}
            material={getSharedInvisibleHitboxMaterial()}
            userData={{
              pangsitInteract:
                !isLeaving && !isCelebrating
                  ? {
                      label: customer.name,
                      onInteract: onClick,
                    }
                  : null,
            }}
          >
            <cylinderGeometry args={[0.42, 0.38, 1.88, 10]} />
          </mesh>

          <group ref={leftLegRef} position={[-0.1, 0.56, 0]}>
            <mesh position={[0, -0.28, 0]} geometry={assets.legGeo} material={pantsMat} dispose={null} raycast={NOOP_RAYCAST} />
          </group>
          <group ref={rightLegRef} position={[0.1, 0.56, 0]}>
            <mesh position={[0, -0.28, 0]} geometry={assets.legGeo} material={pantsMat} dispose={null} raycast={NOOP_RAYCAST} />
          </group>

          <group ref={upperBodyRef} position={[0, 0.56, 0]}>
            <mesh position={[0, 0.33, 0]} geometry={assets.torsoGeo} material={outfitMat} dispose={null} raycast={NOOP_RAYCAST} />
            <mesh
              position={[0, 0.63, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              geometry={assets.collarGeo}
              material={accentMat}
              dispose={null}
              raycast={NOOP_RAYCAST}
            />

            {/* Mangkuk pangsit 1 draw call yang diterima dan dibawa pelanggan saat pulang */}
            {isCelebrating && (
              <mesh
                position={[0, 0.25, 0.27]}
                geometry={carryBowlGeo}
                material={clayMatteMat}
                dispose={null}
                raycast={NOOP_RAYCAST}
              />
            )}

            <group ref={leftArmRef} position={[-0.205, 0.56, 0.01]}>
              <mesh position={[0, -0.095, 0.01]} rotation={[0.12, 0, 0]} geometry={assets.armGeo} material={outfitMat} dispose={null} raycast={NOOP_RAYCAST} />
              <mesh position={[0.01, -0.245, 0.075]} rotation={[-0.45, 0, -0.06]} geometry={assets.forearmGeo} material={outfitMat} dispose={null} raycast={NOOP_RAYCAST} />
              <mesh position={[0.016, -0.325, 0.125]} geometry={assets.handGeo} material={skinMat} dispose={null} raycast={NOOP_RAYCAST} />
            </group>

            <group ref={rightArmRef} position={[0.205, 0.56, 0.01]}>
              <mesh position={[0, -0.095, 0.01]} rotation={[0.12, 0, 0]} geometry={assets.armGeo} material={outfitMat} dispose={null} raycast={NOOP_RAYCAST} />
              <mesh position={[-0.01, -0.245, 0.075]} rotation={[-0.45, 0, 0.06]} geometry={assets.forearmGeo} material={outfitMat} dispose={null} raycast={NOOP_RAYCAST} />
              <mesh position={[-0.016, -0.325, 0.125]} geometry={assets.handGeo} material={skinMat} dispose={null} raycast={NOOP_RAYCAST} />
            </group>

            <group ref={headRef} position={[0, 0.9, 0]}>
              <mesh position={[0, 0, 0]} geometry={assets.headGeo} material={skinMat} dispose={null} raycast={NOOP_RAYCAST} />
              <mesh position={[0, 0.06, -0.04]} rotation={[-0.28, 0, 0]} geometry={assets.hairCrownGeo} material={hairMat} dispose={null} raycast={NOOP_RAYCAST} />
              <mesh position={[0, 0.16, 0.175]} rotation={[0.22, 0, 0]} geometry={assets.hairBangGeo} material={hairMat} dispose={null} raycast={NOOP_RAYCAST} />

              {gender === "female" && (
                <>
                  <mesh position={[0, -0.1, -0.15]} geometry={assets.hairBackGeo} material={hairMat} dispose={null} raycast={NOOP_RAYCAST} />
                  <mesh position={[0, 0.21, -0.18]} geometry={assets.hairBunGeo} material={hairMat} dispose={null} raycast={NOOP_RAYCAST} />
                </>
              )}

              {isChef && (
                <group position={[0, 0.26, -0.02]} raycast={NOOP_RAYCAST}>
                  <mesh geometry={assets.chefToqueRimGeo} material={assets.toqueMat} dispose={null} raycast={NOOP_RAYCAST} />
                  <mesh
                    position={[0, 0.13, 0]}
                    scale={[1.05, 0.78, 1.05]}
                    geometry={assets.chefToquePuffGeo}
                    material={assets.toqueMat}
                    dispose={null}
                    raycast={NOOP_RAYCAST}
                  />
                </group>
              )}

              <mesh
                ref={leftBrowRef}
                position={[-0.082, 0.085, 0.226]}
                geometry={assets.browGeo}
                material={assets.browMat}
                dispose={null}
                raycast={NOOP_RAYCAST}
              />
              <mesh
                ref={rightBrowRef}
                position={[0.082, 0.085, 0.226]}
                geometry={assets.browGeo}
                material={assets.browMat}
                dispose={null}
                raycast={NOOP_RAYCAST}
              />

              {isCelebrating ? (
                <>
                  <mesh
                    position={[-0.082, -0.005, 0.228]}
                    geometry={assets.happyEyeGeo}
                    material={assets.eyeMat}
                    dispose={null}
                    raycast={NOOP_RAYCAST}
                  />
                  <mesh
                    position={[0.082, -0.005, 0.228]}
                    geometry={assets.happyEyeGeo}
                    material={assets.eyeMat}
                    dispose={null}
                    raycast={NOOP_RAYCAST}
                  />
                </>
              ) : (
                <>
                  <group ref={leftEyeRef} position={[-0.082, 0, 0.22]}>
                    <mesh geometry={assets.eyeGeo} material={assets.eyeMat} dispose={null} raycast={NOOP_RAYCAST} />
                    <mesh
                      position={[0.009, 0.012, 0.023]}
                      geometry={assets.eyeHighlightGeo}
                      material={assets.whiteMat}
                      dispose={null}
                      raycast={NOOP_RAYCAST}
                    />
                  </group>
                  <group ref={rightEyeRef} position={[0.082, 0, 0.22]}>
                    <mesh geometry={assets.eyeGeo} material={assets.eyeMat} dispose={null} raycast={NOOP_RAYCAST} />
                    <mesh
                      position={[0.009, 0.012, 0.023]}
                      geometry={assets.eyeHighlightGeo}
                      material={assets.whiteMat}
                      dispose={null}
                      raycast={NOOP_RAYCAST}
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
                  raycast={NOOP_RAYCAST}
                />
              ) : isImpatient ? (
                <mesh
                  position={[0, -0.078, 0.226]}
                  geometry={assets.flatMouthGeo}
                  material={assets.mouthMat}
                  dispose={null}
                  raycast={NOOP_RAYCAST}
                />
              ) : (
                <mesh
                  position={[0, -0.062, 0.224]}
                  rotation={[0, 0, Math.PI]}
                  scale={isCelebrating ? [1.28, 1.32, 1] : [0.85, 0.72, 1]}
                  geometry={assets.smileMouthGeo}
                  material={assets.mouthMat}
                  dispose={null}
                  raycast={NOOP_RAYCAST}
                />
              )}

              <mesh
                position={[-0.132, -0.05, 0.2]}
                scale={isLeaving ? [1.4, 0.85, 0.55] : [1.25, 0.65, 0.5]}
                geometry={assets.blushGeo}
                material={isLeaving ? assets.angryBlushMat : assets.blushMat}
                dispose={null}
                raycast={NOOP_RAYCAST}
              />
              <mesh
                position={[0.132, -0.05, 0.2]}
                scale={isLeaving ? [1.4, 0.85, 0.55] : [1.25, 0.65, 0.5]}
                geometry={assets.blushGeo}
                material={isLeaving ? assets.angryBlushMat : assets.blushMat}
                dispose={null}
                raycast={NOOP_RAYCAST}
              />
            </group>
          </group>
        </group>

        {/* Tumpukan koin emas Juro yang ditinggalkan pelanggan di meja saji saat pulang gembira */}
        {isCelebrating && (
          <mesh
            ref={tipCoinsRef}
            position={[position[0], 1.105, -0.22]}
            geometry={tipCoinStackGeo}
            material={clayMatteMat}
            dispose={null}
            raycast={NOOP_RAYCAST}
          />
        )}

        {/* Balon obrolan santai NPC tumbuh keluar menjauhi wajah agar tidak menabrak kepala maupun kartu pesanan */}
        {!isLeaving && ambientLine && (
          <WorldOverlay
            id={`pangsit-cust-chat-${ticket.ticketId}`}
            position={[
              position[0] + (position[0] < 0 ? -0.46 : 0.46),
              position[1] + (isCelebrating ? 1.54 : 1.38),
              position[2],
            ]}
            align={position[0] < 0 ? "right" : "left"}
            zIndex={33}
          >
            <div className="animate-tray-enter pointer-events-none select-none relative max-w-[138px] px-2.5 py-1.5 rounded-[9px] bg-[#FFFDF7]/95 border border-[#3B2314]/65 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.28)] text-left">
              <span
                aria-hidden="true"
                className={`absolute top-1/2 -translate-y-1/2 w-2 h-2 bg-[#FFFDF7] rotate-45 ${
                  position[0] < 0
                    ? "-right-[4.5px] border-r border-t border-[#3B2314]/65"
                    : "-left-[4.5px] border-l border-b border-[#3B2314]/65"
                }`}
              />
              <p className="font-sans text-[10px] leading-tight font-semibold text-[#2D1A0E] break-words">
                {ambientLine}
              </p>
            </div>
          </WorldOverlay>
        )}

        {isLeaving ? (
          <WorldOverlay
            id={`pangsit-cust-angry-${ticket.ticketId}`}
            position={[position[0], position[1] + 2.14, position[2]]}
            zIndex={32}
          >
            <AngryCustomerBadgeSvg />
          </WorldOverlay>
        ) : isCelebrating ? null : (
          recipe && (
            <WorldOverlay
              id={`pangsit-cust-${ticket.ticketId}`}
              position={[position[0], position[1] + 2.14, position[2]]}
              zIndex={isReadyToServe ? 30 : 20}
            >
              <button
                type="button"
                aria-label={`Pesanan ${customer.name}: ${recipe.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onClick();
                }}
                className={`pointer-events-auto cursor-pointer flex flex-col items-center gap-1 px-2 py-1 rounded-[8px] border transition-transform hover:-translate-y-0.5 active:scale-95 select-none ${
                  isReadyToServe
                    ? "bg-[#16A34A] text-white border-[#14532D] shadow-[0_1.5px_0_rgba(20,83,45,0.55)] scale-105"
                    : "bg-[#FAF3E3]/95 text-[#2D1A0E] border-[#3B2314]/70 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.38)]"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <DishIllustration id={recipe.id} size={26} />
                  <div className="flex flex-col items-start gap-0.5 leading-none">
                    <span className="text-[10px] font-sans font-extrabold tracking-tight">
                      {SHORT_PANGSIT_LABELS[recipe.id] ?? recipe.name}
                    </span>
                    <PangsitMethodBadgeIcon method={ticket.preferredMethod} size={12} />
                  </div>
                </div>
                <div className="w-14 h-1.5 rounded-[3px] bg-[#E5D7BF] border border-[#3B2314]/55 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-700 ease-linear ${isReadyToServe ? "bg-[#FEF08A]" : barColor}`}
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
