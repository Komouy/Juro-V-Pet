// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup, act, renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import * as THREE from "three";
import {
  createLatheVesselGeometry,
  createSoftBoxGeometry,
  mergeDioramaParts,
} from "../src/engine/world/softDioramaKit";
import {
  ChoppedIngredientModel3D,
  IngredientModel3D,
} from "../src/components/pangsit/PangsitProps3D";
import { InteractiveShelfSlot } from "../src/components/ui/InteractiveShelfSlot";
import { useViewportLandmarkMenus } from "../src/components/pet/viewport/useViewportLandmarkMenus";
import {
  registerStageScene,
  subscribeStage,
  unregisterStageScene,
} from "../src/components/pet/viewport/persistentWebGLStageStore";
import { resolveFarmPlotEntryPoint } from "../src/core/controls/controlIntents";
import {
  FLORA_KIOSK_TIERS,
  SEED_CATALOG,
  getDirectCropBuyPrice,
  getSeedById,
} from "../src/data/farmCatalog";
import { CRYSTAL_CATALOG, SHOP_PANTRY_ITEMS } from "../src/data/economyCatalog";
import { WARUNG_UPGRADE_TIERS } from "../src/data/warungUpgradeCatalog";
import { getEffectiveConsumablePrice } from "../src/domain/economy/warungUpgrades";
import { VALLEY_ORDER_POOL } from "../src/data/valleyOrdersCatalog";
import { FLORA_DAILY_REQUESTS, KOKO_DAILY_REQUESTS } from "../src/data/npcSocialCatalog";
import {
  getDirectFishBuyPrice,
  getFishById,
  getRubahShopFish,
} from "../src/engine/fishing/fishCatalog";
import { VISITOR_CATALOG } from "../src/data/visitorCatalog";
import { SeedShopModal } from "../src/components/farm/SeedShopModal";
import { VisitorTradeModal } from "../src/components/visitors/VisitorTradeModal";
import { BackpackModal } from "../src/components/inventory/BackpackModal";
import { usePetStore } from "../src/stores/petStore";
import {
  getCampfireRecipes,
  getPangsitOrderDisplayName,
  getPangsitRecipes,
  getRecipeById,
  resolvePangsitRecipeFromMix,
} from "../src/data/recipeCatalog";
import { WrappingStage } from "../src/components/pangsit/WrappingStage";
import { CookingStage } from "../src/components/pangsit/CookingStage";
import { PangsitRecipeBookModal } from "../src/components/pangsit/PangsitRecipeBookModal";
import { PangsitShopHudOverlays } from "../src/components/pangsit/PangsitShopHudOverlays";
import { usePangsitCounterTokens } from "../src/components/pangsit/usePangsitCounterTokens";
import { JuroAnalogJoystick } from "../src/components/ui/JuroAnalogJoystick";
import {
  consumePangsitIngredientKeys,
  useCookingStore,
} from "../src/stores/cookingStore";
import {
  PANGSIT_UPGRADE_TIERS,
  sanitizePangsitLevel,
} from "../src/data/pangsitUpgradeCatalog";
import {
  PANGSIT_CUSTOMER_CATALOG,
  generateDailyPangsitQueue,
  resolvePangsitAffinityTier,
} from "../src/data/pangsitCustomerCatalog";
import { useFarmStore } from "../src/stores/farmStore";
import { useGameStore } from "../src/stores/gameStore";
import { useMilestoneStore } from "../src/stores/milestoneStore";
import { usePersonalityStore } from "../src/stores/personalityStore";
import { useSocialRitualStore } from "../src/stores/socialRitualStore";
import { domainEvents } from "../src/core/events/domainEvents";
import { sanitizeSocialRitualState } from "../src/domain/pet/dailyRitualEngine";

describe("Toko Pangsit — Data, Logic, Persistence & Integrasi Sistem", () => {
  beforeEach(() => {
    localStorage.clear();
    useFarmStore.getState().resetFarm();
    useCookingStore.getState().resetCooking();
    useMilestoneStore.getState().resetMilestones();
    usePersonalityStore.getState().resetPersonality();
    useSocialRitualStore.getState().resetSocialRitual("2026-12-30");
    useGameStore.setState({
      coins: 100,
      pangsitLevel: 1,
      pantryInventory: { chicken: 10, egg: 10, tapioca: 10, seasoning: 10 },
      caughtFish: {},
      logs: [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("menyediakan benih bahan pangsit di katalog Bibi Flora dan menghapus stroberi, melon, labu, serta bunga bintang", () => {
    const garlic = getSeedById("garlic");
    const scallion = getSeedById("scallion");
    const cabbage = getSeedById("cabbage");
    const ginger = getSeedById("ginger");
    const chili = getSeedById("chili");
    expect(garlic?.requiredFloraLevel).toBe(1);
    expect(scallion?.requiredFloraLevel).toBe(1);
    expect(cabbage?.requiredFloraLevel).toBe(2);
    expect(ginger?.requiredFloraLevel).toBe(3);
    expect(chili?.requiredFloraLevel).toBe(4);
    expect(garlic?.cropName).toBe("Bawang Putih");
    expect(scallion?.cropName).toBe("Daun Bawang");

    // 4 tanaman non-pangsit harus benar-benar dihapus dari katalog Bibi Flora
    expect(getSeedById("strawberry")).toBeNull();
    expect(getSeedById("melon")).toBeNull();
    expect(getSeedById("honey-pumpkin")).toBeNull();
    expect(getSeedById("star-flower")).toBeNull();
  });

  it("memisahkan cookingMethod antara campfire dan pangsit-pot dalam satu katalog resep", () => {
    const campfire = getCampfireRecipes();
    const pangsit = getPangsitRecipes();
    expect(campfire.length).toBeGreaterThanOrEqual(8);
    expect(pangsit.length).toBeGreaterThanOrEqual(7);
    expect(campfire.every((r) => r.cookingMethod === "campfire")).toBe(true);
    expect(pangsit.every((r) => r.cookingMethod === "pangsit-pot")).toBe(true);
    // Resep pembuka Pangsit Ayam Klasik langsung bisa dimasak tanpa bahan kebun
    expect(useCookingStore.getState().canCook("pangsit-ayam-klasik")).toBe(true);
  });

  it("menghasilkan antrian pelanggan manusia cowok/cewek secara deterministik tanpa disimpan ke storage", () => {
    const hasMale = PANGSIT_CUSTOMER_CATALOG.some((c) => c.gender === "male");
    const hasFemale = PANGSIT_CUSTOMER_CATALOG.some((c) => c.gender === "female");
    expect(hasMale).toBe(true);
    expect(hasFemale).toBe(true);

    const waveA = generateDailyPangsitQueue({
      dateKey: "2026-12-30",
      waveOffset: 0,
      count: 3,
      pangsitLevel: 1,
      nowMs: 1000,
    });
    const waveB = generateDailyPangsitQueue({
      dateKey: "2026-12-30",
      waveOffset: 0,
      count: 3,
      pangsitLevel: 1,
      nowMs: 1000,
    });
    expect(waveA).toEqual(waveB);
    expect(waveA).toHaveLength(3);
    // Semua pelanggan dalam 1 gelombang unik
    expect(new Set(waveA.map((t) => t.customerId)).size).toBe(3);
  });

  it("meng-upgrade pangsitLevel di gameStore dan membatasi sanitizer ke rentang 1..4", () => {
    expect(sanitizePangsitLevel(-3)).toBe(1);
    expect(sanitizePangsitLevel("invalid")).toBe(1);
    expect(sanitizePangsitLevel(99)).toBe(4);

    // Koin belum cukup (100 < 180)
    const fail = useGameStore.getState().upgradePangsitShop();
    expect(fail.ok).toBe(false);
    expect(fail.reason).toBe("coins");

    // Tambah koin dan upgrade hingga Lv. 4
    useGameStore.setState({ coins: 5000 });
    const lv2 = useGameStore.getState().upgradePangsitShop();
    expect(lv2.ok).toBe(true);
    expect(lv2.newLevel).toBe(2);
    expect(useGameStore.getState().pangsitLevel).toBe(2);
    expect(useGameStore.getState().coins).toBe(5000 - PANGSIT_UPGRADE_TIERS[1].coinCost);

    useGameStore.getState().upgradePangsitShop();
    useGameStore.getState().upgradePangsitShop();
    expect(useGameStore.getState().pangsitLevel).toBe(4);

    const maxRes = useGameStore.getState().upgradePangsitShop();
    expect(maxRes.ok).toBe(false);
    expect(maxRes.reason).toBe("max");
  });

  it("memasak pangsit untuk Juro ke cookedInventory yang sama dan mengonsumsi bahan kebun", () => {
    useFarmStore.setState({
      cropInventory: {
        "garlic::normal": { key: "garlic::normal", seedId: "garlic", mutation: "normal", count: 2 },
        "scallion::normal": {
          key: "scallion::normal",
          seedId: "scallion",
          mutation: "normal",
          count: 2,
        },
      },
    });

    expect(useCookingStore.getState().canCook("pangsit-kuah-bawang")).toBe(true);
    const res = useCookingStore.getState().cookPangsitForJuro("pangsit-kuah-bawang", "perfect");
    expect(res.ok).toBe(true);
    expect(res.portionsAdded).toBe(2);
    expect(useCookingStore.getState().cookedInventory["pangsit-kuah-bawang"]).toBe(2);
    expect(useFarmStore.getState().cropInventory["garlic::normal"]?.count).toBe(1);
    expect(useMilestoneStore.getState().localCounters.cook).toBe(1);
  });

  it("menyajikan pesanan NPC: bayar 50% tanpa tip saat poor, penuh + tip saat perfect, emit event, dan buka resep rahasia", () => {
    useFarmStore.setState({
      cropInventory: {
        "garlic::normal": { key: "garlic::normal", seedId: "garlic", mutation: "normal", count: 10 },
        "scallion::normal": {
          key: "scallion::normal",
          seedId: "scallion",
          mutation: "normal",
          count: 10,
        },
      },
    });

    const events: Array<{ recipeId: string; quality: string; coinsEarned: number }> = [];
    const unsub = domainEvents.on("pangsit:served", (payload) => {
      events.push({
        recipeId: payload.recipeId,
        quality: payload.quality,
        coinsEarned: payload.coinsEarned,
      });
    });

    const recipe = getRecipeById("pangsit-kuah-bawang")!;

    // 1) Kualitas poor -> 50% harga, 0 tip
    const poorRes = useCookingStore.getState().servePangsitOrder({
      recipeId: "pangsit-kuah-bawang",
      customerId: "chef-bima",
      method: "boil",
      quality: "poor",
    });
    expect(poorRes.ok).toBe(true);
    expect(poorRes.tipCoins).toBe(0);
    expect(poorRes.coinsEarned).toBe(Math.round(recipe.sellPrice * 0.5));

    // 2) Kualitas perfect -> harga penuh + tip
    const perfRes = useCookingStore.getState().servePangsitOrder({
      recipeId: "pangsit-kuah-bawang",
      customerId: "chef-bima",
      method: "boil",
      quality: "perfect",
    });
    expect(perfRes.ok).toBe(true);
    expect(perfRes.baseCoins).toBe(recipe.sellPrice);
    expect(perfRes.tipCoins).toBeGreaterThan(0);

    // 3) Layani Pak Bima hingga 5x -> naik ke Pelanggan Setia & buka resep rahasia
    for (let i = 0; i < 3; i += 1) {
      useCookingStore.getState().servePangsitOrder({
        recipeId: "pangsit-kuah-bawang",
        customerId: "chef-bima",
        method: "boil",
        quality: "perfect",
      });
    }

    unsub();

    expect(events).toHaveLength(5);
    expect(useMilestoneStore.getState().localCounters.cook).toBe(5);
    expect(
      usePersonalityStore
        .getState()
        .episodicMemory.some((m) => m.category === "pangsit")
    ).toBe(true);

    const bimaStat = useSocialRitualStore.getState().getPangsitCustomerStat("chef-bima");
    expect(bimaStat.servedCount).toBe(5);
    expect(resolvePangsitAffinityTier(bimaStat.servedCount).unlocksSecret).toBe(true);
    expect(useSocialRitualStore.getState().getUnlockedSecretPangsitRecipeIds()).toContain(
      "pangsit-kuah-rahasia"
    );

    // Sanitasi pangsitCustomerStats pada jalur socialRitual berjalan aman
    const sanitized = sanitizeSocialRitualState(
      {
        pangsitCustomerStats: {
          "chef-bima": { servedCount: 5, perfectCount: 99 },
          "invalid-id": { servedCount: 10, perfectCount: 5 },
        },
      },
      "2026-12-30"
    );
    expect(sanitized.pangsitCustomerStats["chef-bima"]).toEqual({
      servedCount: 5,
      perfectCount: 5,
    });
    expect(sanitized.pangsitCustomerStats["invalid-id"]).toBeUndefined();
  });

  it("menghormati excludeCustomerIds agar pelanggan pengganti tidak duplikat di antrian (B3)", () => {
    const initial = generateDailyPangsitQueue({
      dateKey: "2026-12-30",
      waveOffset: 0,
      count: 3,
      pangsitLevel: 1,
      nowMs: 1000,
    });
    const activeIds = initial.map((t) => t.customerId);
    const replacement = generateDailyPangsitQueue({
      dateKey: "2026-12-30",
      waveOffset: 0,
      count: 2,
      pangsitLevel: 1,
      excludeCustomerIds: activeIds,
      nowMs: 2000,
    });

    expect(replacement).toHaveLength(2);
    for (const ticket of replacement) {
      expect(activeIds).not.toContain(ticket.customerId);
    }
    expect(new Set(replacement.map((t) => t.customerId)).size).toBe(2);
  });

  it("membatalkan timer onComplete di WrappingStage bila di-unmount sebelum 160ms (I1)", () => {
    vi.useFakeTimers();
    const recipe = getRecipeById("pangsit-kuah-bawang")!;
    const onComplete = vi.fn();
    const onCancel = vi.fn();

    const { getByTestId, unmount } = render(
      <WrappingStage recipe={recipe} onComplete={onComplete} onCancel={onCancel} />
    );

    fireEvent.click(getByTestId("wrap-scoop-btn"));
    const foldBtn = getByTestId("wrap-fold-btn");
    fireEvent.click(foldBtn);
    fireEvent.click(foldBtn);
    fireEvent.click(foldBtn);
    // Klik ekstra setelah langkah 3 harus diabaikan
    fireEvent.click(foldBtn);

    unmount();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("tidak memicu onLiveVisualChange per-frame di CookingStage dan mendukung tombol Space (B2 & I3)", () => {
    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockReturnValue(1000);

    const recipe = getRecipeById("pangsit-kuah-bawang")!;
    const onFinish = vi.fn();
    const onLiveVisualChange = vi.fn();

    const { getByTestId } = render(
      <CookingStage
        recipe={recipe}
        preferredMethod="boil"
        pangsitLevel={1}
        mode="juro"
        onFinish={onFinish}
        onDiscardAndRetry={() => {}}
        onLiveVisualChange={onLiveVisualChange}
      />
    );

    // 1x pada mount awal (isCooking: false)
    expect(onLiveVisualChange).toHaveBeenCalledTimes(1);

    fireEvent.click(getByTestId("cook-start-btn"));
    // 1x saat transisi ke isCooking: true
    expect(onLiveVisualChange).toHaveBeenCalledTimes(2);

    // Simulasikan 5 frame RAF berturut-turut -> onLiveVisualChange TIDAK boleh dipanggil ulang
    act(() => {
      for (let i = 1; i <= 5; i += 1) {
        const cb = rafCallbacks.shift();
        cb?.(1000 + i * 650);
      }
    });
    expect(onLiveVisualChange).toHaveBeenCalledTimes(2);

    // Tekan Space -> mengangkat pangsit dan memanggil onFinish
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    });
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0][0].method).toBe("boil");
  });

  it("mencegah soft-lock antrian di gelombang lanjutan lewat guaranteeRecipeId dan menghitung tip expectedMethod", () => {
    const waveLater = generateDailyPangsitQueue({
      dateKey: "2026-12-30",
      waveOffset: 9,
      count: 1,
      pangsitLevel: 1,
      guaranteeRecipeId: "pangsit-ayam-klasik",
      nowMs: 5000,
    });
    expect(waveLater).toHaveLength(1);
    expect(waveLater[0].recipeId).toBe("pangsit-ayam-klasik");
    expect(useCookingStore.getState().canCook(waveLater[0].recipeId)).toBe(true);

    // Pangsit Ayam Klasik mendukung metode sesuai expectedMethod pelanggan (boil atau fry)
    const matched = useCookingStore.getState().servePangsitOrder({
      recipeId: "pangsit-ayam-klasik",
      customerId: "raka-kurir",
      method: "fry",
      expectedMethod: "fry",
      quality: "perfect",
    });
    const mismatched = useCookingStore.getState().servePangsitOrder({
      recipeId: "pangsit-ayam-klasik",
      customerId: "raka-kurir",
      method: "boil",
      expectedMethod: "fry",
      quality: "perfect",
    });
    expect(matched.ok).toBe(true);
    expect(mismatched.ok).toBe(true);
    expect(matched.tipCoins).toBeGreaterThan(mismatched.tipCoins);
  });

  it("mencocokkan racikan bahan dapur bebas ke resep pangsit yang tepat dan membedakan nama kuah/goreng", () => {
    const baseKeys = [
      "pantry:chicken",
      "pantry:egg",
      "pantry:tapioca",
      "pantry:seasoning",
    ];

    // Belum lengkap 4 bahan dasar -> null
    expect(resolvePangsitRecipeFromMix(baseKeys.slice(0, 3))).toBeNull();

    // 4 bahan dasar saja -> Pangsit Ayam Klasik
    const classic = resolvePangsitRecipeFromMix(baseKeys);
    expect(classic?.id).toBe("pangsit-ayam-klasik");
    expect(getPangsitOrderDisplayName(classic!, "boil")).toBe("Pangsit Ayam Kuah");
    expect(getPangsitOrderDisplayName(classic!, "fry")).toBe("Pangsit Ayam Goreng");

    // 4 bahan dasar + Bawang Putih + Daun Bawang -> Pangsit Kuah Bawang
    const garlicScallion = resolvePangsitRecipeFromMix([
      ...baseKeys,
      "crop:scallion",
      "crop:garlic",
    ]);
    expect(garlicScallion?.id).toBe("pangsit-kuah-bawang");
    expect(getPangsitOrderDisplayName(garlicScallion!, "boil")).toBe("Pangsit Kuah Bawang");

    // Kombinasi tambahan tidak lengkap -> null agar bahan kebun tidak terbuang sia-sia
    expect(resolvePangsitRecipeFromMix([...baseKeys, "crop:garlic"])).toBeNull();
  });

  it("memblokir memasak bila stok bahan dapur pangsit habis dan mengizinkan isi ulang lewat Warung Pak Koko", () => {
    useGameStore.setState({
      coins: 100,
      warungLevel: 1,
      pantryInventory: { chicken: 0, egg: 1, tapioca: 1, seasoning: 1 },
    });

    // Daging Ayam habis -> tidak bisa memasak atau menyajikan
    expect(useCookingStore.getState().canCook("pangsit-ayam-klasik")).toBe(false);
    const blocked = useCookingStore.getState().servePangsitOrder({
      recipeId: "pangsit-ayam-klasik",
      customerId: "raka-kurir",
      method: "boil",
      quality: "perfect",
    });
    expect(blocked.ok).toBe(false);

    // Beli Daging Ayam di Warung Pak Koko -> stok bertambah & bisa memasak lagi
    const bought = useGameStore.getState().buyPantryItem("chicken", 2);
    expect(bought).toBe(true);
    expect(useGameStore.getState().pantryInventory.chicken).toBe(2);
    expect(useCookingStore.getState().canCook("pangsit-ayam-klasik")).toBe(true);

    const served = useCookingStore.getState().servePangsitOrder({
      recipeId: "pangsit-ayam-klasik",
      customerId: "raka-kurir",
      method: "boil",
      quality: "perfect",
    });
    expect(served.ok).toBe(true);
    // Menyajikan mengonsumsi 1 unit dari masing-masing bahan dasar
    expect(useGameStore.getState().pantryInventory.chicken).toBe(1);
    expect(useGameStore.getState().pantryInventory.egg).toBe(0);
    expect(useCookingStore.getState().canCook("pangsit-ayam-klasik")).toBe(false);
  });

  it("menampilkan seluruh resep pangsit di PangsitRecipeBookModal lengkap dengan badge Dipesan dan stok tanpa rasio X/Y", () => {
    const onClose = vi.fn();
    const { getByTestId, getByText } = render(
      <PangsitRecipeBookModal
        isOpen={true}
        pangsitLevel={1}
        unlockedSecretRecipeIds={[]}
        activeOrderedRecipeIds={["pangsit-kuah-bawang"]}
        onClose={onClose}
      />
    );

    const modal = getByTestId("pangsit-recipe-book-modal");
    expect(getByText("Buku Resep")).toBeTruthy();
    expect(getByText("Pangsit Ayam Klasik")).toBeTruthy();
    expect(getByText("Pangsit Kuah Bawang")).toBeTruthy();
    expect(modal.textContent).toContain("Dipesan");
    // Tidak boleh ada rasio pecahan X/Y di antarmuka Buku Resep
    expect(modal.textContent).not.toMatch(/\d+\/\d+/);
  });

  it("menyinkronkan Ramuan dan Bahan Pangsit ke Ransel sehingga Ramuan bisa langsung dipakai kapan saja", () => {
    usePetStore.setState({ energy: 30, hunger: 60, happiness: 60, affection: 60 });
    useGameStore.setState({
      foodInventory: {},
      potionInventory: { "potion-sleep": 1, "potion-hunger": 0, "potion-affection": 0 },
      pantryInventory: { chicken: 4, egg: 0, tapioca: 0, seasoning: 0 },
    });

    const { getByRole, getByText } = render(
      <MemoryRouter>
        <BackpackModal
          isOpen={true}
          onClose={vi.fn()}
          onFeedFood={vi.fn()}
          onPlayToy={vi.fn()}
          onFeedFish={vi.fn()}
        />
      </MemoryRouter>
    );

    // Pindah ke tab Makan pada Ransel
    fireEvent.click(getByRole("button", { name: /Makan/i }));
    expect(getByRole("button", { name: "Ramuan Tidur" })).toBeTruthy();
    expect(getByRole("button", { name: "Daging Ayam" })).toBeTruthy();

    // Pakai Ramuan Tidur langsung dari Ransel -> energi pulih & stok berkurang
    fireEvent.click(getByRole("button", { name: "Ramuan Tidur" }));
    fireEvent.click(getByRole("button", { name: "Pakai" }));
    expect(useGameStore.getState().potionInventory["potion-sleep"]).toBe(0);
    expect(usePetStore.getState().energy).toBe(100);

    // Pilih Bahan Pangsit -> tampilkan label bahan dasar & tombol menuju Toko Pangsit
    fireEvent.click(getByRole("button", { name: "Daging Ayam" }));
    expect(getByText("Bahan dasar Toko Pangsit")).toBeTruthy();
    expect(getByRole("button", { name: "Toko Pangsit" })).toBeTruthy();
  });

  it("menjaga keseimbangan ekonomi bahan Warung, Sayur Bibi Flora, dan Ikan Rubah Lentera tanpa celah arbitrase namun tetap profit saat jual pangsit", () => {
    // 1) Harga bahan dasar Warung lebih mahal (total >= 40 koin di Warung Lv.1)
    const pantryBaseCost = SHOP_PANTRY_ITEMS.reduce((sum, item) => sum + item.price, 0);
    expect(pantryBaseCost).toBeGreaterThanOrEqual(40);

    // 2) Semua sayuran Bibi Flora lebih mahal daripada harga jual mentah (zero arbitrase) dan lebih mahal daripada benih
    for (const seed of SEED_CATALOG) {
      const directPrice = getDirectCropBuyPrice(seed);
      expect(directPrice).toBeGreaterThan(seed.sellPrice);
      expect(directPrice).toBeGreaterThan(seed.seedPrice);
    }

    // 3) Semua ikan Rubah Lentera lebih mahal daripada harga jual mentah dan tidak menjual Epik/Legendaris (lindungi barter Berlian)
    const rubahFish = getRubahShopFish();
    expect(rubahFish.length).toBe(3);
    for (const fish of rubahFish) {
      const directPrice = getDirectFishBuyPrice(fish);
      expect(directPrice).not.toBeNull();
      expect(directPrice!).toBeGreaterThan(fish.sellPrice);
      expect(fish.rarity).not.toBe("Epik");
      expect(fish.rarity).not.toBe("Legendaris");
    }
    expect(getDirectFishBuyPrice("pelangi-air-terjun")).toBeNull();
    expect(getDirectFishBuyPrice("koi-mistis")).toBeNull();
    expect(getDirectFishBuyPrice("iwak-tempe")).toBeNull();

    // 4) Setiap resep pangsit tetap menghasilkan profit positif walau seluruh bahan dibeli langsung (termasuk ikan termahal di Rubah)
    const maxRubahFishPrice = Math.max(
      ...rubahFish.map((fish) => getDirectFishBuyPrice(fish) ?? 0)
    );
    for (const recipe of getPangsitRecipes()) {
      const extraCost = recipe.ingredients.reduce((sum, ing) => {
        if (ing.kind === "any_fish") return sum + maxRubahFishPrice * ing.qty;
        const seed = ing.seedId ? getSeedById(ing.seedId) : null;
        return sum + (seed ? getDirectCropBuyPrice(seed) * ing.qty : 0);
      }, 0);
      const totalDirectCost = pantryBaseCost + extraCost;
      expect(recipe.sellPrice).toBeGreaterThan(totalDirectCost);
    }
  });

  it("mengizinkan pembelian sayuran langsung di tab Sayur Bibi Flora sesuai level kios dan menyimpan sebagai mutasi normal", () => {
    useGameStore.setState({ coins: 500 });
    useFarmStore.getState().setFloraLevel(1);

    // Cabai Merah terkunci di Kios Lv.1
    expect(useFarmStore.getState().buyDirectCrop("chili", 1)).toBe(false);

    const { getByRole, container } = render(
      <SeedShopModal isOpen={true} onClose={vi.fn()} />
    );

    fireEvent.click(getByRole("button", { name: "Sayur" }));
    expect(container.textContent ?? "").not.toMatch(/\d+\s*\/\s*\d+/);

    const garlicPrice = getDirectCropBuyPrice(getSeedById("garlic")!);
    fireEvent.click(getByRole("button", { name: "Beli Bawang Putih ×1" }));

    expect(useGameStore.getState().coins).toBe(500 - garlicPrice);
    expect(useFarmStore.getState().cropInventory["garlic::normal"]?.count).toBe(1);
    expect(useFarmStore.getState().cropInventory["garlic::normal"]?.mutation).toBe("normal");
  });

  it("mengizinkan pembelian ikan bahan pangsit di tab Ikan Rubah Lentera tanpa membuka skin pancingan atau menjual ikan Epik/Legendaris", () => {
    useGameStore.setState({
      coins: 500,
      caughtFish: {},
      unlockedSkins: ["classic-orange"],
    });

    // Ikan Epik/Legendaris tidak dapat dibeli lewat koin
    expect(useGameStore.getState().buyFish("koi-mistis", 1)).toBe(false);
    expect(useGameStore.getState().buyFish("iwak-tempe", 1)).toBe(false);

    const fox = VISITOR_CATALOG.find((v) => v.id === "lantern-fox")!;
    const { getByRole, container } = render(
      <VisitorTradeModal visitor={fox} onClose={vi.fn()} />
    );

    fireEvent.click(getByRole("button", { name: /Ikan/i }));
    expect(container.textContent ?? "").not.toMatch(/\d+\s*\/\s*\d+/);

    const masPrice = getDirectFishBuyPrice("mas-lembah")!;
    fireEvent.click(getByRole("button", { name: "Beli Ikan Mas Lembah ×1" }));

    expect(useGameStore.getState().coins).toBe(500 - masPrice);
    expect(useGameStore.getState().caughtFish["mas-lembah"]).toEqual({
      count: 1,
      bestWeight: 0,
    });
    // Membeli ikan tidak boleh membuka skin hadiah memancing
    expect(useGameStore.getState().unlockedSkins).not.toContain("cat-cream-cake");
  });

  it("menjaga sinkronisasi penuh ekonomi lintas modul (Warung, Bibi Flora, Toko Pangsit, Api Unggun, Pesanan Lembah, dan Permintaan Harian)", () => {
    // 1) Diskon Warung Lv.1 -> Lv.4 benar-benar menurunkan biaya modal bahan dasar pangsit di setiap tingkat
    const pantryTotalByLevel = ([1, 2, 3, 4] as const).map((lvl) =>
      SHOP_PANTRY_ITEMS.reduce(
        (sum, item) => sum + getEffectiveConsumablePrice(item.price, lvl),
        0
      )
    );
    expect(pantryTotalByLevel[0]).toBeGreaterThan(pantryTotalByLevel[1]);
    expect(pantryTotalByLevel[1]).toBeGreaterThan(pantryTotalByLevel[2]);
    expect(pantryTotalByLevel[2]).toBeGreaterThan(pantryTotalByLevel[3]);

    // 2) Tangga biaya upgrade Pangsit <= Bibi Flora <= Warung terurut rapi dan meningkat di tiap level
    for (let idx = 1; idx < 4; idx += 1) {
      expect(PANGSIT_UPGRADE_TIERS[idx].coinCost).toBeGreaterThan(
        PANGSIT_UPGRADE_TIERS[idx - 1].coinCost
      );
      expect(PANGSIT_UPGRADE_TIERS[idx].coinCost).toBeLessThanOrEqual(
        FLORA_KIOSK_TIERS[idx].coinCost
      );
      expect(FLORA_KIOSK_TIERS[idx].coinCost).toBeLessThanOrEqual(
        WARUNG_UPGRADE_TIERS[idx].coinCost
      );
    }

    // 3) Semua resep Api Unggun bernilai lebih tinggi dari bahan mentah panen/pancing tanpa inflasi berlebih
    const cheapestFishSell = getFishById("mas-lembah")!.sellPrice;
    for (const recipe of getCampfireRecipes()) {
      const rawValue = recipe.ingredients.reduce((sum, ing) => {
        if (ing.kind === "any_fish") return sum + cheapestFishSell * ing.qty;
        const seed = ing.seedId ? getSeedById(ing.seedId) : null;
        return sum + (seed ? seed.sellPrice * ing.qty : 0);
      }, 0);
      expect(recipe.sellPrice).toBeGreaterThan(rawValue);
      expect(recipe.sellPrice).toBeLessThanOrEqual(rawValue * 2.2);
    }

    // 4) Semua Pesanan Lembah merujuk item valid dan memberi imbalan koin > nilai dasar item yang disetor
    for (const order of VALLEY_ORDER_POOL) {
      let submittedBaseValue = 0;
      for (const req of order.requirements) {
        if (req.kind === "crop") {
          const seed = getSeedById(req.itemId);
          expect(seed).not.toBeNull();
          submittedBaseValue += seed!.sellPrice * req.qty;
        } else if (req.kind === "fish") {
          const fish = getFishById(req.itemId);
          expect(fish).toBeDefined();
          submittedBaseValue += fish!.sellPrice * req.qty;
        } else if (req.kind === "crystal") {
          const crystal = CRYSTAL_CATALOG.find((c) => c.id === req.itemId);
          expect(crystal).toBeDefined();
          submittedBaseValue += crystal!.sellPrice * req.qty;
        } else if (req.kind === "dish") {
          const recipe = getRecipeById(req.itemId);
          expect(recipe).toBeDefined();
          expect(recipe!.cookingMethod).toBe("campfire");
          submittedBaseValue += recipe!.sellPrice * req.qty;
        }
      }
      expect(order.rewardCoins).toBeGreaterThan(submittedBaseValue);
    }

    // 5) Semua permintaan harian Bibi Flora & Pak Koko memberi imbalan > harga beli/jual bahan yang diminta
    for (const req of FLORA_DAILY_REQUESTS) {
      const seed = getSeedById(req.seedId)!;
      expect(req.rewardCoins).toBeGreaterThan(getDirectCropBuyPrice(seed) * req.qty);
    }
    for (const req of KOKO_DAILY_REQUESTS) {
      if (req.itemKind === "dish") {
        const recipe = getRecipeById(req.itemId)!;
        expect(req.rewardCoins).toBeGreaterThan(recipe.sellPrice * req.qty);
      } else if (req.itemKind === "fish") {
        const fishPrice = getDirectFishBuyPrice(req.itemId) ?? getFishById(req.itemId)!.sellPrice;
        expect(req.rewardCoins).toBeGreaterThan(fishPrice * req.qty);
      } else if (req.itemKind === "crystal") {
        const crystal = CRYSTAL_CATALOG.find((c) => c.id === req.itemId)!;
        expect(req.rewardCoins).toBeGreaterThan(crystal.sellPrice * req.qty);
      }
    }
  });

  it("menggabungkan geometri Soft-Clay 3D ber-atribut vertex color AO dan merender IngredientModel3D dalam 1 mesh utama + 1 bayangan kontak", () => {
    const merged = mergeDioramaParts([
      {
        geometry: createSoftBoxGeometry(0.4, 0.2, 0.4, 0.04, 2),
        color: "#F2EFE9",
      },
      {
        geometry: createLatheVesselGeometry(
          [
            [0, 0],
            [0.18, 0.02],
            [0.24, 0.16],
          ],
          12
        ),
        color: "#D97745",
        position: [0, 0.1, 0],
      },
    ]);

    expect(merged.getAttribute("position")).toBeDefined();
    expect(merged.getAttribute("normal")).toBeDefined();
    const colorAttr = merged.getAttribute("color");
    expect(colorAttr).toBeDefined();
    expect(colorAttr.itemSize).toBe(3);
    expect(merged.getAttribute("position").count).toBeGreaterThan(30);
    merged.dispose();

    const renderFn = (
      IngredientModel3D as unknown as { type: (p: { ingredientKey: string; scale?: number }) => React.ReactElement }
    ).type;
    const tree = renderFn({ ingredientKey: "chicken" });
    const meshes: React.ReactElement[] = [];
    const visit = (node: React.ReactNode) => {
      if (!node) return;
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
        if (node.type === "mesh") meshes.push(node);
        if (node.props.children) visit(node.props.children);
      }
    };
    visit(tree);
    expect(meshes).toHaveLength(2);
  });

  it("mendukung ketuk tunggal 1x dan tahan-cepat berulang pada InteractiveShelfSlot tanpa pemicu ganda saat dilepas", () => {
    vi.useFakeTimers();
    const onAction = vi.fn();

    const { getByRole } = render(
      <InteractiveShelfSlot
        visual={<span>Ikon</span>}
        label="Daging Ayam"
        ariaLabel="Beli Daging Ayam ×1"
        ownedCount={2}
        footer={{ kind: "coin", amount: 20 }}
        enableHoldRepeat
        onAction={onAction}
      />
    );

    const slotBtn = getByRole("button", { name: "Beli Daging Ayam ×1" });

    // 1) Ketuk singkat (< 320ms) -> tepat 1 aksi
    fireEvent.pointerDown(slotBtn, { button: 0, pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(120);
    });
    fireEvent.pointerUp(slotBtn);
    fireEvent.click(slotBtn);
    expect(onAction).toHaveBeenCalledTimes(1);

    // 2) Tahan > 320ms -> memicu beli berulang dan berhenti bersih saat dilepas tanpa klik ganda
    onAction.mockClear();
    fireEvent.pointerDown(slotBtn, { button: 0, pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(680);
    });
    fireEvent.pointerUp(slotBtn);
    fireEvent.click(slotBtn);
    expect(onAction.mock.calls.length).toBeGreaterThanOrEqual(3);

    const countAfterRelease = onAction.mock.calls.length;
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onAction).toHaveBeenCalledTimes(countAfterRelease);
  });

  it("menyiram tanaman kering dan memanen tanaman siap secara otomatis dalam 1 ketuk pada petak kebun tanpa membuka popup", () => {
    const plot0Entry = resolveFarmPlotEntryPoint(0);
    const juroWorldPosRef = { current: new THREE.Vector3(plot0Entry.x, 0, plot0Entry.z) };

    // Tanam benih di petak 0 dalam kondisi belum disiram
    const plantedAt = Date.now();
    useFarmStore.setState((s) => ({
      seedInventory: { ...s.seedInventory, garlic: 2 },
    }));
    expect(
      useFarmStore.getState().plantSeed(0, "garlic", {
        isRaining: false,
        isNight: false,
        nowMs: plantedAt,
      })
    ).toBe(true);
    expect(useFarmStore.getState().plots[0].watered).toBe(false);

    const { result } = renderHook(() =>
      useViewportLandmarkMenus({
        juroWorldPosRef,
        isFishingOpenRef: { current: false },
        isHeadingToBedRef: { current: false },
        wakeCooldownUntilRef: { current: 0 },
        setWalkCommand: vi.fn(),
        setActiveTray: vi.fn(),
        setShowStatDetails: vi.fn(),
        setIsChatOpen: vi.fn(),
        closeJuroMenu: vi.fn(),
        prepareForCustomWalkRef: { current: vi.fn() },
        closeBuiltInLandmarkMenus: vi.fn(),
        onOpenSeedShop: vi.fn(),
        onOpenCampfire: vi.fn(),
        onOpenVisitor: vi.fn(),
      })
    );

    // 1) Ketuk petak kering -> langsung disiram tanpa membuka popup menu
    act(() => {
      result.current.handleFarmPlotClick(0);
    });
    expect(useFarmStore.getState().plots[0].watered).toBe(true);
    expect(result.current.selectedFarmPlotId).toBeNull();

    // 2) Majukan waktu tanam hingga siap panen -> ketuk petak langsung memanen tanpa popup
    useFarmStore.setState((s) => ({
      plots: s.plots.map((p, idx) =>
        idx === 0 ? { ...p, plantedAt: Date.now() - 600_000 } : p
      ),
    }));
    act(() => {
      result.current.handleFarmPlotClick(0);
    });
    expect(useFarmStore.getState().plots[0].seedId).toBeNull();
    expect(result.current.selectedFarmPlotId).toBeNull();
  });

  it("menampilkan petunjuk Shift border transparan sesuai status kunci crosshair di Toko Pangsit", () => {
    const baseProps = {
      petName: "Juro",
      petLevel: 3,
      hunger: 80,
      energy: 80,
      happiness: 80,
      cleanliness: 80,
      affection: 80,
      currentState: "idle" as const,
      coins: 120,
      coinGain: null,
      tierLevel: 1,
      isAnyBasePantryEmpty: false,
      cameraPreset: "overview" as const,
      onOpenRecipeBook: vi.fn(),
      onOpenPantryShop: vi.fn(),
      onOpenUpgrade: vi.fn(),
      onReturnToValley: vi.fn(),
      onFocusCameraPreset: vi.fn(),
    };

    const { rerender, getByText } = render(
      <PangsitShopHudOverlays {...baseProps} isPointerLocked={true} />
    );
    const lockedHint = getByText("Shift Untuk Melepas Kunci");
    expect(lockedHint.className).toContain("border-transparent");

    rerender(<PangsitShopHudOverlays {...baseProps} isPointerLocked={false} />);
    const unlockedHint = getByText("Shift Untuk Mengunci Kamera");
    expect(unlockedHint.className).toContain("border-transparent");
  });

  it("menandai bahan yang sedang dipotong di Papan Lipat sebagai isUsed agar tidak mengganda di konter dan menghapus stok saat dibuang ke Tong Sampah", () => {
    useFarmStore.setState({
      cropInventory: {
        "carrot::normal": { key: "carrot::normal", seedId: "carrot", mutation: "normal", count: 1 },
      },
    });
    useGameStore.setState({
      pantryInventory: { chicken: 2, egg: 2, tapioca: 2, seasoning: 2 },
      caughtFish: {
        "ikan-mas": { count: 1, bestWeight: 1.2 },
      },
    });

    const { result, rerender } = renderHook(
      ({ chopKey }: { chopKey: string | null }) =>
        usePangsitCounterTokens({
          tickets: [],
          mixingAddedKeys: ["pantry:chicken"],
          activeChopKey: chopKey,
          pantryInventory: useGameStore.getState().pantryInventory,
          cropInventory: useFarmStore.getState().cropInventory,
          caughtFish: useGameStore.getState().caughtFish,
        }),
      { initialProps: { chopKey: "crop:carrot" as string | null } }
    );

    const carrotWhileChopping = result.current.find((t) => t.key === "crop:carrot");
    const chickenInBowl = result.current.find((t) => t.key === "pantry:chicken");
    expect(carrotWhileChopping?.isUsed).toBe(true);
    expect(chickenInBowl?.isUsed).toBe(true);

    rerender({ chopKey: null });
    expect(result.current.find((t) => t.key === "crop:carrot")?.isUsed).toBe(false);

    // Membuang ke Tong Sampah menghapus bahan yang sudah dipakai tanpa daur ulang
    consumePangsitIngredientKeys([
      "pantry:chicken",
      "pantry:chicken",
      "crop:carrot",
      "fish:any",
    ]);
    expect(useGameStore.getState().pantryInventory.chicken).toBe(1);
    expect(useFarmStore.getState().cropInventory["carrot::normal"]).toBeUndefined();
    expect(useGameStore.getState().caughtFish["ikan-mas"]?.count ?? 0).toBe(0);
  });

  it("mereset vektor JuroAnalogJoystick ke (0, 0) saat unmount atau window blur agar Juro tidak bergerak sendiri", () => {
    const onMove = vi.fn();
    const { unmount } = render(
      <JuroAnalogJoystick mobileOnly={false} onMove={onMove} />
    );

    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    expect(onMove).toHaveBeenLastCalledWith(0, 0);

    onMove.mockClear();
    unmount();
    expect(onMove).toHaveBeenCalledWith(0, 0);
  });

  it("menghindari notifikasi ulang registerStageScene pada PersistentWebGLStage saat registrasi identik", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeStage(listener);
    const cam = { position: [0, 2, 4] as [number, number, number], fov: 46, near: 0.1, far: 72 };
    const sharedContent = React.createElement("group");
    const reg = {
      sceneId: "pangsit-shop",
      content: sharedContent,
      frameloop: "always" as const,
      dpr: 1.5,
      shadowsEnabled: false,
      camera: cam,
    };

    try {
      registerStageScene(reg);
      expect(listener).toHaveBeenCalledTimes(1);

      // Registrasi ulang identik tidak boleh memicu re-render shell Canvas persisten
      registerStageScene({ ...reg });
      expect(listener).toHaveBeenCalledTimes(1);

      // Perubahan prop nyata tetap meneruskan notifikasi ke listener
      registerStageScene({ ...reg, dpr: 1.25 });
      expect(listener).toHaveBeenCalledTimes(2);

      unregisterStageScene("pangsit-shop");
      expect(listener).toHaveBeenCalledTimes(3);
    } finally {
      unregisterStageScene("pangsit-shop");
      unsubscribe();
    }
  });

  it("menyediakan model 3D potongan bahan untuk semua sayuran dan ikan serta memisahkan 4 bahan dasar, 6 sayuran, dan 1 ikan", () => {
    const choppableKeys = [
      "crop:garlic",
      "crop:scallion",
      "crop:carrot",
      "crop:cabbage",
      "crop:ginger",
      "crop:chili",
      "fish:any",
    ];

    for (const key of choppableKeys) {
      const { container, unmount } = render(<ChoppedIngredientModel3D ingredientKey={key} />);
      expect(container.querySelector("mesh")).not.toBeNull();
      unmount();
    }

    const { result } = renderHook(() =>
      usePangsitCounterTokens({
        tickets: [],
        mixingAddedKeys: [],
        activeChopKey: null,
        pantryInventory: { chicken: 3, egg: 3, tapioca: 3, seasoning: 3 },
        cropInventory: {},
        caughtFish: {},
      })
    );

    const pantry = result.current.filter((t) => t.key.startsWith("pantry:"));
    const veggies = result.current.filter((t) => t.key.startsWith("crop:"));
    const fish = result.current.filter((t) => t.key === "fish:any");

    expect(pantry).toHaveLength(4);
    expect(veggies).toHaveLength(6);
    expect(fish).toHaveLength(1);
  });
});
