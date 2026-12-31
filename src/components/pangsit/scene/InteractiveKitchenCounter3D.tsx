import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { PangsitCookMethod } from "../../../data/recipeCatalog";
import type { PangsitShopLevel } from "../../../data/pangsitUpgradeCatalog";
import {
  getSharedContactShadowAssets,
  getSharedSoftClayMaterial,
} from "../../../engine/world/softDioramaKit";
import { WorldOverlay } from "../../pet/viewport/WorldOverlay";
import { PangsitMethodBadgeIcon } from "../PangsitIllustration";
import {
  IngredientModel3D,
  PleatedPangsit3D,
  WrappingDoughStage3D,
} from "../PangsitProps3D";
import { NOOP_RAYCAST } from "../../pet/environment/worldBuilderTypes";
import {
  getCachedBoardStaticGeo,
  getCachedChefKnifeGeo,
  getCachedMixingBowlVesselGeo,
  getCachedPotGeo,
  getCachedRecipeBookGeo,
  getCachedStoveBodyGeo,
  getCachedTrashBinGeo,
  getCachedWokGeo,
  getSharedCustomerClayMaterial,
  getSharedInvisibleHitboxMaterial,
} from "./pangsitShopGeometries";
import type {
  CookZoneThresholds,
  CounterIngredientToken,
  PangsitChopState,
  PangsitHeldItem,
  PangsitShopScene3DProps,
} from "./pangsitSceneTypes";

const InWorldCookMeter: React.FC<{
  method: PangsitCookMethod;
  progressRef: React.RefObject<number>;
  zones: CookZoneThresholds;
  onLift: () => void;
}> = ({ method, progressRef, zones, onLift }) => {
  const needleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const syncNeedle = () => {
      if (needleRef.current) {
        const pct = Math.min(100, ((progressRef.current ?? 0) / 1.22) * 100);
        needleRef.current.style.left = `calc(${pct.toFixed(2)}% - 3px)`;
      }
      rafId = requestAnimationFrame(syncNeedle);
    };
    rafId = requestAnimationFrame(syncNeedle);
    return () => cancelAnimationFrame(rafId);
  }, [progressRef]);

  return (
    <button
      type="button"
      aria-label={method === "boil" ? "Angkat pangsit rebus" : "Angkat pangsit goreng"}
      onClick={(e) => {
        e.stopPropagation();
        onLift();
      }}
      className="pointer-events-auto cursor-pointer px-2 py-1.5 rounded-[8px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[0_3px_0_#241409] w-28 flex items-center gap-1.5 select-none active:scale-95 transition-transform"
    >
      <PangsitMethodBadgeIcon method={method} size={14} />
      <div className="relative flex-1 h-3.5 rounded-[4px] bg-[#E5D7BF] border border-[#3B2314] overflow-hidden">
        <div
          className="absolute top-0 bottom-0 bg-[#FDE68A]"
          style={{
            left: `${(zones.normalMin / 1.22) * 100}%`,
            width: `${((zones.normalMax - zones.normalMin) / 1.22) * 100}%`,
          }}
        />
        <div
          className="absolute top-0 bottom-0 bg-[#22C55E]"
          style={{
            left: `${(zones.perfectMin / 1.22) * 100}%`,
            width: `${((zones.perfectMax - zones.perfectMin) / 1.22) * 100}%`,
          }}
        />
        <div
          ref={needleRef}
          className="absolute top-0 bottom-0 w-1.5 bg-[#2D1A0E] border-x border-white"
          style={{ left: "0%" }}
        />
      </div>
    </button>
  );
};

const LiftableIngredientSlot3D: React.FC<{
  token: CounterIngredientToken;
  position: [number, number];
  isHeld: boolean;
  isHighlighted: boolean;
  isOrderHinted: boolean;
  isDragClick: (e?: ThreeEvent<MouseEvent>) => boolean;
  onPickup: () => void;
  onHoverChange: (hovered: boolean) => void;
}> = React.memo(
  ({
    token,
    position,
    isHeld,
    isHighlighted,
    isOrderHinted,
    isDragClick,
    onPickup,
    onHoverChange,
  }) => {
    const liftRef = useRef<THREE.Group>(null);
    const [hovered] = useState(false);

    useFrame((_, delta) => {
      if (!liftRef.current) return;
      const targetY =
        !token.isUsed && !isHeld && token.hasStock
          ? hovered
            ? 0.024
            : isOrderHinted
            ? 0.028
            : 0
          : 0;
      const alpha = 1 - Math.exp(-Math.min(delta, 0.05) * 12);
      liftRef.current.position.y += (targetY - liftRef.current.position.y) * alpha;
    });

    void isHighlighted;
    void isDragClick;
    void onHoverChange;

    return (
      <group position={[position[0], 0, position[1]]}>
        <group ref={liftRef}>
          <mesh
            position={[0, 0.16, 0]}
            material={getSharedInvisibleHitboxMaterial()}
            dispose={null}
            userData={{
              pangsitInteract: !token.isUsed
                ? {
                    label: token.label,
                    onInteract: () => {
                      if (!token.isUsed) onPickup();
                    },
                  }
                : null,
            }}
          >
            <cylinderGeometry args={[0.17, 0.17, 0.42, 10]} />
          </mesh>

          {token.isUsed || isHeld || !token.hasStock ? (
            <mesh position={[0, 0.014, 0]} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.13, 0.115, 0.022, 14]} />
              <meshStandardMaterial
                color={!token.hasStock ? "#7F5F4A" : "#B8A892"}
                roughness={0.86}
              />
            </mesh>
          ) : (
            <group scale={0.94}>
              <IngredientModel3D ingredientKey={token.key} />
            </group>
          )}
        </group>
      </group>
    );
  }
);
LiftableIngredientSlot3D.displayName = "LiftableIngredientSlot3D";

export const RecipeBook3D: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
  isDragClick: (e?: ThreeEvent<MouseEvent>) => boolean;
  onClick: () => void;
}> = React.memo(
  ({
    position,
    rotation = [0, 0.36, 0] as [number, number, number],
    isDragClick: _isDragClick,
    onClick,
  }) => {
    const bookLiftRef = useRef<THREE.Group>(null);
    const [hovered] = useState(false);
    const bookGeo = useMemo(() => getCachedRecipeBookGeo(), []);
    const bookMat = useMemo(() => getSharedSoftClayMaterial("matte"), []);
    const shadow = useMemo(() => getSharedContactShadowAssets(), []);

    useFrame((state, delta) => {
      if (!bookLiftRef.current) return;
      const t = state.clock.elapsedTime;
      const targetY = hovered ? 0.04 + Math.sin(t * 4) * 0.008 : 0;
      const alpha = 1 - Math.exp(-Math.min(delta, 0.05) * 12);
      bookLiftRef.current.position.y += (targetY - bookLiftRef.current.position.y) * alpha;
    });

    return (
      <group position={position} rotation={rotation}>
        <mesh
          position={[0, 0.003, 0.03]}
          scale={[0.3, 1, 0.22]}
          geometry={shadow.geometry}
          material={shadow.material}
          dispose={null}
          raycast={NOOP_RAYCAST}
        />

        <mesh
          position={[0, 0.24, 0]}
          material={getSharedInvisibleHitboxMaterial()}
          dispose={null}
          userData={{
            pangsitInteract: {
              label: "Buku Resep",
              onInteract: onClick,
            },
          }}
        >
          <boxGeometry args={[0.68, 0.56, 0.52]} />
        </mesh>

        <group ref={bookLiftRef}>
          <mesh geometry={bookGeo} material={bookMat} dispose={null} raycast={NOOP_RAYCAST} />
        </group>
      </group>
    );
  }
);
RecipeBook3D.displayName = "RecipeBook3D";

export const InteractiveKitchenCounter3D: React.FC<{
  pangsitLevel: PangsitShopLevel;
  phase: PangsitShopScene3DProps["phase"];
  preferredMethod?: PangsitCookMethod;
  heldItem: PangsitHeldItem | null;
  highlightedIngredientKeys?: ReadonlySet<string>;
  counterIngredients: CounterIngredientToken[];
  mixingFilledCount: number;
  mixingTotalCount: number;
  mixingStirCount: number;
  canStirBowl: boolean;
  hasInvalidMix?: boolean;
  chopState?: PangsitChopState | null;
  wrapHasFilling: boolean;
  wrapFoldStep: number;
  liveCookingState: PangsitShopScene3DProps["liveCookingState"];
  pendingPoorMethod: PangsitCookMethod;
  cookProgressRef: React.RefObject<number>;
  cookZones: CookZoneThresholds;
  isDragClick: (e?: ThreeEvent<MouseEvent>) => boolean;
  onClickIngredient: (token: CounterIngredientToken) => void;
  onClickMixingBowl: () => void;
  onClickWrappingBoard: () => void;
  onClickPot: () => void;
  onClickWok: () => void;
  onLiftCooked: () => void;
  onDiscardPoor: () => void;
  onServePoor: () => void;
  hasWorkInProgress?: boolean;
  onResetWorkstation?: () => void;
}> = React.memo(
  ({
    pangsitLevel,
    phase,
    preferredMethod,
    heldItem,
    highlightedIngredientKeys,
    counterIngredients,
    mixingFilledCount,
    mixingTotalCount,
    mixingStirCount,
    canStirBowl,
    hasInvalidMix = false,
    chopState = null,
    wrapHasFilling,
    wrapFoldStep,
    liveCookingState,
    pendingPoorMethod,
    cookProgressRef,
    cookZones,
    isDragClick,
    onClickIngredient,
    onClickMixingBowl,
    onClickWrappingBoard,
    onClickPot,
    onClickWok,
    onLiftCooked,
    hasWorkInProgress = false,
    onResetWorkstation,
  }) => {
    const steamGroupRef = useRef<THREE.Group>(null);
    const boiledPangsitRef = useRef<THREE.Group>(null);
    const friedPangsitMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const wokGlowRef = useRef<THREE.MeshStandardMaterial>(null);
    const spoonRef = useRef<THREE.Group>(null);
    const batterGroupRef = useRef<THREE.Group>(null);
    const wrapDoughRef = useRef<THREE.Group>(null);
    const wrapPopRef = useRef(0);
    const knifeGroupRef = useRef<THREE.Group>(null);
    const chopAnimRef = useRef(0);

    const [, setHoveredStation] = useState<string | null>(null);
    const setHover = (id: string | null) => {
      setHoveredStation(id);
      if (typeof document !== "undefined") {
        document.body.style.cursor = id ? "pointer" : "auto";
      }
    };

    const shadow = useMemo(() => getSharedContactShadowAssets(), []);
    const matteMat = useMemo(() => getSharedSoftClayMaterial("matte"), []);
    const ceramicMat = useMemo(() => getSharedSoftClayMaterial("ceramic"), []);
    const metalMat = useMemo(() => getSharedSoftClayMaterial("metal"), []);

    const potColor = pangsitLevel >= 3 ? "#B45309" : "#64748B";
    const wokColor = pangsitLevel >= 4 ? "#273449" : "#384454";

    const bowlVesselGeo = useMemo(() => getCachedMixingBowlVesselGeo(), []);
    const boardStaticGeo = useMemo(() => getCachedBoardStaticGeo(), []);
    const chefKnifeGeo = useMemo(() => getCachedChefKnifeGeo(), []);
    const trashBinGeo = useMemo(() => getCachedTrashBinGeo(), []);
    const stoveBodyGeo = useMemo(() => getCachedStoveBodyGeo(), []);
    const potGeo = useMemo(() => getCachedPotGeo(potColor), [potColor]);
    const wokGeo = useMemo(() => getCachedWokGeo(wokColor), [wokColor]);

    useEffect(() => {
      wrapPopRef.current = 1;
    }, [wrapHasFilling, wrapFoldStep]);

    useEffect(() => {
      if (chopState && chopState.pulseNonce > 0) {
        chopAnimRef.current = 1;
      }
    }, [chopState]);

    const fryColorRaw = useMemo(() => new THREE.Color("#FEF3C7"), []);
    const fryColorGold = useMemo(() => new THREE.Color("#F59E0B"), []);
    const fryColorBurnt = useMemo(() => new THREE.Color("#451A03"), []);
    const scratchColor = useMemo(() => new THREE.Color(), []);

    useFrame((state, delta) => {
      const t = state.clock.elapsedTime;
      const dt = Math.min(delta, 0.05);
      const damp = 1 - Math.exp(-dt * 11);
      const cookP = cookProgressRef.current ?? 0;

      if (steamGroupRef.current) {
        const boiling = liveCookingState.isCooking && liveCookingState.method === "boil";
        steamGroupRef.current.children.forEach((child, idx) => {
          const speed = boiling ? 1.65 : 0.6;
          const cycle = (t * speed + idx * 0.25) % 1;
          child.position.y = 0.28 + cycle * (boiling ? 0.85 : 0.42);
          child.scale.setScalar((1 - cycle * 0.45) * (boiling ? 1.05 : 0.62));
        });
      }

      if (boiledPangsitRef.current) {
        const boiling = liveCookingState.isCooking && liveCookingState.method === "boil";
        if (boiling) {
          const floatLift = Math.min(1, cookP / 0.72) * 0.14;
          const targetY = 0.16 + floatLift + Math.sin(t * 5.5) * 0.012;
          boiledPangsitRef.current.position.y +=
            (targetY - boiledPangsitRef.current.position.y) * damp;
        }
      }

      if (wokGlowRef.current) {
        const frying = liveCookingState.isCooking && liveCookingState.method === "fry";
        wokGlowRef.current.emissiveIntensity = frying ? 0.42 + Math.sin(t * 10) * 0.1 : 0.14;
      }

      if (friedPangsitMatRef.current) {
        if (cookP <= 0.72) {
          scratchColor.copy(fryColorRaw).lerp(fryColorGold, Math.min(1, cookP / 0.72));
        } else {
          scratchColor
            .copy(fryColorGold)
            .lerp(fryColorBurnt, Math.min(1, (cookP - 0.72) / 0.45));
        }
        friedPangsitMatRef.current.color.copy(scratchColor);
      }

      if (spoonRef.current) {
        const targetSpoonY = mixingStirCount * 2.15;
        spoonRef.current.rotation.y += (targetSpoonY - spoonRef.current.rotation.y) * damp;
      }

      if (batterGroupRef.current) {
        const fillRatio =
          mixingFilledCount > 0
            ? Math.min(1, mixingFilledCount / Math.max(1, mixingTotalCount))
            : 0;
        const targetBatterY = 0.105 + fillRatio * 0.048;
        batterGroupRef.current.position.y +=
          (targetBatterY - batterGroupRef.current.position.y) * damp;
      }

      if (wrapDoughRef.current) {
        wrapPopRef.current = Math.max(0, wrapPopRef.current - dt * 5.2);
        const pop = Math.sin(wrapPopRef.current * Math.PI) * 0.12;
        wrapDoughRef.current.scale.set(1 + pop * 0.55, 1 - pop * 0.45, 1 + pop * 0.55);
      }

      if (knifeGroupRef.current && chopState) {
        chopAnimRef.current = Math.max(0, chopAnimRef.current - dt * 5.8);
        const swing = Math.sin(chopAnimRef.current * Math.PI);
        const baseX = -0.02 + Math.min(chopState.chops, chopState.maxChops) * 0.045;
        knifeGroupRef.current.position.set(baseX, 0.24 - swing * 0.13, 0.04);
        knifeGroupRef.current.rotation.set(0.08, -0.35, 0.28 - swing * 0.72);
      }
    });

    const stoveWaitingForRaw =
      phase === "cooking" && !liveCookingState.isCooking && heldItem?.kind === "raw_pangsit";

    // 11 slot permanen (4 bahan dasar + 7 sayuran/ikan) agar tidak pernah berpindah atau menghilang
    const ingredientSlots: Array<[number, number]> = [
      // Baris depan: 4 Bahan Dasar Wajib
      [-2.22, 0.36],
      [-1.78, 0.36],
      [-1.34, 0.36],
      [-0.9, 0.36],
      // Baris tengah: Bawang Putih, Daun Bawang, Wortel, Ikan
      [-2.22, -0.02],
      [-1.78, -0.02],
      [-1.34, -0.02],
      [-0.9, -0.02],
      // Baris belakang: Sawi Putih, Jahe, Cabai
      [-2.0, -0.4],
      [-1.56, -0.4],
      [-1.12, -0.4],
    ];

    const isHoldingChopTarget =
      heldItem?.kind === "ingredient" &&
      !heldItem.key.startsWith("pantry:") &&
      !heldItem.isChopped;

    const bowlLabel = isHoldingChopTarget
      ? "Potong dulu di papan"
      : phase === "mixing" && chopState
      ? "Selesaikan potongan di papan"
      : phase === "mixing" && hasInvalidMix
      ? "Campuran Tidak Sesuai"
      : phase === "mixing" && canStirBowl
      ? "Aduk Adonan"
      : phase === "wrapping" && !wrapHasFilling && heldItem?.kind !== "filling"
      ? "Ambil Isian Adonan"
      : "Mangkuk Adonan";

    const boardLabel = chopState
      ? `Potong ${chopState.label}`
      : isHoldingChopTarget
      ? `Potong ${heldItem.label}`
      : "Papan Lipat";

    const activeApplianceX =
      (phase === "poor_decision" ? pendingPoorMethod : liveCookingState.method) === "boil"
        ? 1.32
        : 2.0;

    return (
      <>
        <group position={[0, 1.048, 1.48]}>
          {counterIngredients.slice(0, 11).map((token, idx) => {
            const slot = ingredientSlots[idx] ?? [-1.5, 0];
            const isHeld = heldItem?.kind === "ingredient" && heldItem.key === token.key;
            return (
              <LiftableIngredientSlot3D
                key={token.key}
                token={token}
                position={slot}
                isHeld={isHeld}
                isHighlighted={
                  phase === "mixing" && !heldItem && mixingStirCount === 0 && !token.isExtra
                }
                isOrderHinted={Boolean(highlightedIngredientKeys?.has(token.key))}
                isDragClick={isDragClick}
                onPickup={() => onClickIngredient(token)}
                onHoverChange={(h) => setHover(h ? `ing-${token.key}` : null)}
              />
            );
          })}

          <group position={[-0.38, 0, 0.08]}>
            <mesh
              position={[0, 0.003, 0]}
              scale={[0.32, 1, 0.28]}
              geometry={shadow.geometry}
              material={shadow.material}
              dispose={null}
              raycast={NOOP_RAYCAST}
            />

            <mesh
              position={[0, 0.18, 0]}
              material={getSharedInvisibleHitboxMaterial()}
              dispose={null}
              userData={{
                pangsitInteract: {
                  label: bowlLabel,
                  onInteract: onClickMixingBowl,
                },
              }}
            >
              <cylinderGeometry args={[0.37, 0.32, 0.4, 12]} />
            </mesh>

            <mesh
              geometry={bowlVesselGeo}
              material={ceramicMat}
              dispose={null}
              raycast={NOOP_RAYCAST}
            />

            <group ref={batterGroupRef} position={[0, 0.115, 0]} visible={mixingFilledCount > 0}>
              <mesh raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.228, 0.178, 0.11, 16]} />
                <meshStandardMaterial
                  color={mixingStirCount >= 3 ? "#E88D5A" : "#F3B68B"}
                  roughness={0.7}
                />
              </mesh>
              {[
                [-0.08, 0.058, 0.04, "#22C55E"],
                [0.07, 0.058, -0.05, "#16A34A"],
                [0.02, 0.058, 0.08, "#FEF3C7"],
                [-0.05, 0.058, -0.06, "#EA580C"],
              ].map(([fx, fy, fz, fc], idx) => (
                <mesh
                  key={idx}
                  position={[fx as number, fy as number, fz as number]}
                  raycast={NOOP_RAYCAST}
                >
                  <sphereGeometry args={[0.016, 6, 5]} />
                  <meshStandardMaterial color={fc as string} roughness={0.7} />
                </mesh>
              ))}
            </group>

            <group ref={spoonRef} position={[0, 0.18, 0]}>
              <group position={[0.09, 0.08, 0]} rotation={[0, 0, -0.34]}>
                <mesh position={[0, 0.08, 0]} raycast={NOOP_RAYCAST}>
                  <cylinderGeometry args={[0.014, 0.019, 0.34, 8]} />
                  <meshStandardMaterial color="#C89B6E" roughness={0.76} />
                </mesh>
                <mesh position={[0, -0.08, 0]} scale={[1.3, 1.8, 0.45]} raycast={NOOP_RAYCAST}>
                  <sphereGeometry args={[0.032, 9, 7]} />
                  <meshStandardMaterial color="#B58355" roughness={0.78} />
                </mesh>
              </group>
            </group>
          </group>

          <group position={[0.34, 0, 0.1]}>
            <mesh
              position={[0, 0.002, 0]}
              scale={[0.45, 1, 0.34]}
              geometry={shadow.geometry}
              material={shadow.material}
              dispose={null}
              raycast={NOOP_RAYCAST}
            />

            <mesh
              position={[0, 0.13, 0]}
              material={getSharedInvisibleHitboxMaterial()}
              dispose={null}
              userData={{
                pangsitInteract: {
                  label: boardLabel,
                  onInteract: onClickWrappingBoard,
                },
              }}
            >
              <boxGeometry args={[0.86, 0.3, 0.66]} />
            </mesh>

            <mesh
              geometry={boardStaticGeo}
              material={matteMat}
              dispose={null}
              raycast={NOOP_RAYCAST}
            />

            {chopState ? (
              <>
                {/* Bahan yang sedang dipotong terbelah menjadi irisan bertahap */}
                {chopState.chops === 0 ? (
                  <group position={[0.06, 0.072, 0.05]} scale={0.9}>
                    <IngredientModel3D ingredientKey={chopState.key} showShadow={false} />
                  </group>
                ) : (
                  <group position={[0.06, 0.095, 0.05]} raycast={NOOP_RAYCAST}>
                    {Array.from({ length: chopState.chops + 2 }).map((_, sIdx) => {
                      const spread = (sIdx - (chopState.chops + 1) * 0.5) * 0.052;
                      return (
                        <mesh
                          key={sIdx}
                          position={[spread, 0, Math.sin(sIdx * 1.9) * 0.024]}
                          rotation={[0, sIdx * 0.45, Math.PI * 0.5]}
                          material={getSharedCustomerClayMaterial(chopState.color)}
                          dispose={null}
                          raycast={NOOP_RAYCAST}
                        >
                          <cylinderGeometry args={[0.044, 0.044, 0.022, 10]} />
                        </mesh>
                      );
                    })}
                  </group>
                )}

                {/* Pisau dapur soft-clay beranimasi menebas bahan */}
                <group ref={knifeGroupRef} position={[-0.02, 0.24, 0.04]} rotation={[0.08, -0.35, 0.28]}>
                  <mesh
                    geometry={chefKnifeGeo}
                    material={matteMat}
                    dispose={null}
                    raycast={NOOP_RAYCAST}
                  />
                </group>
              </>
            ) : (
              heldItem?.kind !== "raw_pangsit" &&
              !liveCookingState.isCooking && (
                <group ref={wrapDoughRef} position={[0.07, 0.074, 0.05]}>
                  {wrapFoldStep < 3 ? (
                    <WrappingDoughStage3D
                      hasFilling={wrapHasFilling}
                      foldStep={Math.min(2, wrapFoldStep) as 0 | 1 | 2}
                      scale={1.06}
                    />
                  ) : (
                    <PleatedPangsit3D color="#FEF3C7" crestColor="#FDE68A" scale={1.12} />
                  )}
                </group>
              )
            )}
          </group>

          <group position={[1.66, 0.075, -0.12]}>
            <mesh
              position={[0, -0.072, 0]}
              scale={[0.76, 1, 0.44]}
              geometry={shadow.geometry}
              material={shadow.material}
              dispose={null}
              raycast={NOOP_RAYCAST}
            />
            <mesh
              geometry={stoveBodyGeo}
              material={metalMat}
              dispose={null}
              raycast={NOOP_RAYCAST}
            />
            {[-0.34, 0.34].map((bx, idx) => {
              const burnerLit =
                liveCookingState.isCooking &&
                ((idx === 0 && liveCookingState.method === "boil") ||
                  (idx === 1 && liveCookingState.method === "fry"));
              return (
                <mesh
                  key={idx}
                  position={[bx, 0.057, 0]}
                  rotation={[-Math.PI / 2, 0, 0]}
                  raycast={NOOP_RAYCAST}
                >
                  <ringGeometry args={[0.14, 0.21, 18]} />
                  <meshBasicMaterial
                    color={burnerLit ? "#FB923C" : "#334155"}
                    transparent
                    opacity={burnerLit ? 0.88 : 0.35}
                  />
                </mesh>
              );
            })}
          </group>

          <group position={[1.32, 0.13, -0.12]}>
            <mesh
              position={[0, 0.18, 0]}
              material={getSharedInvisibleHitboxMaterial()}
              dispose={null}
              userData={{
                pangsitInteract: {
                  label: "Panci Rebus",
                  onInteract: onClickPot,
                },
              }}
            >
              <cylinderGeometry args={[0.35, 0.31, 0.42, 12]} />
            </mesh>

            <mesh geometry={potGeo} material={metalMat} dispose={null} raycast={NOOP_RAYCAST} />

            <mesh position={[0, 0.26, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
              <circleGeometry args={[0.272, 18]} />
              <meshStandardMaterial
                color="#FBBF24"
                emissive="#D97706"
                emissiveIntensity={
                  liveCookingState.isCooking && liveCookingState.method === "boil" ? 0.42 : 0.22
                }
                roughness={0.2}
              />
            </mesh>
            {[
              [-0.1, 0.266, 0.06],
              [0.08, 0.266, -0.07],
              [-0.04, 0.266, -0.11],
            ].map(([gx, gy, gz], idx) => (
              <mesh key={idx} position={[gx, gy, gz]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.018, 0.018, 0.008, 7]} />
                <meshStandardMaterial color="#22C55E" roughness={0.65} />
              </mesh>
            ))}
            {liveCookingState.isCooking && liveCookingState.method === "boil" && (
              <group ref={boiledPangsitRef} position={[0, 0.16, 0]}>
                <PleatedPangsit3D color="#FFFBEB" crestColor="#FEF3C7" scale={0.95} />
              </group>
            )}
            <group ref={steamGroupRef}>
              {[-0.09, 0, 0.09, 0.03].map((sx, idx) => (
                <mesh key={idx} position={[sx, 0.38, (idx - 1.5) * 0.04]} raycast={NOOP_RAYCAST}>
                  <sphereGeometry args={[0.062, 8, 7]} />
                  <meshBasicMaterial color="#FFFBEB" transparent opacity={0.36} />
                </mesh>
              ))}
            </group>
          </group>

          <group position={[2.0, 0.13, -0.12]}>
            <mesh
              position={[0, 0.16, 0]}
              material={getSharedInvisibleHitboxMaterial()}
              dispose={null}
              userData={{
                pangsitInteract: {
                  label: "Wajan Goreng",
                  onInteract: onClickWok,
                },
              }}
            >
              <cylinderGeometry args={[0.37, 0.29, 0.36, 12]} />
            </mesh>

            <mesh geometry={wokGeo} material={metalMat} dispose={null} raycast={NOOP_RAYCAST} />

            <mesh position={[0, 0.145, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
              <circleGeometry args={[0.245, 18]} />
              <meshStandardMaterial
                ref={wokGlowRef}
                color="#FDE047"
                emissive="#F59E0B"
                emissiveIntensity={0.22}
                roughness={0.18}
              />
            </mesh>
            {liveCookingState.isCooking && liveCookingState.method === "fry" && (
              <group position={[0, 0.16, 0]}>
                <PleatedPangsit3D
                  color="#FEF3C7"
                  crestColor="#F59E0B"
                  scale={0.95}
                  materialRef={friedPangsitMatRef}
                />
              </group>
            )}
          </group>
        </group>

        {phase === "mixing" && canStirBowl && (
          <WorldOverlay id="cue-bowl" position={[-0.38, 1.54, 1.56]} zIndex={25}>
            <button
              type="button"
              aria-label="Aduk adonan"
              onClick={(e) => {
                e.stopPropagation();
                onClickMixingBowl();
              }}
              className="pointer-events-auto cursor-pointer inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#E86A17] hover:bg-[#D85E10] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] active:scale-95 transition-transform"
            >
              {[0, 1, 2].map((d) => (
                <span
                  key={d}
                  className={`w-2 h-2 rounded-full border border-[#3B2314] ${
                    mixingStirCount > d ? "bg-[#FEF08A]" : "bg-[#FAF3E3]/40"
                  }`}
                />
              ))}
            </button>
          </WorldOverlay>
        )}

        {chopState && (
          <WorldOverlay id="cue-chop" position={[0.34, 1.48, 1.58]} zIndex={26}>
            <button
              type="button"
              aria-label={`Potong ${chopState.label}`}
              onClick={(e) => {
                e.stopPropagation();
                onClickWrappingBoard();
              }}
              className="pointer-events-auto cursor-pointer inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#E86A17] hover:bg-[#D85E10] border border-[#3B2314]/80 shadow-[0_1.5px_0_rgba(36,20,9,0.45)] active:scale-95 transition-transform"
            >
              {Array.from({ length: chopState.maxChops }).map((_, d) => (
                <span
                  key={d}
                  className={`w-2 h-2 rounded-full border border-[#3B2314]/80 ${
                    chopState.chops > d ? "bg-[#FEF08A]" : "bg-[#FAF3E3]/45"
                  }`}
                />
              ))}
            </button>
          </WorldOverlay>
        )}

        {phase === "wrapping" && wrapHasFilling && wrapFoldStep < 3 && (
          <WorldOverlay id="cue-board" position={[0.34, 1.44, 1.58]} zIndex={25}>
            <button
              type="button"
              aria-label="Lipat kulit pangsit"
              onClick={(e) => {
                e.stopPropagation();
                onClickWrappingBoard();
              }}
              className="pointer-events-auto cursor-pointer inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#E86A17] hover:bg-[#D85E10] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] active:scale-95 transition-transform"
            >
              {[0, 1, 2].map((d) => (
                <span
                  key={d}
                  className={`w-2 h-2 rounded-full border border-[#3B2314] ${
                    wrapFoldStep > d ? "bg-[#FEF08A]" : "bg-[#FAF3E3]/40"
                  }`}
                />
              ))}
            </button>
          </WorldOverlay>
        )}

        {stoveWaitingForRaw && (
          <>
            <WorldOverlay id="cue-pot" position={[1.32, 1.66, 1.36]} zIndex={25}>
              <button
                type="button"
                aria-label="Rebus pangsit"
                onClick={(e) => {
                  e.stopPropagation();
                  onClickPot();
                }}
                className={`pointer-events-auto cursor-pointer w-8 h-8 rounded-full bg-[#FAF3E3] hover:bg-[#FFF7ED] border-2 shadow-[0_2px_0_#241409] inline-flex items-center justify-center active:scale-95 transition-transform ${
                  preferredMethod === "boil" ? "border-[#16A34A] scale-110" : "border-[#3B2314]"
                }`}
              >
                <PangsitMethodBadgeIcon method="boil" size={16} />
              </button>
            </WorldOverlay>
            <WorldOverlay id="cue-wok" position={[2.0, 1.62, 1.36]} zIndex={25}>
              <button
                type="button"
                aria-label="Goreng pangsit"
                onClick={(e) => {
                  e.stopPropagation();
                  onClickWok();
                }}
                className={`pointer-events-auto cursor-pointer w-8 h-8 rounded-full bg-[#FAF3E3] hover:bg-[#FFF7ED] border-2 shadow-[0_2px_0_#241409] inline-flex items-center justify-center active:scale-95 transition-transform ${
                  preferredMethod === "fry" ? "border-[#16A34A] scale-110" : "border-[#3B2314]"
                }`}
              >
                <PangsitMethodBadgeIcon method="fry" size={16} />
              </button>
            </WorldOverlay>
          </>
        )}

        {phase === "cooking" && liveCookingState.isCooking && (
          <WorldOverlay id="inworld-cook-meter" position={[activeApplianceX, 1.82, 1.36]} zIndex={34}>
            <InWorldCookMeter
              method={liveCookingState.method}
              progressRef={cookProgressRef}
              zones={cookZones}
              onLift={onLiftCooked}
            />
          </WorldOverlay>
        )}

        {/* Tong Sampah 3D soft-clay di sisi kiri dapur (menggantikan tombol X melayang) */}
        {onResetWorkstation && (
          <group position={[-2.95, 0, 1.95]}>
            <mesh
              position={[0, 0.012, 0]}
              scale={[0.38, 1, 0.38]}
              geometry={shadow.geometry}
              material={shadow.material}
              dispose={null}
              raycast={NOOP_RAYCAST}
            />
            <mesh
              position={[0, 0.45, 0]}
              material={getSharedInvisibleHitboxMaterial()}
              dispose={null}
              userData={{
                pangsitInteract: {
                  label: hasWorkInProgress ? "Buang Racikan" : "Tong Sampah",
                  onInteract: onResetWorkstation,
                },
              }}
            >
              <cylinderGeometry args={[0.36, 0.32, 0.96, 12]} />
            </mesh>
            <mesh
              geometry={trashBinGeo}
              material={matteMat}
              dispose={null}
              raycast={NOOP_RAYCAST}
            />
          </group>
        )}
      </>
    );
  }
);
InteractiveKitchenCounter3D.displayName = "InteractiveKitchenCounter3D";
