import type React from "react";
import type * as THREE from "three";
import type { PangsitOrderTicket } from "../../../data/pangsitCustomerCatalog";
import type { PangsitCookMethod, RecipeId } from "../../../data/recipeCatalog";
import type { PangsitShopLevel } from "../../../data/pangsitUpgradeCatalog";
import type { PangsitCookQuality } from "../../../stores/cookingStore";
import type { PartnerPangsitChefState } from "../../../ports/pangsitSyncPort";

export type PangsitHeldItem =
  | { kind: "ingredient"; key: string; label: string; color: string; isChopped?: boolean }
  | { kind: "filling"; label: string }
  | { kind: "raw_pangsit"; label: string }
  | {
      kind: "cooked_pangsit";
      recipeId: RecipeId;
      method: PangsitCookMethod;
      quality: PangsitCookQuality;
      label: string;
    };

export interface PangsitChopState {
  key: string;
  label: string;
  color: string;
  chops: number;
  maxChops: number;
  pulseNonce: number;
}

export interface CounterIngredientToken {
  key: string;
  label: string;
  color: string;
  isUsed: boolean;
  hasStock: boolean;
  stockCount: number;
  isExtra?: boolean;
}

export interface CookZoneThresholds {
  normalMin: number;
  normalMax: number;
  perfectMin: number;
  perfectMax: number;
}

export type PangsitCameraPreset =
  | "overview"
  | "ingredients"
  | "prep"
  | "stove"
  | "customers";

export interface PangsitWalkInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  /** Vektor analog kontinu [-1..1] untuk gerakan 360 derajat / miring di mobile. */
  moveX?: number;
  moveY?: number;
}

export interface PangsitPlayerPose {
  x: number;
  z: number;
  speed: number;
  walkPhase: number;
}

export const DEFAULT_CAMERA_POS: [number, number, number] = [0, 2.28, 3.85];
export const MOBILE_LANDSCAPE_CAMERA_POS: [number, number, number] = [0, 2.34, 4.05];

export const PANGSIT_CAMERA_CONFIG = {
  position: DEFAULT_CAMERA_POS,
  fov: 46,
  near: 0.1,
  far: 72,
};

export interface PangsitCrosshairAction {
  label: string;
  onInteract: () => void;
}

export interface PangsitShopScene3DProps {
  pangsitLevel: PangsitShopLevel;
  tickets: PangsitOrderTicket[];
  leavingTicketIds: ReadonlySet<string>;
  nowMs: number;
  craftedRecipeId: RecipeId | null;
  preferredMethod?: PangsitCookMethod;
  phase: "mixing" | "wrapping" | "cooking" | "ready_to_serve" | "poor_decision";
  heldItem: PangsitHeldItem | null;
  actionPulseNonce: number;
  cameraPreset?: PangsitCameraPreset;
  cameraPresetNonce?: number;
  walkInputRef?: React.RefObject<PangsitWalkInput>;
  isModalOpen?: boolean;
  onPointerLockChange?: (locked: boolean) => void;
  onCrosshairLabelChange?: (label: string | null) => void;
  crosshairInteractRef?: React.RefObject<(() => boolean) | null>;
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
  liveCookingState: {
    method: PangsitCookMethod;
    isCooking: boolean;
  };
  pendingPoorMethod: PangsitCookMethod;
  cookProgressRef: React.RefObject<number>;
  cookZones: CookZoneThresholds;
  celebratingTicketId: string | null;
  onClickCustomer: (ticket: PangsitOrderTicket) => void;
  onClickIngredient: (token: CounterIngredientToken) => void;
  onClickMixingBowl: () => void;
  onClickWrappingBoard: () => void;
  onClickPot: () => void;
  onClickWok: () => void;
  onLiftCooked: () => void;
  onDiscardPoor: () => void;
  onServePoor: () => void;
  onReleaseHeldItem: () => void;
  onResetWorkstation?: () => void;
  hasWorkInProgress?: boolean;
  onOpenRecipeBook: () => void;
  onReturnToValley?: () => void;
  partnerChef?: PartnerPangsitChefState | null;
  partnerSkinId?: string;
}

export interface SharedHumanAssets {
  headGeo: THREE.SphereGeometry;
  hairCrownGeo: THREE.SphereGeometry;
  hairBangGeo: THREE.BufferGeometry;
  hairBunGeo: THREE.SphereGeometry;
  hairBackGeo: THREE.BufferGeometry;
  chefToqueRimGeo: THREE.CylinderGeometry;
  chefToquePuffGeo: THREE.SphereGeometry;
  torsoGeo: THREE.BufferGeometry;
  collarGeo: THREE.TorusGeometry;
  armGeo: THREE.BufferGeometry;
  forearmGeo: THREE.BufferGeometry;
  handGeo: THREE.SphereGeometry;
  legGeo: THREE.BufferGeometry;
  eyeGeo: THREE.SphereGeometry;
  eyeHighlightGeo: THREE.SphereGeometry;
  happyEyeGeo: THREE.TorusGeometry;
  browGeo: THREE.BufferGeometry;
  smileMouthGeo: THREE.TorusGeometry;
  frownMouthGeo: THREE.TorusGeometry;
  flatMouthGeo: THREE.BufferGeometry;
  blushGeo: THREE.SphereGeometry;
  eyeMat: THREE.MeshBasicMaterial;
  browMat: THREE.MeshBasicMaterial;
  mouthMat: THREE.MeshBasicMaterial;
  whiteMat: THREE.MeshBasicMaterial;
  blushMat: THREE.MeshBasicMaterial;
  angryBlushMat: THREE.MeshBasicMaterial;
  toqueMat: THREE.MeshStandardMaterial;
}
