import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  generateDailyPangsitQueue,
  type PangsitOrderTicket,
} from "../data/pangsitCustomerCatalog";
import {
  PANGSIT_PANTRY_INGREDIENTS,
  getRecipeById,
  resolvePangsitRecipeFromMix,
  type PangsitCookMethod,
  type RecipeId,
} from "../data/recipeCatalog";
import { getPangsitTier } from "../data/pangsitUpgradeCatalog";
import { getLocalDateKey } from "../domain/pet/circadianSchedule";
import {
  consumePangsitIngredientKeys,
  useCookingStore,
  type PangsitCookQuality,
} from "../stores/cookingStore";
import { useFarmStore } from "../stores/farmStore";
import { useGameStore } from "../stores/gameStore";
import { usePetStore } from "../stores/petStore";
import { useSocialRitualStore } from "../stores/socialRitualStore";
import { WorldOverlayHost } from "../components/pet/viewport/WorldOverlay";
import {
  PangsitShopScene3D,
  type CounterIngredientToken,
  type PangsitCameraPreset,
  type PangsitHeldItem,
  type PangsitWalkInput,
} from "../components/pangsit/PangsitShopScene3D";
import type { PangsitChopState } from "../components/pangsit/scene/pangsitSceneTypes";
import { PangsitShopHudOverlays } from "../components/pangsit/PangsitShopHudOverlays";
import { usePangsitCounterTokens } from "../components/pangsit/usePangsitCounterTokens";
import { PangsitUpgradeModal } from "../components/pangsit/PangsitUpgradeModal";
import { PangsitRecipeBookModal } from "../components/pangsit/PangsitRecipeBookModal";
import { PangsitPantryRestockModal } from "../components/pangsit/PangsitPantryRestockModal";
import type { CoinGainEvent } from "../components/ui/CoinGainBadge";
import { soundEffects } from "../engine/audio/soundEffects";

type WorkstationPhase =
  | "mixing"
  | "wrapping"
  | "cooking"
  | "ready_to_serve"
  | "poor_decision";

const MAX_ACTIVE_TICKETS = 2;
const BASE_COOK_DURATION_MS = 4600;
const REQUIRED_STIRS = 3;
const ANGRY_LEAVE_DURATION_MS = 1550;
const CELEBRATE_SWAP_DURATION_MS = 1850;

export const PangsitShopPage: React.FC = () => {
  const navigate = useNavigate();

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

  const dateKey = useMemo(() => getLocalDateKey(), []);
  const waveOffsetRef = useRef(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const lastNowUiTickRef = useRef(nowMs);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const [isRecipeBookOpen, setIsRecipeBookOpen] = useState(false);
  const [isPantryShopOpen, setIsPantryShopOpen] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<PangsitCameraPreset>("overview");
  const [cameraPresetNonce, setCameraPresetNonce] = useState(0);
  const [crosshairLabel, setCrosshairLabel] = useState<string | null>(null);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const crosshairInteractRef = useRef<(() => boolean) | null>(null);
  const [coinGain, setCoinGain] = useState<CoinGainEvent | null>(null);
  const [highlightedKeys, setHighlightedKeys] = useState<ReadonlySet<string>>(new Set());
  const highlightTimerRef = useRef<number | null>(null);
  const coinGainTimerRef = useRef<number | null>(null);

  const [celebratingTicketId, setCelebratingTicketId] = useState<string | null>(null);
  const celebratingIdsRef = useRef<Set<string>>(new Set());
  const swapTimersRef = useRef<number[]>([]);
  const [leavingTickets, setLeavingTickets] = useState<Record<string, number>>({});
  const leavingTicketsRef = useRef<Record<string, number>>({});

  const [phase, setPhase] = useState<WorkstationPhase>("mixing");
  const [craftedRecipeId, setCraftedRecipeId] = useState<RecipeId | null>(null);
  const [heldItem, setHeldItem] = useState<PangsitHeldItem | null>(null);
  const [actionPulseNonce, setActionPulseNonce] = useState(0);
  const [mixingAddedKeys, setMixingAddedKeys] = useState<string[]>([]);
  const [mixingStirCount, setMixingStirCount] = useState(0);
  const [wrapHasFilling, setWrapHasFilling] = useState(false);
  const [wrapFoldStep, setWrapFoldStep] = useState(0);
  const [chopState, setChopState] = useState<PangsitChopState | null>(null);
  const chopFinishTimerRef = useRef<number | null>(null);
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
  const walkInputRef = useRef<PangsitWalkInput>({
    forward: false,
    backward: false,
    left: false,
    right: false,
  });

  const relockDesktopCrosshair = useCallback(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const isFinePointer = window.matchMedia?.("(pointer: fine)").matches ?? true;
    if (!isFinePointer || document.pointerLockElement) return;
    const canvas = document.querySelector("canvas");
    if (canvas && typeof canvas.requestPointerLock === "function") {
      try {
        const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === "function") {
          res.catch(() => {});
        }
      } catch {
        // Ignore browser pointer lock rejection
      }
    }
  }, []);

  const handleCloseRecipeBook = useCallback(() => {
    setIsRecipeBookOpen(false);
    relockDesktopCrosshair();
  }, [relockDesktopCrosshair]);

  const handleCloseUpgradeModal = useCallback(() => {
    setIsUpgradeOpen(false);
    relockDesktopCrosshair();
  }, [relockDesktopCrosshair]);

  const handleClosePantryShopModal = useCallback(() => {
    setIsPantryShopOpen(false);
    relockDesktopCrosshair();
  }, [relockDesktopCrosshair]);

  const handleWalkDirChange = useCallback(
    (dir: keyof PangsitWalkInput, active: boolean) => {
      if (dir === "moveX" || dir === "moveY") {
        walkInputRef.current[dir] = active ? 1 : 0;
        return;
      }
      walkInputRef.current[dir] = active;
    },
    []
  );

  const handleAnalogMove = useCallback((x: number, y: number) => {
    walkInputRef.current.moveX = x;
    walkInputRef.current.moveY = y;
  }, []);

  // Kontrol berjalan POV dengan keyboard W A S D (dan tombol panah)
  useEffect(() => {
    const anyModalOpen = isUpgradeOpen || isRecipeBookOpen || isPantryShopOpen;
    const clearAll = () => {
      walkInputRef.current.forward = false;
      walkInputRef.current.backward = false;
      walkInputRef.current.left = false;
      walkInputRef.current.right = false;
      walkInputRef.current.moveX = 0;
      walkInputRef.current.moveY = 0;
    };
    if (anyModalOpen) {
      clearAll();
      return;
    }

    const mapKeyToDir = (code: string): keyof PangsitWalkInput | null => {
      if (code === "KeyW" || code === "ArrowUp") return "forward";
      if (code === "KeyS" || code === "ArrowDown") return "backward";
      if (code === "KeyA" || code === "ArrowLeft") return "left";
      if (code === "KeyD" || code === "ArrowRight") return "right";
      return null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const dir = mapKeyToDir(e.code);
      if (dir && dir !== "moveX" && dir !== "moveY") {
        walkInputRef.current[dir] = true;
      } else if (e.code === "KeyE" && !e.repeat) {
        crosshairInteractRef.current?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const dir = mapKeyToDir(e.code);
      if (dir && dir !== "moveX" && dir !== "moveY") {
        walkInputRef.current[dir] = false;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearAll);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearAll);
      clearAll();
    };
  }, [isUpgradeOpen, isRecipeBookOpen, isPantryShopOpen]);

  const pulseHand = useCallback(() => {
    setActionPulseNonce((n) => n + 1);
  }, []);

  const focusCameraPreset = useCallback((preset: PangsitCameraPreset) => {
    setCameraPreset(preset);
    setCameraPresetNonce((n) => n + 1);
  }, []);

  const flashIngredientHighlights = useCallback((keys: string[]) => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightedKeys(new Set(keys));
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedKeys(new Set());
      highlightTimerRef.current = null;
    }, 2400);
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
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      if (coinGainTimerRef.current !== null) window.clearTimeout(coinGainTimerRef.current);
      if (chopFinishTimerRef.current !== null) window.clearTimeout(chopFinishTimerRef.current);
    },
    [stopCookLoop]
  );

  const resetWorkstation = useCallback(() => {
    stopCookLoop();
    if (chopFinishTimerRef.current !== null) {
      window.clearTimeout(chopFinishTimerRef.current);
      chopFinishTimerRef.current = null;
    }
    cookProgressRef.current = 0;
    setPhase("mixing");
    setCraftedRecipeId(null);
    setHeldItem(null);
    setChopState(null);
    setMixingAddedKeys([]);
    setMixingStirCount(0);
    setWrapHasFilling(false);
    setWrapFoldStep(0);
    setLiveCookingState({ method: "boil", isCooking: false });
  }, [stopCookLoop]);

  useEffect(() => {
    recalculateFromTimestamp();
    const statTimer = window.setInterval(() => {
      recalculateFromTimestamp();
    }, 10_000);
    return () => window.clearInterval(statTimer);
  }, [recalculateFromTimestamp]);

  useEffect(() => {
    const tick = window.setInterval(() => {
      const currentNow = Date.now();

      const prevTickets = ticketsRef.current;
      const prevLeaving = leavingTicketsRef.current;
      let leavingChanged = false;
      const nextLeaving: Record<string, number> = { ...prevLeaving };

      for (const ticket of prevTickets) {
        if (nextLeaving[ticket.ticketId] !== undefined) continue;
        if (celebratingIdsRef.current.has(ticket.ticketId)) continue;
        if (currentNow - ticket.createdAtMs >= ticket.patienceSeconds * 1000) {
          nextLeaving[ticket.ticketId] = currentNow;
          leavingChanged = true;
          soundEffects.playWarning();
        }
      }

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

      // Throttle full-page + persistent Canvas shell UI clock ticks to 1s while keeping
      // expiry warnings and angry-leave cleanup responsive at 300ms.
      if (leavingChanged || finishedIds.size > 0 || currentNow - lastNowUiTickRef.current >= 1000) {
        lastNowUiTickRef.current = currentNow;
        setNowMs(currentNow);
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

  const counterIngredients = usePangsitCounterTokens({
    tickets,
    mixingAddedKeys,
    activeChopKey: chopState?.key ?? null,
    pantryInventory,
    cropInventory,
    caughtFish,
  });

  const matchedMixRecipe = useMemo(
    () => resolvePangsitRecipeFromMix(mixingAddedKeys),
    [mixingAddedKeys]
  );

  const hasAllPantryBases = useMemo(
    () => PANGSIT_PANTRY_INGREDIENTS.every((p) => mixingAddedKeys.includes(`pantry:${p.id}`)),
    [mixingAddedKeys]
  );

  const hasInvalidMix =
    phase === "mixing" &&
    hasAllPantryBases &&
    mixingAddedKeys.length > PANGSIT_PANTRY_INGREDIENTS.length &&
    matchedMixRecipe === null;

  const canStirBowl =
    phase === "mixing" &&
    chopState === null &&
    heldItem === null &&
    matchedMixRecipe !== null &&
    canCook(matchedMixRecipe.id);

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
        resetWorkstation();
        return;
      }

      celebratingIdsRef.current.add(ticket.ticketId);
      setCelebratingTicketId(ticket.ticketId);

      if (coinGainTimerRef.current !== null) window.clearTimeout(coinGainTimerRef.current);
      setCoinGain({ id: Date.now() + Math.random(), amount: serveResult.coinsEarned });
      coinGainTimerRef.current = window.setTimeout(() => {
        setCoinGain(null);
        coinGainTimerRef.current = null;
      }, 1200);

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
          const finalRecipeId: RecipeId = craftedRecipeId ?? "pangsit-ayam-klasik";
          const recipe = getRecipeById(finalRecipeId);
          setHeldItem({
            kind: "cooked_pangsit",
            recipeId: finalRecipeId,
            method,
            quality: "poor",
            label: recipe?.name ?? "Pangsit",
          });
          setPhase("ready_to_serve");
          return;
        }

        cookRafRef.current = requestAnimationFrame(tick);
      };

      cookRafRef.current = requestAnimationFrame(tick);
    },
    [craftedRecipeId, pulseHand, stopCookLoop, tier.cookSpeedMultiplier]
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
      setPendingPoorMethod(method);
    }

    const finalRecipeId: RecipeId = craftedRecipeId ?? "pangsit-ayam-klasik";
    const recipe = getRecipeById(finalRecipeId);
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

  const handleClickCustomer = useCallback(
    (ticket: PangsitOrderTicket) => {
      if (leavingTicketIdSet.has(ticket.ticketId)) return;
      if (celebratingIdsRef.current.has(ticket.ticketId)) return;

      if (phase === "ready_to_serve" && heldItem?.kind === "cooked_pangsit") {
        if (ticket.recipeId === heldItem.recipeId) {
          pulseHand();
          soundEffects.playPop();
          commitServeOrder(ticket, heldItem.recipeId, heldItem.method, heldItem.quality);
        } else {
          soundEffects.playError();
        }
        return;
      }

      // Visual ingredient spotlight: tapping an order bubble flashes the exact 3D counter ingredients needed!
      const orderedRecipe = getRecipeById(ticket.recipeId);
      if (orderedRecipe) {
        soundEffects.playClick();
        const neededKeys = [
          ...PANGSIT_PANTRY_INGREDIENTS.map((p) => `pantry:${p.id}`),
          ...orderedRecipe.ingredients.map((ing) =>
            ing.kind === "any_fish" ? "fish:any" : ing.seedId ? `crop:${ing.seedId}` : ""
          ),
        ].filter(Boolean);
        flashIngredientHighlights(neededKeys);
      }
    },
    [
      commitServeOrder,
      flashIngredientHighlights,
      heldItem,
      leavingTicketIdSet,
      phase,
      pulseHand,
    ]
  );

  const handleClickIngredient = useCallback(
    (token: CounterIngredientToken) => {
      if (phase !== "mixing" || token.isUsed || mixingStirCount > 0) return;

      // Selesaikan pemotongan bahan yang sedang berada di Papan Lipat terlebih dahulu
      if (chopState !== null) {
        soundEffects.playWarning();
        return;
      }

      if (!token.hasStock) {
        soundEffects.playError();
        flashIngredientHighlights([token.key]);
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
    [chopState, flashIngredientHighlights, heldItem, mixingStirCount, phase, pulseHand]
  );

  const handleClickMixingBowl = useCallback(() => {
    if (phase === "mixing") {
      if (heldItem?.kind === "ingredient") {
        const matchingToken = counterIngredients.find((t) => t.key === heldItem.key);
        if (!matchingToken || !matchingToken.hasStock) {
          soundEffects.playError();
          setHeldItem(null);
          return;
        }
        // Sayuran dan ikan perlu dipotong dulu di papan sebelum masuk ke mangkuk adonan
        if (!heldItem.key.startsWith("pantry:") && !heldItem.isChopped) {
          soundEffects.playWarning();
          flashIngredientHighlights([heldItem.key]);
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

      // Cegah mengaduk adonan saat masih ada bahan yang sedang dipotong di papan
      if (chopState !== null) {
        soundEffects.playWarning();
        return;
      }

      if (matchedMixRecipe) {
        if (!canCook(matchedMixRecipe.id)) {
          soundEffects.playError();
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
        soundEffects.playWarning();
        const missingBases = PANGSIT_PANTRY_INGREDIENTS.map((p) => `pantry:${p.id}`).filter(
          (k) => !mixingAddedKeys.includes(k)
        );
        flashIngredientHighlights(missingBases);
        return;
      }

      soundEffects.playWarning();
      return;
    }

    if (phase === "wrapping" && !wrapHasFilling && heldItem?.kind !== "filling") {
      pulseHand();
      soundEffects.playPickup();
      setHeldItem({ kind: "filling", label: "Isian Adonan" });
    }
  }, [
    canCook,
    chopState,
    counterIngredients,
    flashIngredientHighlights,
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
    // 1. Jika sedang memotong sayuran/ikan di papan, lanjutkan animasi tebasan pisau
    if (chopState) {
      if (chopState.chops >= chopState.maxChops) return;
      pulseHand();
      soundEffects.playChop();
      const nextChops = chopState.chops + 1;
      const done = nextChops >= chopState.maxChops;
      const finishedItem = chopState;
      setChopState({
        ...chopState,
        chops: nextChops,
        pulseNonce: chopState.pulseNonce + 1,
      });
      if (done) {
        if (chopFinishTimerRef.current !== null) {
          window.clearTimeout(chopFinishTimerRef.current);
        }
        chopFinishTimerRef.current = window.setTimeout(() => {
          chopFinishTimerRef.current = null;
          soundEffects.playSuccess();
          setChopState(null);
          setHeldItem({
            kind: "ingredient",
            key: finishedItem.key,
            label: `${finishedItem.label} Iris`,
            color: finishedItem.color,
            isChopped: true,
          });
        }, 280);
      }
      return;
    }

    // 2. Meletakkan sayuran atau ikan mentah di papan untuk mulai dipotong
    if (
      phase === "mixing" &&
      heldItem?.kind === "ingredient" &&
      !heldItem.key.startsWith("pantry:") &&
      !heldItem.isChopped
    ) {
      pulseHand();
      soundEffects.playDrop();
      setChopState({
        key: heldItem.key,
        label: heldItem.label,
        color: heldItem.color,
        chops: 0,
        maxChops: 3,
        pulseNonce: 0,
      });
      setHeldItem(null);
      return;
    }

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
      return;
    }

    if (phase === "cooking" && !liveCookingState.isCooking && heldItem?.kind !== "raw_pangsit") {
      pulseHand();
      soundEffects.playPickup();
      setHeldItem({ kind: "raw_pangsit", label: "Pangsit Mentah" });
    }
  }, [
    chopState,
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
    }
  }, [handleLiftCooked, heldItem, liveCookingState, phase, startCookingInAppliance]);

  const handleClickWok = useCallback(() => {
    if (liveCookingState.isCooking && liveCookingState.method === "fry") {
      handleLiftCooked();
      return;
    }
    if (phase === "cooking" && !liveCookingState.isCooking && heldItem?.kind === "raw_pangsit") {
      startCookingInAppliance("fry");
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
  }, [craftedRecipeId, pendingPoorMethod, pulseHand]);

  const hasWorkInProgress =
    phase !== "mixing" ||
    liveCookingState.isCooking ||
    mixingAddedKeys.length > 0 ||
    heldItem !== null ||
    chopState !== null;

  const isAnyBasePantryEmpty = PANGSIT_PANTRY_INGREDIENTS.some(
    (p) => (pantryInventory?.[p.id] ?? 0) <= 0
  );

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
      className="relative w-full h-full flex flex-col justify-between overflow-hidden select-none touch-none pointer-events-none"
    >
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
        walkInputRef={walkInputRef}
        isModalOpen={isUpgradeOpen || isRecipeBookOpen || isPantryShopOpen}
        onPointerLockChange={setIsPointerLocked}
        onCrosshairLabelChange={setCrosshairLabel}
        crosshairInteractRef={crosshairInteractRef}
        highlightedIngredientKeys={highlightedKeys}
        counterIngredients={counterIngredients}
        mixingFilledCount={mixingAddedKeys.length}
        mixingTotalCount={Math.max(4, counterIngredients.length)}
        mixingStirCount={mixingStirCount}
        canStirBowl={canStirBowl}
        hasInvalidMix={hasInvalidMix}
        chopState={chopState}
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
        hasWorkInProgress={hasWorkInProgress}
        onResetWorkstation={() => {
          if (!hasWorkInProgress) return;
          soundEffects.playDismiss();
          // Buang adonan/pangsit ke tong sampah akan menghapus bahan yang sudah terpakai (tanpa daur ulang)
          const usedKeys: string[] = [...mixingAddedKeys];
          if (chopState) usedKeys.push(chopState.key);
          if (heldItem?.kind === "ingredient") usedKeys.push(heldItem.key);
          if (craftedRecipeId && usedKeys.length === 0) {
            consumePangsitIngredients(craftedRecipeId);
          } else if (usedKeys.length > 0) {
            consumePangsitIngredientKeys(usedKeys);
          }
          resetWorkstation();
        }}
        onOpenRecipeBook={() => {
          soundEffects.playClick();
          setIsRecipeBookOpen(true);
        }}
        onReturnToValley={() => {
          soundEffects.playDismiss();
          navigate("/");
        }}
      />

      <div
        data-pangsit-world-overlay="true"
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      >
        <WorldOverlayHost />
      </div>

      <PangsitShopHudOverlays
        petName={petName}
        petLevel={petLevel}
        hunger={hunger}
        energy={energy}
        happiness={happiness}
        cleanliness={cleanliness}
        affection={affection}
        currentState={currentState}
        coins={coins}
        coinGain={coinGain}
        tierLevel={tier.level}
        isAnyBasePantryEmpty={isAnyBasePantryEmpty}
        cameraPreset={cameraPreset}
        onOpenRecipeBook={() => setIsRecipeBookOpen(true)}
        onOpenPantryShop={() => setIsPantryShopOpen(true)}
        onOpenUpgrade={() => setIsUpgradeOpen(true)}
        onReturnToValley={() => navigate("/")}
        onFocusCameraPreset={focusCameraPreset}
        onWalkDirChange={handleWalkDirChange}
        onAnalogMove={handleAnalogMove}
        crosshairLabel={crosshairLabel}
        isPointerLocked={isPointerLocked}
      />

      <PangsitUpgradeModal isOpen={isUpgradeOpen} onClose={handleCloseUpgradeModal} />
      <PangsitPantryRestockModal
        isOpen={isPantryShopOpen}
        onClose={handleClosePantryShopModal}
      />
      <PangsitRecipeBookModal
        isOpen={isRecipeBookOpen}
        pangsitLevel={pangsitLevel}
        unlockedSecretRecipeIds={unlockedSecrets}
        activeOrderedRecipeIds={tickets
          .filter((t) => !leavingTicketIdSet.has(t.ticketId))
          .map((t) => t.recipeId)}
        onClose={handleCloseRecipeBook}
      />
    </div>
  );
};
