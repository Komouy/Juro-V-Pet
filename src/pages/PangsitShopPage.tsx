import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  generateDailyPangsitQueue,
  getPangsitCustomerById,
  type PangsitOrderTicket,
} from "../data/pangsitCustomerCatalog";
import {
  PANGSIT_PANTRY_INGREDIENTS,
  getPangsitOrderDisplayName,
  getPangsitRecipes,
  getRecipeById,
  resolvePangsitRecipeFromMix,
  type PangsitCookMethod,
  type RecipeId,
} from "../data/recipeCatalog";
import { getPangsitTier } from "../data/pangsitUpgradeCatalog";
import { getLocalDateKey } from "../domain/pet/circadianSchedule";
import {
  countAvailableCrop,
  countAvailableFish,
  useCookingStore,
  type PangsitCookQuality,
} from "../stores/cookingStore";
import { useFarmStore } from "../stores/farmStore";
import { useGameStore } from "../stores/gameStore";
import { usePetStore } from "../stores/petStore";
import { useSocialRitualStore } from "../stores/socialRitualStore";
import { StatBars } from "../components/pet/viewport/StatBars";
import { WorldOverlayHost } from "../components/pet/viewport/WorldOverlay";
import {
  PangsitShopScene3D,
  type CounterIngredientToken,
  type PangsitCameraPreset,
  type PangsitHeldItem,
} from "../components/pangsit/PangsitShopScene3D";
import { PangsitUpgradeModal } from "../components/pangsit/PangsitUpgradeModal";
import { PangsitRecipeBookModal } from "../components/pangsit/PangsitRecipeBookModal";
import { RpgCoinIcon, RpgShopIcon } from "../components/ui/JuroRpgIcons";
import { soundEffects } from "../engine/audio/soundEffects";
import { ArrowBigUp, ArrowLeft, BookOpen, HelpCircle, X } from "lucide-react";

type WorkstationPhase =
  | "mixing"
  | "wrapping"
  | "cooking"
  | "ready_to_serve"
  | "poor_decision";

const MAX_ACTIVE_TICKETS = 3;
const BASE_COOK_DURATION_MS = 4600;
const REQUIRED_STIRS = 3;
const ANGRY_LEAVE_DURATION_MS = 1400;
const CELEBRATE_SWAP_DURATION_MS = 950;
const TUTORIAL_STORAGE_KEY = "juro_pangsit_tutorial_done_v1";

const CROP_COLORS: Record<string, string> = {
  garlic: "#F5EFE6",
  scallion: "#22C55E",
  carrot: "#F97316",
  cabbage: "#86EFAC",
  ginger: "#D99B52",
  "rainbow-mushroom": "#A855F7",
  chili: "#DC2626",
};

function hasCompletedPangsitTutorial(): boolean {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return true;
  try {
    return localStorage.getItem(TUTORIAL_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function markPangsitTutorialDone(): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(TUTORIAL_STORAGE_KEY, "1");
  } catch {
    // ignore storage errors
  }
}

export const PangsitShopPage: React.FC = () => {
  const navigate = useNavigate();

  // Pet stats continue decaying normally while working in Toko Pangsit
  const petName = usePetStore((s) => s.name);
  const petLevel = usePetStore((s) => s.level);
  const hunger = usePetStore((s) => s.hunger);
  const energy = usePetStore((s) => s.energy);
  const happiness = usePetStore((s) => s.happiness);
  const cleanliness = usePetStore((s) => s.cleanliness);
  const affection = usePetStore((s) => s.affection);
  const currentState = usePetStore((s) => s.currentState);
  const recalculateFromTimestamp = usePetStore((s) => s.recalculateFromTimestamp);

  const coins = useGameStore((s) => s.coins);
  const pangsitLevel = useGameStore((s) => s.pangsitLevel ?? 1);
  const pantryInventory = useGameStore((s) => s.pantryInventory);
  const cropInventory = useFarmStore((s) => s.cropInventory);
  const caughtFish = useGameStore((s) => s.caughtFish);

  const canCook = useCookingStore((s) => s.canCook);
  const consumePangsitIngredients = useCookingStore((s) => s.consumePangsitIngredients);
  const servePangsitOrder = useCookingStore((s) => s.servePangsitOrder);

  const pangsitCustomerStats = useSocialRitualStore((s) => s.pangsitCustomerStats);
  const getUnlockedSecretPangsitRecipeIds = useSocialRitualStore(
    (s) => s.getUnlockedSecretPangsitRecipeIds
  );

  // Transient shop session states (never persisted per Bagian 0)
  const dateKey = useMemo(() => getLocalDateKey(), []);
  const waveOffsetRef = useRef(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showStatDetails, setShowStatDetails] = useState(false);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const [isRecipeBookOpen, setIsRecipeBookOpen] = useState(false);
  const [showTutorial, setShowTutorial] = useState(() => !hasCompletedPangsitTutorial());
  const [cameraPreset, setCameraPreset] = useState<PangsitCameraPreset>("ingredients");
  const [cameraPresetNonce, setCameraPresetNonce] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [celebratingTicketId, setCelebratingTicketId] = useState<string | null>(null);
  const celebratingIdsRef = useRef<Set<string>>(new Set());
  const swapTimersRef = useRef<number[]>([]);
  const [leavingTickets, setLeavingTickets] = useState<Record<string, number>>({});
  const leavingTicketsRef = useRef<Record<string, number>>({});

  // Open-Kitchen Phase-Choreographed 3D Pick-and-Place state
  const [phase, setPhase] = useState<WorkstationPhase>("mixing");
  const [craftedRecipeId, setCraftedRecipeId] = useState<RecipeId | null>(null);
  const [heldItem, setHeldItem] = useState<PangsitHeldItem | null>(null);
  const [actionPulseNonce, setActionPulseNonce] = useState(0);
  const [mixingAddedKeys, setMixingAddedKeys] = useState<string[]>([]);
  const [mixingStirCount, setMixingStirCount] = useState(0);
  const [wrapHasFilling, setWrapHasFilling] = useState(false);
  const [wrapFoldStep, setWrapFoldStep] = useState(0);
  const [liveCookingState, setLiveCookingState] = useState<{
    method: PangsitCookMethod;
    isCooking: boolean;
  }>({ method: "boil", isCooking: false });
  const [pendingPoorMethod, setPendingPoorMethod] = useState<PangsitCookMethod>("boil");

  const cookProgressRef = useRef<number>(0);
  const cookRafRef = useRef<number | null>(null);
  const cookStartRef = useRef<number>(0);
  const lastSoundTickRef = useRef<number>(0);
  const handleLiftCookedRef = useRef<() => void>(() => {});

  const pulseHand = useCallback(() => {
    setActionPulseNonce((n) => n + 1);
  }, []);

  const focusCameraPreset = useCallback((preset: PangsitCameraPreset) => {
    setCameraPreset(preset);
    setCameraPresetNonce((n) => n + 1);
  }, []);

  const unlockedSecrets = useMemo(
    () => getUnlockedSecretPangsitRecipeIds(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pangsitCustomerStats, getUnlockedSecretPangsitRecipeIds]
  );

  const [tickets, setTickets] = useState<PangsitOrderTicket[]>(() =>
    generateDailyPangsitQueue({
      dateKey,
      waveOffset: 0,
      count: MAX_ACTIVE_TICKETS,
      pangsitLevel,
      unlockedSecretRecipeIds: unlockedSecrets,
      nowMs: Date.now(),
    })
  );
  const ticketsRef = useRef<PangsitOrderTicket[]>(tickets);
  useEffect(() => {
    ticketsRef.current = tickets;
  }, [tickets]);

  const stopCookLoop = useCallback(() => {
    if (cookRafRef.current !== null) {
      cancelAnimationFrame(cookRafRef.current);
      cookRafRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      stopCookLoop();
      for (const id of swapTimersRef.current) {
        window.clearTimeout(id);
      }
      swapTimersRef.current = [];
    },
    [stopCookLoop]
  );

  const resetWorkstation = useCallback(() => {
    stopCookLoop();
    cookProgressRef.current = 0;
    setPhase("mixing");
    setCraftedRecipeId(null);
    setHeldItem(null);
    setMixingAddedKeys([]);
    setMixingStirCount(0);
    setWrapHasFilling(false);
    setWrapFoldStep(0);
    setLiveCookingState({ method: "boil", isCooking: false });
    focusCameraPreset("ingredients");
  }, [focusCameraPreset, stopCookLoop]);

  // Keep Juro stats decaying normally while inside Toko Pangsit
  useEffect(() => {
    recalculateFromTimestamp();
    const statTimer = window.setInterval(() => {
      recalculateFromTimestamp();
    }, 10_000);
    return () => window.clearInterval(statTimer);
  }, [recalculateFromTimestamp]);

  // Transient queue timer: expired customers show an angry SVG above their head (zero text), then leave quietly
  useEffect(() => {
    const tick = window.setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);

      const prevTickets = ticketsRef.current;
      const prevLeaving = leavingTicketsRef.current;
      let leavingChanged = false;
      const nextLeaving: Record<string, number> = { ...prevLeaving };

      // 1) Detect newly expired customers -> trigger angry SVG badge (no text toast)
      for (const ticket of prevTickets) {
        if (nextLeaving[ticket.ticketId] !== undefined) continue;
        if (celebratingIdsRef.current.has(ticket.ticketId)) continue;
        if (currentNow - ticket.createdAtMs >= ticket.patienceSeconds * 1000) {
          nextLeaving[ticket.ticketId] = currentNow;
          leavingChanged = true;
          soundEffects.playWarning();
        }
      }

      // 2) Replace customers whose angry departure animation has finished
      const finishedIds = new Set<string>();
      for (const [tid, startedAt] of Object.entries(nextLeaving)) {
        if (currentNow - startedAt >= ANGRY_LEAVE_DURATION_MS) {
          finishedIds.add(tid);
          delete nextLeaving[tid];
          leavingChanged = true;
        }
      }

      if (leavingChanged) {
        leavingTicketsRef.current = nextLeaving;
        setLeavingTickets(nextLeaving);
      }

      if (finishedIds.size === 0) return;

      const remaining = prevTickets.filter((t) => !finishedIds.has(t.ticketId));
      const missing = MAX_ACTIVE_TICKETS - remaining.length;
      if (missing <= 0) return;

      const nextWave = waveOffsetRef.current + MAX_ACTIVE_TICKETS;
      waveOffsetRef.current = nextWave;
      const anyRemainingCookable = remaining.some((t) => canCook(t.recipeId));
      const newcomers = generateDailyPangsitQueue({
        dateKey,
        waveOffset: nextWave,
        count: missing,
        pangsitLevel,
        unlockedSecretRecipeIds: unlockedSecrets,
        excludeCustomerIds: remaining.map((t) => t.customerId),
        guaranteeRecipeId: anyRemainingCookable ? undefined : "pangsit-ayam-klasik",
        nowMs: currentNow,
      });
      const nextTickets = [...remaining, ...newcomers];
      ticketsRef.current = nextTickets;
      setTickets(nextTickets);
    }, 300);
    return () => window.clearInterval(tick);
  }, [canCook, dateKey, pangsitLevel, unlockedSecrets]);

  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  useEffect(() => {
    if (!celebratingTicketId) return;
    const t = window.setTimeout(() => setCelebratingTicketId(null), 1500);
    return () => window.clearTimeout(t);
  }, [celebratingTicketId]);

  const tier = getPangsitTier(pangsitLevel);
  const cookZones = useMemo(() => {
    const perfectCenter = 0.72;
    const perfectMin = Math.max(0.45, perfectCenter - tier.perfectZoneWidth / 2);
    const perfectMax = Math.min(0.95, perfectCenter + tier.perfectZoneWidth / 2);
    const normalMin = Math.max(0.32, perfectMin - 0.14);
    const normalMax = Math.min(1.04, perfectMax + 0.11);
    return { normalMin, normalMax, perfectMin, perfectMax };
  }, [tier.perfectZoneWidth]);

  const leavingTicketIdSet = useMemo(
    () => new Set(Object.keys(leavingTickets)),
    [leavingTickets]
  );

  // Counter ingredients: 4 Warung pantry bases + unique farm/fish extras needed by waiting customers, all strictly stock-checked
  const counterIngredients = useMemo<CounterIngredientToken[]>(() => {
    const tokens: CounterIngredientToken[] = [];

    for (const spec of PANGSIT_PANTRY_INGREDIENTS) {
      const key = `pantry:${spec.id}`;
      const stock = pantryInventory?.[spec.id] ?? 0;
      tokens.push({
        key,
        label: spec.shortLabel,
        color: spec.color,
        isUsed: mixingAddedKeys.includes(key),
        hasStock: stock > 0,
        stockCount: stock,
        isExtra: false,
      });
    }

    const seenExtras = new Set<string>();
    const extraTokens: CounterIngredientToken[] = [];

    const addExtraByRecipe = (recipeId: RecipeId) => {
      const recipe = getRecipeById(recipeId);
      if (!recipe) return;
      for (const ing of recipe.ingredients) {
        if (ing.kind === "any_fish") {
          if (seenExtras.has("fish:any")) continue;
          seenExtras.add("fish:any");
          const fishStock = countAvailableFish();
          extraTokens.push({
            key: "fish:any",
            label: "Ikan",
            color: "#38BDF8",
            isUsed: mixingAddedKeys.includes("fish:any"),
            hasStock: fishStock >= ing.qty,
            stockCount: fishStock,
            isExtra: true,
          });
        } else if (ing.seedId) {
          const key = `crop:${ing.seedId}`;
          if (seenExtras.has(key)) continue;
          seenExtras.add(key);
          const cropStock = countAvailableCrop(ing.seedId);
          extraTokens.push({
            key,
            label: ing.label,
            color: CROP_COLORS[ing.seedId] ?? "#4ADE80",
            isUsed: mixingAddedKeys.includes(key),
            hasStock: cropStock >= ing.qty,
            stockCount: cropStock,
            isExtra: true,
          });
        }
      }
    };

    for (const ticket of tickets) {
      addExtraByRecipe(ticket.recipeId);
    }

    // Keep any already-added extra visible as used coaster even if the customer left mid-mix
    for (const addedKey of mixingAddedKeys) {
      if (addedKey.startsWith("pantry:") || seenExtras.has(addedKey)) continue;
      seenExtras.add(addedKey);
      if (addedKey === "fish:any") {
        extraTokens.push({
          key: "fish:any",
          label: "Ikan",
          color: "#38BDF8",
          isUsed: true,
          hasStock: true,
          stockCount: countAvailableFish(),
          isExtra: true,
        });
      } else if (addedKey.startsWith("crop:")) {
        const seedId = addedKey.slice("crop:".length);
        extraTokens.push({
          key: addedKey,
          label: seedId,
          color: CROP_COLORS[seedId] ?? "#4ADE80",
          isUsed: true,
          hasStock: true,
          stockCount: countAvailableCrop(seedId),
          isExtra: true,
        });
      }
    }

    return [...tokens, ...extraTokens.slice(0, 4)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickets, mixingAddedKeys, pantryInventory, cropInventory, caughtFish]);

  const matchedMixRecipe = useMemo(
    () => resolvePangsitRecipeFromMix(mixingAddedKeys),
    [mixingAddedKeys]
  );

  const hasAllPantryBases = useMemo(
    () => PANGSIT_PANTRY_INGREDIENTS.every((p) => mixingAddedKeys.includes(`pantry:${p.id}`)),
    [mixingAddedKeys]
  );

  // Strictly block stirring if any required ingredient stock is missing
  const canStirBowl =
    phase === "mixing" && matchedMixRecipe !== null && canCook(matchedMixRecipe.id);

  // Determine preferred cooking method hint on pot/wok once a recipe is crafted
  const activePreferredMethod = useMemo<PangsitCookMethod | undefined>(() => {
    if (!craftedRecipeId) return undefined;
    const recipe = getRecipeById(craftedRecipeId);
    if (recipe?.pangsitMethod) return recipe.pangsitMethod;
    const matchingTickets = tickets.filter(
      (t) => !leavingTicketIdSet.has(t.ticketId) && t.recipeId === craftedRecipeId
    );
    if (matchingTickets.length === 1) return matchingTickets[0].preferredMethod;
    const methods = new Set(matchingTickets.map((t) => t.preferredMethod));
    return methods.size === 1 ? [...methods][0] : undefined;
  }, [craftedRecipeId, leavingTicketIdSet, tickets]);

  const commitServeOrder = useCallback(
    (ticket: PangsitOrderTicket, recipeId: RecipeId, method: PangsitCookMethod, quality: PangsitCookQuality) => {
      const serveResult = servePangsitOrder({
        recipeId,
        customerId: ticket.customerId,
        method,
        expectedMethod: ticket.preferredMethod,
        quality,
        pangsitLevel,
        ingredientsAlreadyConsumed: false,
      });

      if (!serveResult.ok) {
        soundEffects.playError();
        setStatusNotice("Stok bahan tidak cukup untuk menyajikan pesanan ini.");
        resetWorkstation();
        return;
      }

      celebratingIdsRef.current.add(ticket.ticketId);
      setCelebratingTicketId(ticket.ticketId);
      if (showTutorial) {
        markPangsitTutorialDone();
        setShowTutorial(false);
      }
      const customer = getPangsitCustomerById(ticket.customerId);
      let msg = `${customer?.name ?? "Pelanggan"} membayar ${serveResult.coinsEarned} koin.`;
      if (serveResult.unlockedSecretRecipeId) {
        msg = `${customer?.name ?? "Pelanggan"} membuka Resep Rahasia! (+${serveResult.coinsEarned} koin)`;
      } else if (serveResult.affinityLeveledUp && serveResult.affinityTitle) {
        msg = `${customer?.name ?? "Pelanggan"} menjadi ${serveResult.affinityTitle} (+${serveResult.coinsEarned} koin)`;
      }
      setStatusNotice(msg);

      // Keep the happy customer visible for ~950ms so their jump/wave animation plays before swapping
      const swapTimer = window.setTimeout(() => {
        celebratingIdsRef.current.delete(ticket.ticketId);
        setCelebratingTicketId((cur) => (cur === ticket.ticketId ? null : cur));
        const nextWave = waveOffsetRef.current + MAX_ACTIVE_TICKETS;
        waveOffsetRef.current = nextWave;
        const filtered = ticketsRef.current.filter((t) => t.ticketId !== ticket.ticketId);
        const anyRemainingCookable = filtered.some((t) => canCook(t.recipeId));
        const fresh = generateDailyPangsitQueue({
          dateKey,
          waveOffset: nextWave,
          count: 1,
          pangsitLevel,
          unlockedSecretRecipeIds: getUnlockedSecretPangsitRecipeIds(),
          excludeCustomerIds: filtered.map((t) => t.customerId),
          guaranteeRecipeId: anyRemainingCookable ? undefined : "pangsit-ayam-klasik",
          nowMs: Date.now(),
        });
        const nextTickets = [...filtered, ...fresh];
        ticketsRef.current = nextTickets;
        setTickets(nextTickets);
      }, CELEBRATE_SWAP_DURATION_MS);
      swapTimersRef.current.push(swapTimer);

      resetWorkstation();
    },
    [
      canCook,
      dateKey,
      getUnlockedSecretPangsitRecipeIds,
      pangsitLevel,
      resetWorkstation,
      servePangsitOrder,
      showTutorial,
    ]
  );

  const startCookingInAppliance = useCallback(
    (method: PangsitCookMethod) => {
      stopCookLoop();
      pulseHand();
      const durationMs = Math.max(
        2200,
        Math.round(BASE_COOK_DURATION_MS * tier.cookSpeedMultiplier)
      );
      cookStartRef.current = performance.now();
      lastSoundTickRef.current = 0;
      cookProgressRef.current = 0;
      setHeldItem(null);
      setLiveCookingState({ method, isCooking: true });

      if (method === "boil") {
        soundEffects.playSplash();
      } else {
        soundEffects.playCookSizzle(0.6);
      }

      const tick = (now: number) => {
        const elapsed = now - cookStartRef.current;
        const nextP = Math.min(1.22, elapsed / durationMs);
        cookProgressRef.current = nextP;

        if (now - lastSoundTickRef.current > 620) {
          lastSoundTickRef.current = now;
          if (method === "boil") {
            soundEffects.playBubble();
          } else {
            soundEffects.playCookSizzle(Math.min(1, 0.4 + nextP * 0.6));
          }
        }

        if (nextP >= 1.22) {
          stopCookLoop();
          soundEffects.playWarning();
          setLiveCookingState({ method, isCooking: false });
          setPendingPoorMethod(method);
          setPhase("poor_decision");
          return;
        }

        cookRafRef.current = requestAnimationFrame(tick);
      };

      cookRafRef.current = requestAnimationFrame(tick);
    },
    [pulseHand, stopCookLoop, tier.cookSpeedMultiplier]
  );

  const handleLiftCooked = useCallback(() => {
    if (!liveCookingState.isCooking) return;
    stopCookLoop();
    pulseHand();
    const method = liveCookingState.method;
    const val = cookProgressRef.current;
    const quality: PangsitCookQuality =
      val >= cookZones.perfectMin && val <= cookZones.perfectMax
        ? "perfect"
        : val >= cookZones.normalMin && val <= cookZones.normalMax
        ? "normal"
        : "poor";

    setLiveCookingState({ method, isCooking: false });

    if (quality === "perfect") {
      soundEffects.playCookComplete("istimewa");
    } else if (quality === "normal") {
      soundEffects.playCookComplete("lezat");
    } else {
      soundEffects.playWarning();
    }

    if (quality === "poor") {
      setPendingPoorMethod(method);
      setPhase("poor_decision");
      return;
    }

    const finalRecipeId: RecipeId = craftedRecipeId ?? "pangsit-ayam-klasik";
    const recipe = getRecipeById(finalRecipeId);
    setStatusNotice(
      quality === "perfect"
        ? "Matang sempurna! Berikan ke pelanggan yang memesan."
        : "Pangsit matang pas! Berikan ke pelanggan yang memesan."
    );
    setHeldItem({
      kind: "cooked_pangsit",
      recipeId: finalRecipeId,
      method,
      quality,
      label: recipe?.name ?? "Pangsit Matang",
    });
    setPhase("ready_to_serve");
  }, [cookZones, craftedRecipeId, liveCookingState, pulseHand, stopCookLoop]);

  useEffect(() => {
    handleLiftCookedRef.current = handleLiftCooked;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (liveCookingState.isCooking && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        handleLiftCookedRef.current();
      } else if (e.code === "Escape" && heldItem?.kind === "ingredient") {
        e.preventDefault();
        soundEffects.playDismiss();
        setHeldItem(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [heldItem?.kind, liveCookingState.isCooking]);

  // === DIRECT PHASE-CHOREOGRAPHED 3D INTERACTIONS ===

  const handleClickCustomer = useCallback(
    (ticket: PangsitOrderTicket) => {
      if (leavingTicketIdSet.has(ticket.ticketId)) return;
      if (celebratingIdsRef.current.has(ticket.ticketId)) return;

      const orderedRecipe = getRecipeById(ticket.recipeId);
      const orderName = orderedRecipe
        ? getPangsitOrderDisplayName(orderedRecipe, ticket.preferredMethod)
        : "Pangsit";

      if (phase === "ready_to_serve" && heldItem?.kind === "cooked_pangsit") {
        if (ticket.recipeId === heldItem.recipeId) {
          pulseHand();
          soundEffects.playPop();
          commitServeOrder(ticket, heldItem.recipeId, heldItem.method, heldItem.quality);
        } else {
          soundEffects.playError();
          setStatusNotice(`Pelanggan ini memesan ${orderName}.`);
        }
        return;
      }

      // Clicking a customer while cooking simply reminds the player of the exact ingredients needed
      if (orderedRecipe) {
        soundEffects.playClick();
        const extras = orderedRecipe.ingredients.map((i) => i.label);
        const methodText = ticket.preferredMethod === "boil" ? "Rebus" : "Goreng";
        if (extras.length === 0) {
          setStatusNotice(`${orderName}: 4 bahan dasar (${methodText}).`);
        } else {
          setStatusNotice(`${orderName}: 4 bahan dasar + ${extras.join(", ")} (${methodText}).`);
        }
      }
    },
    [commitServeOrder, heldItem, leavingTicketIdSet, phase, pulseHand]
  );

  const handleClickIngredient = useCallback(
    (token: CounterIngredientToken) => {
      if (phase !== "mixing" || token.isUsed || mixingStirCount > 0) return;

      if (!token.hasStock) {
        soundEffects.playError();
        setStatusNotice(
          token.key.startsWith("pantry:")
            ? `Stok ${token.label} habis. Beli bahan dapur di Warung Pak Koko.`
            : token.key === "fish:any"
            ? "Stok ikan habis. Memancing terlebih dahulu di Dermaga."
            : `Stok ${token.label} habis. Panen terlebih dahulu di Kebun.`
        );
        return;
      }

      pulseHand();

      if (heldItem?.kind === "ingredient" && heldItem.key === token.key) {
        soundEffects.playDismiss();
        setHeldItem(null);
        return;
      }

      soundEffects.playPickup();
      setHeldItem({
        kind: "ingredient",
        key: token.key,
        label: token.label,
        color: token.color,
      });
    },
    [heldItem, mixingStirCount, phase, pulseHand]
  );

  const handleClickMixingBowl = useCallback(() => {
    if (phase === "mixing") {
      if (heldItem?.kind === "ingredient") {
        // Re-verify real stock before dropping into the bowl
        const matchingToken = counterIngredients.find((t) => t.key === heldItem.key);
        if (!matchingToken || !matchingToken.hasStock) {
          soundEffects.playError();
          setHeldItem(null);
          setStatusNotice(`Stok ${heldItem.label} sudah habis.`);
          return;
        }
        pulseHand();
        soundEffects.playDrop();
        setMixingAddedKeys((prev) =>
          prev.includes(heldItem.key) ? prev : [...prev, heldItem.key]
        );
        setHeldItem(null);
        return;
      }

      if (matchedMixRecipe) {
        if (!canCook(matchedMixRecipe.id)) {
          soundEffects.playError();
          setStatusNotice("Stok bahan belum mencukupi untuk mengaduk adonan ini.");
          return;
        }
        pulseHand();
        soundEffects.playPop();
        const nextStir = mixingStirCount + 1;
        setMixingStirCount(nextStir);
        if (nextStir >= REQUIRED_STIRS) {
          soundEffects.playSuccess();
          setCraftedRecipeId(matchedMixRecipe.id);
          setPhase("wrapping");
        }
        return;
      }

      if (!hasAllPantryBases) {
        setStatusNotice("Masukkan 4 bahan dasar (Ayam, Telur, Tapioka, Bumbu) terlebih dahulu.");
        return;
      }

      // All 4 pantry bases present, but extra ingredients don't form a complete specialty recipe yet
      const addedExtras = mixingAddedKeys.filter((k) => !k.startsWith("pantry:"));
      const candidateNames = getPangsitRecipes()
        .filter((r) => {
          const rKeys = r.ingredients.map((i) =>
            i.kind === "any_fish" ? "fish:any" : i.seedId ? `crop:${i.seedId}` : ""
          );
          return addedExtras.every((k) => rKeys.includes(k));
        })
        .map((r) => r.name);

      soundEffects.playWarning();
      setStatusNotice(
        candidateNames.length > 0
          ? `Lengkapi bahan tambahan untuk ${candidateNames[0]} sebelum mengaduk.`
          : "Kombinasi bahan tambahan tidak cocok dengan resep. Tekan Batal untuk mengulang."
      );
      return;
    }

    if (phase === "wrapping" && !wrapHasFilling) {
      pulseHand();
      soundEffects.playPickup();
      setHeldItem({ kind: "filling", label: "Isian Adonan" });
    }
  }, [
    canCook,
    counterIngredients,
    hasAllPantryBases,
    heldItem,
    matchedMixRecipe,
    mixingAddedKeys,
    mixingStirCount,
    phase,
    pulseHand,
    wrapHasFilling,
  ]);

  const handleClickWrappingBoard = useCallback(() => {
    if (phase === "wrapping") {
      if (heldItem?.kind === "filling" && !wrapHasFilling) {
        pulseHand();
        soundEffects.playDrop();
        setWrapHasFilling(true);
        setHeldItem(null);
        return;
      }
      if (wrapHasFilling && wrapFoldStep < 3) {
        pulseHand();
        soundEffects.playPop();
        const nextFold = wrapFoldStep + 1;
        setWrapFoldStep(nextFold);
        if (nextFold >= 3) {
          soundEffects.playSuccess();
          setPhase("cooking");
        }
        return;
      }
      if (!wrapHasFilling) {
        setStatusNotice("Klik Mangkuk Adonan untuk mengambil isian terlebih dahulu.");
      }
      return;
    }

    if (phase === "cooking" && !liveCookingState.isCooking && heldItem?.kind !== "raw_pangsit") {
      pulseHand();
      soundEffects.playPickup();
      setHeldItem({ kind: "raw_pangsit", label: "Pangsit Mentah" });
    }
  }, [
    heldItem,
    liveCookingState.isCooking,
    phase,
    pulseHand,
    wrapFoldStep,
    wrapHasFilling,
  ]);

  const handleClickPot = useCallback(() => {
    if (liveCookingState.isCooking && liveCookingState.method === "boil") {
      handleLiftCooked();
      return;
    }
    if (phase === "cooking" && !liveCookingState.isCooking && heldItem?.kind === "raw_pangsit") {
      startCookingInAppliance("boil");
    } else if (phase === "cooking" && !liveCookingState.isCooking) {
      setStatusNotice("Klik Pangsit Mentah di papan kayu terlebih dahulu.");
    }
  }, [handleLiftCooked, heldItem, liveCookingState, phase, startCookingInAppliance]);

  const handleClickWok = useCallback(() => {
    if (liveCookingState.isCooking && liveCookingState.method === "fry") {
      handleLiftCooked();
      return;
    }
    if (phase === "cooking" && !liveCookingState.isCooking && heldItem?.kind === "raw_pangsit") {
      startCookingInAppliance("fry");
    } else if (phase === "cooking" && !liveCookingState.isCooking) {
      setStatusNotice("Klik Pangsit Mentah di papan kayu terlebih dahulu.");
    }
  }, [handleLiftCooked, heldItem, liveCookingState, phase, startCookingInAppliance]);

  const handleDiscardPoor = useCallback(() => {
    soundEffects.playDismiss();
    if (craftedRecipeId) {
      consumePangsitIngredients(craftedRecipeId);
    }
    resetWorkstation();
  }, [consumePangsitIngredients, craftedRecipeId, resetWorkstation]);

  const handleServePoorPickup = useCallback(() => {
    soundEffects.playPop();
    pulseHand();
    const finalRecipeId: RecipeId = craftedRecipeId ?? "pangsit-ayam-klasik";
    const recipe = getRecipeById(finalRecipeId);
    setHeldItem({
      kind: "cooked_pangsit",
      recipeId: finalRecipeId,
      method: pendingPoorMethod,
      quality: "poor",
      label: recipe?.name ?? "Pangsit",
    });
    setPhase("ready_to_serve");
    focusCameraPreset("customers");
    setStatusNotice("Klik pelanggan yang memesan untuk memberikan pangsit (bayaran 50%).");
  }, [craftedRecipeId, focusCameraPreset, pendingPoorMethod, pulseHand]);

  const hasWorkInProgress =
    phase !== "mixing" || mixingAddedKeys.length > 0 || heldItem !== null;

  const isAnyBasePantryEmpty = PANGSIT_PANTRY_INGREDIENTS.some(
    (p) => (pantryInventory?.[p.id] ?? 0) <= 0
  );

  // Minimal concise live tutorial cues (0..4)
  const tutorialState = useMemo(() => {
    if (phase === "mixing") {
      if (canStirBowl && !heldItem) {
        return {
          step: 1,
          text: "Klik Mangkuk untuk mengaduk isian.",
        };
      }
      if (heldItem) {
        return {
          step: 0,
          text: `Taruh ${heldItem.label} ke Mangkuk Adonan.`,
        };
      }
      return {
        step: 0,
        text: "Ambil bahan di meja kiri sesuai pesanan.",
      };
    }
    if (phase === "wrapping") {
      return {
        step: 2,
        text: !wrapHasFilling
          ? heldItem?.kind === "filling"
            ? "Taruh isian di Papan Kayu."
            : "Ambil isian dari Mangkuk."
          : "Klik Papan Kayu untuk melipat kulit.",
      };
    }
    if (phase === "cooking") {
      if (liveCookingState.isCooking) {
        return {
          step: 3,
          text: "Klik atau tekan Spasi di zona hijau.",
        };
      }
      return {
        step: 3,
        text:
          heldItem?.kind === "raw_pangsit"
            ? "Masukkan ke Panci Rebus atau Wajan Goreng."
            : "Angkat Pangsit Mentah dari Papan Kayu.",
      };
    }
    if (phase === "ready_to_serve") {
      return {
        step: 4,
        text: "Klik pelanggan yang memesan untuk menyajikan.",
      };
    }
    return {
      step: 4,
      text: "Pilih Ulang atau 50% di atas kompor.",
    };
  }, [canStirBowl, heldItem, liveCookingState.isCooking, phase, wrapHasFilling]);

  return (
    <div
      data-testid="pangsit-shop-page"
      onContextMenu={(e) => {
        if (heldItem?.kind === "ingredient") {
          e.preventDefault();
          soundEffects.playDismiss();
          setHeldItem(null);
        }
      }}
      className="relative w-full h-full flex flex-col justify-between overflow-hidden select-none touch-none"
    >
      {/* 100% Full-Bleed Interactive 3D Toko Pangsit (Phase POV Hands + Open Kitchen + Moveable Camera) */}
      <PangsitShopScene3D
        pangsitLevel={pangsitLevel}
        tickets={tickets}
        leavingTicketIds={leavingTicketIdSet}
        nowMs={nowMs}
        craftedRecipeId={craftedRecipeId}
        preferredMethod={activePreferredMethod}
        phase={phase}
        heldItem={heldItem}
        actionPulseNonce={actionPulseNonce}
        cameraPreset={cameraPreset}
        cameraPresetNonce={cameraPresetNonce}
        counterIngredients={counterIngredients}
        mixingFilledCount={mixingAddedKeys.length}
        mixingTotalCount={Math.max(4, counterIngredients.length)}
        mixingStirCount={mixingStirCount}
        canStirBowl={canStirBowl}
        wrapHasFilling={wrapHasFilling}
        wrapFoldStep={wrapFoldStep}
        liveCookingState={liveCookingState}
        pendingPoorMethod={pendingPoorMethod}
        cookProgressRef={cookProgressRef}
        cookZones={cookZones}
        celebratingTicketId={celebratingTicketId}
        onClickCustomer={handleClickCustomer}
        onClickIngredient={handleClickIngredient}
        onClickMixingBowl={handleClickMixingBowl}
        onClickWrappingBoard={handleClickWrappingBoard}
        onClickPot={handleClickPot}
        onClickWok={handleClickWok}
        onLiftCooked={handleLiftCooked}
        onDiscardPoor={handleDiscardPoor}
        onServePoor={handleServePoorPickup}
        onReleaseHeldItem={() => {
          soundEffects.playDismiss();
          setHeldItem(null);
        }}
        onOpenRecipeBook={() => {
          soundEffects.playClick();
          setIsRecipeBookOpen(true);
        }}
      />

      {/* In-World 3D Projected Overlays (Customer Orders, Angry SVG, Action Cues, Cook Meter) */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        <WorldOverlayHost />
      </div>

      {/* TOP HUD BAR ONLY — Zero Bottom Boxes */}
      <div className="relative z-20 flex flex-wrap items-start justify-between gap-2 p-2.5 sm:p-3.5 pointer-events-none">
        <div className="pointer-events-auto">
          <StatBars
            name={petName}
            level={petLevel}
            hunger={hunger}
            energy={energy}
            happiness={happiness}
            cleanliness={cleanliness}
            affection={affection}
            currentState={currentState}
            showStatDetails={showStatDetails}
            onToggleStatDetails={() => setShowStatDetails((prev) => !prev)}
          />
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {isAnyBasePantryEmpty && (
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                navigate("/shop?tab=pantry");
              }}
              title="Beli bahan dasar di Warung"
              className="h-8 inline-flex items-center gap-1 px-2 rounded-[7px] bg-[#FEF3C7] hover:bg-[#FDE68A] border-2 border-[#B91C1C] shadow-[0_2px_0_#241409] font-sans text-[11px] font-extrabold uppercase text-[#991B1B] cursor-pointer"
            >
              <RpgShopIcon size={13} />
              <span className="hidden sm:inline">Bahan</span>
            </button>
          )}

          {hasWorkInProgress && (
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                resetWorkstation();
              }}
              title="Batal"
              aria-label="Batalkan racikan"
              className="w-8 h-8 rounded-[7px] bg-[#EFE4CE] hover:bg-[#E7DCC7] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] inline-flex items-center justify-center text-[#2D1A0E] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <span className="h-8 inline-flex items-center gap-1 px-2 rounded-[7px] bg-[#3B2314] border-2 border-[#D98B2B] shadow-[0_2px_0_#241409] font-mono-hud text-xs font-bold text-[#FEF3C7]">
            <RpgCoinIcon size={13} />
            {coins}
          </span>

          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setIsRecipeBookOpen(true);
            }}
            title="Buku Resep"
            aria-label="Buka Buku Resep"
            className="md:hidden w-8 h-8 rounded-[7px] bg-[#FAF3E3] hover:bg-[#FFF7ED] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] inline-flex items-center justify-center text-[#2D1A0E] cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#9A3412]" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setIsUpgradeOpen(true);
            }}
            title="Upgrade Kedai"
            className="h-8 inline-flex items-center gap-1 px-2 rounded-[7px] bg-[#FAF3E3] hover:bg-[#FFF7ED] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] font-mono-hud text-xs font-bold text-[#2D1A0E] cursor-pointer"
          >
            <ArrowBigUp className="w-3.5 h-3.5 text-[#E86A17]" />
            <span>Lv.{tier.level}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setShowTutorial((prev) => !prev);
            }}
            className={`w-8 h-8 rounded-[7px] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] inline-flex items-center justify-center cursor-pointer ${
              showTutorial
                ? "bg-[#E86A17] text-white"
                : "bg-[#FAF3E3] hover:bg-[#FFF7ED] text-[#2D1A0E]"
            }`}
            aria-label="Panduan Singkat"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              navigate("/");
            }}
            aria-label="Kembali ke Lembah"
            className="h-8 inline-flex items-center gap-1 px-2.5 rounded-[7px] bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[0_2px_0_#241409] font-sans text-xs font-extrabold uppercase cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Lembah</span>
          </button>
        </div>
      </div>

      {/* Minimal Live Tutorial Strip, Status Notice & Mobile Station Focus Bar */}
      <div className="relative z-20 flex flex-col items-center gap-1.5 px-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] pointer-events-none">
        {showTutorial && (
          <div className="pointer-events-auto max-w-md px-3 py-1.5 rounded-[8px] bg-[#FAF3E3]/95 border-2 border-[#3B2314] shadow-[0_2px_0_#241409] flex items-center gap-2.5">
            <div className="flex items-center gap-1 shrink-0">
              {[0, 1, 2, 3, 4].map((dot) => (
                <span
                  key={dot}
                  className={`h-1.5 rounded-full transition-all ${
                    dot === tutorialState.step
                      ? "w-4 bg-[#E86A17]"
                      : dot < tutorialState.step
                      ? "w-1.5 bg-[#16A34A]"
                      : "w-1.5 bg-[#D6C7B2]"
                  }`}
                />
              ))}
            </div>
            <p className="text-[11px] font-extrabold text-[#2D1A0E] leading-tight">
              {tutorialState.text}
            </p>
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                markPangsitTutorialDone();
                setShowTutorial(false);
              }}
              aria-label="Tutup Panduan"
              className="shrink-0 w-5 h-5 rounded-[4px] hover:bg-[#EFE4CE] inline-flex items-center justify-center text-[#5C3D23] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {statusNotice && (
          <div className="px-3 py-1 rounded-[7px] bg-[#3B2314] border-2 border-[#E8B96A] shadow-[0_2px_0_#241409] text-[11px] font-bold text-[#FFFBEB]">
            {statusNotice}
          </div>
        )}

        {/* Mobile/Portrait Quick-Focus Camera Switcher (Desktop shows full counter at once) */}
        <div
          aria-label="Fokus Kamera Kedai"
          className="md:hidden pointer-events-auto grid grid-cols-4 gap-1 p-1 rounded-[9px] bg-[#3B2314]/92 border-2 border-[#D98B2B] shadow-[0_3px_0_#241409] w-full max-w-xs"
        >
          {(
            [
              { id: "ingredients", label: "Bahan" },
              { id: "prep", label: "Meja" },
              { id: "stove", label: "Kompor" },
              { id: "customers", label: "Tamu" },
            ] as const
          ).map((item) => {
            const active = cameraPreset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEffects.playTab();
                  focusCameraPreset(item.id);
                }}
                className={`py-1.5 rounded-[6px] font-sans text-[11px] font-extrabold uppercase transition-colors cursor-pointer ${
                  active
                    ? "bg-[#E86A17] text-white border border-[#241409]"
                    : "bg-[#FAF3E3] text-[#3B2314] border border-transparent hover:bg-[#FFF7ED]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <PangsitUpgradeModal isOpen={isUpgradeOpen} onClose={() => setIsUpgradeOpen(false)} />
      <PangsitRecipeBookModal
        isOpen={isRecipeBookOpen}
        pangsitLevel={pangsitLevel}
        unlockedSecretRecipeIds={unlockedSecrets}
        activeOrderedRecipeIds={tickets
          .filter((t) => !leavingTicketIdSet.has(t.ticketId))
          .map((t) => t.recipeId)}
        onClose={() => setIsRecipeBookOpen(false)}
      />
    </div>
  );
};
