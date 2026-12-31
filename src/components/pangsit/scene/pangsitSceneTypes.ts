import type React from "react";
import type * as THREE from "three";
import type { PangsitOrderTicket } from "../../../data/pangsitCustomerCatalog";
import type { PangsitCookMethod, RecipeId } from "../../../data/recipeCatalog";
import type { PangsitShopLevel } from "../../../data/pangsitUpgradeCatalog";
import type { PangsitCookQuality } from "../../../stores/cookingStore";

export type PangsitHeldItem =
  | { kind: "ingredient"; key: string; label: string; color: string }
  | { kind: "filling"; label: string }
  | { kind: "raw_pangsit"; label: string }
  | {
      kind: "cooked_pangsit";
      recipeId: RecipeId;
      method: PangsitCookMethod;
      quality: PangsitCookQuality;
      label: string;
    };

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
  highlightedIngredientKeys?: ReadonlySet<string>;
  counterIngredients: CounterIngredientToken[];
  mixingFilledCount: number;
  mixingTotalCount: number;
  mixingStirCount: number;
  canStirBowl: boolean;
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
