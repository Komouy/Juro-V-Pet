import {
  getPangsitRecipes,
  type PangsitCookMethod,
  type RecipeId,
} from "./recipeCatalog";
import type { PangsitShopLevel } from "./pangsitUpgradeCatalog";

export type HumanCustomerGender = "male" | "female";
export type HumanBodyPreset =
  | "male-casual"
  | "male-jacket"
  | "female-apron"
  | "female-cardigan";

export interface PangsitCustomerPalette {
  skin: string;
  hair: string;
  outfit: string;
  pants: string;
  accent: string;
}

export interface PangsitCustomer {
  id: string;
  name: string;
  roleTitle: string;
  gender: HumanCustomerGender;
  bodyPreset: HumanBodyPreset;
  palette: PangsitCustomerPalette;
  preferredMethod: PangsitCookMethod;
  favoriteRecipeIds: readonly RecipeId[];
  patienceSeconds: number;
  tipMultiplier: number;
  greetingLine: string;
  happyLine: string;
  secretRecipeId?: RecipeId;
}

export interface PangsitAffinityTier {
  level: 1 | 2 | 3 | 4;
  minServed: number;
  title: string;
  bonusTipCoins: number;
  unlocksSecret: boolean;
}

export const PANGSIT_AFFINITY_TIERS: readonly PangsitAffinityTier[] = [
  { level: 1, minServed: 0, title: "Pembeli Baru", bonusTipCoins: 0, unlocksSecret: false },
  { level: 2, minServed: 2, title: "Kenalan Kedai", bonusTipCoins: 6, unlocksSecret: false },
  { level: 3, minServed: 5, title: "Pelanggan Setia", bonusTipCoins: 14, unlocksSecret: true },
  { level: 4, minServed: 10, title: "Sahabat Kedai", bonusTipCoins: 24, unlocksSecret: true },
] as const;

export const PANGSIT_CUSTOMER_CATALOG: readonly PangsitCustomer[] = [
  {
    id: "raka-kurir",
    name: "Raka",
    roleTitle: "Kurir Kota",
    gender: "male",
    bodyPreset: "male-casual",
    palette: {
      skin: "#E6B89C",
      hair: "#2B211A",
      outfit: "#2563EB",
      pants: "#334155",
      accent: "#F59E0B",
    },
    preferredMethod: "fry",
    favoriteRecipeIds: ["pangsit-ayam-klasik", "pangsit-goreng-renyah", "pangsit-goreng-emas"],
    patienceSeconds: 100,
    tipMultiplier: 1.1,
    greetingLine: "Siang, Juro. Satu porsi pangsit hangat untuk bekal keliling ya.",
    happyLine: "Mantap sekali rasanya. Semangat jualannya ya!",
  },
  {
    id: "nadia-pelukis",
    name: "Nadia",
    roleTitle: "Pelukis Alun-Alun",
    gender: "female",
    bodyPreset: "female-cardigan",
    palette: {
      skin: "#F0C7AC",
      hair: "#4A2C1D",
      outfit: "#D97706",
      pants: "#3F3F46",
      accent: "#FEF3C7",
    },
    preferredMethod: "boil",
    favoriteRecipeIds: ["pangsit-ayam-klasik", "pangsit-kuah-bawang", "pangsit-kuah-rempah"],
    patienceSeconds: 110,
    tipMultiplier: 1.15,
    greetingLine: "Aroma kuah pangsitnya tercium sampai alun-alun. Saya pesan satu ya.",
    happyLine: "Hangat dan sedap, cocok dinikmati sambil melukis.",
  },
  {
    id: "dimas-mahasiswa",
    name: "Dimas",
    roleTitle: "Mahasiswa",
    gender: "male",
    bodyPreset: "male-jacket",
    palette: {
      skin: "#D9A482",
      hair: "#1F1D1B",
      outfit: "#15803D",
      pants: "#1E293B",
      accent: "#DCFCE7",
    },
    preferredMethod: "fry",
    favoriteRecipeIds: ["pangsit-goreng-renyah", "pangsit-kuah-ikan"],
    patienceSeconds: 96,
    tipMultiplier: 1.05,
    greetingLine: "Pangsit gorengnya masih ada? Saya lagi lapar sekali nih.",
    happyLine: "Renyah dan gurih! Besok saya ajak teman mampir lagi.",
  },
  {
    id: "sari-toko-buku",
    name: "Sari",
    roleTitle: "Penjaga Toko Buku",
    gender: "female",
    bodyPreset: "female-apron",
    palette: {
      skin: "#EFC6A8",
      hair: "#2F1E18",
      outfit: "#7C3AED",
      pants: "#312E81",
      accent: "#EDE9FE",
    },
    preferredMethod: "boil",
    favoriteRecipeIds: ["pangsit-ayam-klasik", "pangsit-kuah-bawang", "pangsit-kuah-ikan"],
    patienceSeconds: 108,
    tipMultiplier: 1.12,
    greetingLine: "Halo, saya ingin pangsit kuah hangat sebelum kembali menjaga toko.",
    happyLine: "Kuahnya bening dan harum bawang. Terima kasih banyak!",
  },
  {
    id: "chef-bima",
    name: "Pak Bima",
    roleTitle: "Koki Senior",
    gender: "male",
    bodyPreset: "male-jacket",
    palette: {
      skin: "#CFA07E",
      hair: "#52525B",
      outfit: "#F8FAFC",
      pants: "#1E293B",
      accent: "#DC2626",
    },
    preferredMethod: "boil",
    favoriteRecipeIds: ["pangsit-kuah-ikan", "pangsit-kuah-rempah", "pangsit-kuah-rahasia"],
    patienceSeconds: 104,
    tipMultiplier: 1.3,
    greetingLine: "Mari saya cicipi racikan pangsit kedai ini. Perhatikan tingkat matangnya ya.",
    happyLine: "Kematangan pas dan racikan bumbu seimbang. Kerja bagus!",
    secretRecipeId: "pangsit-kuah-rahasia",
  },
  {
    id: "tara-musisi",
    name: "Tara",
    roleTitle: "Musisi Jalanan",
    gender: "female",
    bodyPreset: "female-cardigan",
    palette: {
      skin: "#E3B291",
      hair: "#5C2D16",
      outfit: "#BE185D",
      pants: "#27272A",
      accent: "#FDE68A",
    },
    preferredMethod: "fry",
    favoriteRecipeIds: [
      "pangsit-ayam-klasik",
      "pangsit-goreng-renyah",
      "pangsit-goreng-emas",
      "pangsit-goreng-rahasia",
    ],
    patienceSeconds: 102,
    tipMultiplier: 1.2,
    greetingLine: "Habis main gitar di alun-alun, paling pas makan pangsit buatan Juro.",
    happyLine: "Lezat sekali! Musik hari ini jadi makin bersemangat.",
    secretRecipeId: "pangsit-goreng-rahasia",
  },
  {
    id: "bagas-arsitek",
    name: "Bagas",
    roleTitle: "Arsitek Taman",
    gender: "male",
    bodyPreset: "male-casual",
    palette: {
      skin: "#D7A07A",
      hair: "#292524",
      outfit: "#0F766E",
      pants: "#334155",
      accent: "#CCFBF1",
    },
    preferredMethod: "boil",
    favoriteRecipeIds: ["pangsit-ayam-klasik", "pangsit-kuah-bawang", "pangsit-kuah-rempah"],
    patienceSeconds: 106,
    tipMultiplier: 1.18,
    greetingLine: "Satu porsi pangsit hangat ya, saya istirahat sebentar dari proyek taman.",
    happyLine: "Pas sekali untuk menghangatkan badan. Terima kasih!",
  },
  {
    id: "clara-florist",
    name: "Clara",
    roleTitle: "Perangkai Bunga",
    gender: "female",
    bodyPreset: "female-apron",
    palette: {
      skin: "#F4CEB4",
      hair: "#6B3A22",
      outfit: "#059669",
      pants: "#1F2937",
      accent: "#FEF9C3",
    },
    preferredMethod: "fry",
    favoriteRecipeIds: ["pangsit-goreng-emas", "pangsit-kuah-bawang"],
    patienceSeconds: 112,
    tipMultiplier: 1.22,
    greetingLine: "Selamat siang, kedainya harum sekali. Boleh pesan satu porsi?",
    happyLine: "Sajian rapi dan sangat enak. Sampai jumpa di pesanan berikutnya!",
  },
] as const;

export function getPangsitCustomerById(id: string): PangsitCustomer | undefined {
  return PANGSIT_CUSTOMER_CATALOG.find((c) => c.id === id);
}

export function resolvePangsitAffinityTier(servedCount: number): PangsitAffinityTier {
  const safe = Number.isFinite(servedCount) ? Math.max(0, Math.floor(servedCount)) : 0;
  let resolved = PANGSIT_AFFINITY_TIERS[0];
  for (const tier of PANGSIT_AFFINITY_TIERS) {
    if (safe >= tier.minServed) {
      resolved = tier;
    }
  }
  return resolved;
}

export interface PangsitOrderTicket {
  ticketId: string;
  customerId: string;
  recipeId: RecipeId;
  preferredMethod: PangsitCookMethod;
  patienceSeconds: number;
  createdAtMs: number;
}

function deterministicHash(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Pure deterministic customer order generator seeded by dateKey + wave offset.
 * Intentionally transient (never persisted to storage per Bagian 0).
 */
export function generateDailyPangsitQueue(params: {
  dateKey: string;
  waveOffset: number;
  count: number;
  pangsitLevel: PangsitShopLevel;
  unlockedSecretRecipeIds?: readonly RecipeId[];
  excludeCustomerIds?: readonly string[];
  guaranteeRecipeId?: RecipeId;
  nowMs?: number;
}): PangsitOrderTicket[] {
  const {
    dateKey,
    waveOffset,
    count,
    pangsitLevel,
    unlockedSecretRecipeIds = [],
    excludeCustomerIds = [],
    guaranteeRecipeId,
    nowMs = Date.now(),
  } = params;

  const unlockedSecrets = new Set<RecipeId>(unlockedSecretRecipeIds);
  const availableRecipes = getPangsitRecipes().filter((recipe) => {
    if (recipe.secretUnlockCustomerId) {
      return unlockedSecrets.has(recipe.id);
    }
    return (recipe.requiredPangsitLevel ?? 1) <= pangsitLevel;
  });

  if (availableRecipes.length === 0) return [];

  const tickets: PangsitOrderTicket[] = [];
  const usedCustomerIds = new Set<string>(excludeCustomerIds);

  for (let i = 0; i < count; i += 1) {
    const slotIndex = waveOffset + i;
    const hCustomer = deterministicHash(`${dateKey}:cust:${slotIndex}`);
    let customerIndex = hCustomer % PANGSIT_CUSTOMER_CATALOG.length;

    // Avoid duplicate customer side-by-side inside the same queue batch
    for (let probe = 0; probe < PANGSIT_CUSTOMER_CATALOG.length; probe += 1) {
      const candidate =
        PANGSIT_CUSTOMER_CATALOG[(customerIndex + probe) % PANGSIT_CUSTOMER_CATALOG.length];
      if (!usedCustomerIds.has(candidate.id)) {
        customerIndex = (customerIndex + probe) % PANGSIT_CUSTOMER_CATALOG.length;
        break;
      }
    }

    const customer = PANGSIT_CUSTOMER_CATALOG[customerIndex];
    usedCustomerIds.add(customer.id);

    const matchingFavorites = availableRecipes.filter((r) =>
      customer.favoriteRecipeIds.includes(r.id)
    );
    const matchingMethod = availableRecipes.filter(
      (r) => r.pangsitMethod === customer.preferredMethod
    );
    const recipePool =
      matchingFavorites.length > 0
        ? matchingFavorites
        : matchingMethod.length > 0
        ? matchingMethod
        : availableRecipes;

    const hRecipe = deterministicHash(`${dateKey}:recipe:${slotIndex}:${customer.id}`);
    const guaranteed =
      i === 0 && guaranteeRecipeId
        ? availableRecipes.find((r) => r.id === guaranteeRecipeId)
        : i === 0 && waveOffset === 0
        ? availableRecipes.find((r) => r.id === "pangsit-ayam-klasik")
        : undefined;
    const recipe = guaranteed ?? recipePool[hRecipe % recipePool.length];

    tickets.push({
      ticketId: `${dateKey}-w${slotIndex}-${customer.id}`,
      customerId: customer.id,
      recipeId: recipe.id,
      preferredMethod: recipe.pangsitMethod ?? customer.preferredMethod,
      patienceSeconds: customer.patienceSeconds,
      createdAtMs: nowMs,
    });
  }

  return tickets;
}
