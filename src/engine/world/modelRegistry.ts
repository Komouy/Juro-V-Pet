/**
 * Central registry for Blender-authored Soft-Clay `.glb` assets in `public/models/`.
 * Assets stay disabled (`enabled: false`) until the corresponding `.glb` file is exported
 * and placed under `public/models/`, guaranteeing zero runtime 404s and seamless procedural fallback.
 */
export type JuroModelAssetId =
  | "juro-pangsit"
  | "pangsit-raw"
  | "pangsit-bowl"
  | "pangsit-plate"
  | "pangsit-customer-base"
  | "warung-pak-koko"
  | "bibi-flora-stall"
  | "pangsit-portal";

export interface JuroModelAssetSpec {
  id: JuroModelAssetId;
  url: string;
  enabled: boolean;
  scale: number;
  yOffset: number;
  maxTrianglesBudget: number;
  maxFileKbBudget: number;
  description: string;
}

export const JURO_MODEL_REGISTRY: Record<JuroModelAssetId, JuroModelAssetSpec> = {
  "juro-pangsit": {
    id: "juro-pangsit",
    url: "/models/characters/juro-pangsit.glb",
    enabled: false,
    scale: 1,
    yOffset: 0,
    maxTrianglesBudget: 3500,
    maxFileKbBudget: 120,
    description: "Model utama karakter Juro Pangsit (soft-clay, tanpa alis).",
  },
  "pangsit-raw": {
    id: "pangsit-raw",
    url: "/models/pangsit/pangsit-raw.glb",
    enabled: true,
    scale: 1,
    yOffset: 0,
    maxTrianglesBudget: 1200,
    maxFileKbBudget: 55,
    description: "Pangsit mentah siluet Juro tanpa wajah untuk papan lipat dan tangan POV.",
  },
  "pangsit-bowl": {
    id: "pangsit-bowl",
    url: "/models/pangsit/pangsit-bowl.glb",
    enabled: true,
    scale: 1,
    yOffset: 0,
    maxTrianglesBudget: 2400,
    maxFileKbBudget: 100,
    description: "Mangkuk pangsit kuah siap saji.",
  },
  "pangsit-plate": {
    id: "pangsit-plate",
    url: "/models/pangsit/pangsit-plate.glb",
    enabled: true,
    scale: 1,
    yOffset: 0,
    maxTrianglesBudget: 2400,
    maxFileKbBudget: 100,
    description: "Piring pangsit goreng renyah dengan sambal.",
  },
  "pangsit-customer-base": {
    id: "pangsit-customer-base",
    url: "/models/characters/pangsit-customer-base.glb",
    enabled: false,
    scale: 1,
    yOffset: 0,
    maxTrianglesBudget: 2800,
    maxFileKbBudget: 110,
    description: "Base mesh pelanggan manusia chibi Toko Pangsit.",
  },
  "warung-pak-koko": {
    id: "warung-pak-koko",
    url: "/models/landmarks/warung-pak-koko.glb",
    enabled: false,
    scale: 1,
    yOffset: 0,
    maxTrianglesBudget: 4500,
    maxFileKbBudget: 150,
    description: "Bangunan Warung Pak Koko di Lembah Utama.",
  },
  "bibi-flora-stall": {
    id: "bibi-flora-stall",
    url: "/models/landmarks/bibi-flora-stall.glb",
    enabled: false,
    scale: 1,
    yOffset: 0,
    maxTrianglesBudget: 3500,
    maxFileKbBudget: 120,
    description: "Kios Benih & Sayur Bibi Flora.",
  },
  "pangsit-portal": {
    id: "pangsit-portal",
    url: "/models/landmarks/pangsit-portal.glb",
    enabled: false,
    scale: 1,
    yOffset: 0,
    maxTrianglesBudget: 3200,
    maxFileKbBudget: 110,
    description: "Gerbang Portal menuju Toko Pangsit di ujung sungai.",
  },
};

export function getRegisteredModelSpec(id: JuroModelAssetId): JuroModelAssetSpec {
  return JURO_MODEL_REGISTRY[id];
}

export function isModelAssetEnabled(id: JuroModelAssetId): boolean {
  return JURO_MODEL_REGISTRY[id].enabled;
}
