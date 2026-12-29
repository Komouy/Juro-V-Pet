import { create } from "zustand";
import {
  buildDailyValleyOrders,
  getLocalOrderDateKey,
  sanitizeValleyOrderState,
  type ActiveValleyOrder,
  type ValleyOrderPersistedState,
} from "../domain/economy/valleyOrders";

const VALLEY_ORDERS_STORAGE_KEY = "juro_valley_orders_v1";

function loadOrdersState(): ValleyOrderPersistedState {
  const today = getLocalOrderDateKey();
  const fallback: ValleyOrderPersistedState = {
    dateKey: today,
    orders: buildDailyValleyOrders(today),
    valleyPoints: 0,
    completedOrdersTotal: 0,
  };
  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return fallback;
  }
  try {
    const raw = localStorage.getItem(VALLEY_ORDERS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = sanitizeValleyOrderState(JSON.parse(raw), today);
    if (parsed.dateKey !== today) {
      return {
        dateKey: today,
        orders: buildDailyValleyOrders(today),
        valleyPoints: parsed.valleyPoints,
        completedOrdersTotal: parsed.completedOrdersTotal,
      };
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function saveOrdersState(state: ValleyOrderPersistedState): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(VALLEY_ORDERS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export interface ValleyOrderStoreState extends ValleyOrderPersistedState {
  refreshOrdersForDate: (dateKey?: string) => void;
  addValleyPoints: (points: number) => void;
  markOrderCompleted: (orderId: string, rewardValleyPoints: number) => ActiveValleyOrder | null;
  mergeRemoteOrders: (raw: unknown) => void;
  hydrateOrders: (raw: unknown) => void;
  resetOrders: (dateKey?: string) => void;
}

const initial = loadOrdersState();

export const useValleyOrderStore = create<ValleyOrderStoreState>((set, get) => ({
  dateKey: initial.dateKey,
  orders: initial.orders,
  valleyPoints: initial.valleyPoints,
  completedOrdersTotal: initial.completedOrdersTotal,

  refreshOrdersForDate: (dateKey = getLocalOrderDateKey()) => {
    const state = get();
    if (state.dateKey === dateKey && state.orders.length > 0) return;
    const next: ValleyOrderPersistedState = {
      dateKey,
      orders: buildDailyValleyOrders(dateKey),
      valleyPoints: state.valleyPoints,
      completedOrdersTotal: state.completedOrdersTotal,
    };
    saveOrdersState(next);
    set(next);
  },

  addValleyPoints: (points) => {
    const safePts = Number.isFinite(points) ? Math.max(0, Math.floor(points)) : 0;
    if (safePts <= 0) return;
    const state = get();
    const next: ValleyOrderPersistedState = {
      dateKey: state.dateKey,
      orders: state.orders,
      valleyPoints: state.valleyPoints + safePts,
      completedOrdersTotal: state.completedOrdersTotal,
    };
    saveOrdersState(next);
    set(next);
  },

  markOrderCompleted: (orderId, rewardValleyPoints) => {
    const state = get();
    const target = state.orders.find((o) => o.id === orderId);
    if (!target || target.completed) return null;

    const next: ValleyOrderPersistedState = {
      dateKey: state.dateKey,
      orders: state.orders.map((o) => (o.id === orderId ? { ...o, completed: true } : o)),
      valleyPoints: state.valleyPoints + Math.max(0, Math.floor(rewardValleyPoints)),
      completedOrdersTotal: state.completedOrdersTotal + 1,
    };
    saveOrdersState(next);
    set(next);
    return { ...target, completed: true };
  },

  mergeRemoteOrders: (raw) => {
    if (!raw || typeof raw !== "object") return;
    const remote = sanitizeValleyOrderState(raw, getLocalOrderDateKey());
    const local = get();

    const sameDay = remote.dateKey === local.dateKey;
    const useRemoteDate = remote.dateKey > local.dateKey;
    const nextDateKey = useRemoteDate ? remote.dateKey : local.dateKey;
    const baseOrders = useRemoteDate ? remote.orders : local.orders;

    const nextOrders = baseOrders.map((o) => {
      if (!sameDay) return o;
      const remoteOrder = remote.orders.find((r) => r.id === o.id);
      return remoteOrder?.completed ? { ...o, completed: true } : o;
    });

    const nextPoints = Math.max(local.valleyPoints, remote.valleyPoints);
    const nextCompletedTotal = Math.max(local.completedOrdersTotal, remote.completedOrdersTotal);

    const changed =
      nextDateKey !== local.dateKey ||
      nextPoints !== local.valleyPoints ||
      nextCompletedTotal !== local.completedOrdersTotal ||
      nextOrders.some((o, i) => o.completed !== local.orders[i]?.completed);
    if (!changed) return;

    const merged: ValleyOrderPersistedState = {
      dateKey: nextDateKey,
      orders: nextOrders,
      valleyPoints: nextPoints,
      completedOrdersTotal: nextCompletedTotal,
    };
    saveOrdersState(merged);
    set(merged);
  },

  hydrateOrders: (raw) => {
    const clean = sanitizeValleyOrderState(raw);
    saveOrdersState(clean);
    set(clean);
  },

  resetOrders: (dateKey = getLocalOrderDateKey()) => {
    const fresh: ValleyOrderPersistedState = {
      dateKey,
      orders: buildDailyValleyOrders(dateKey),
      valleyPoints: 0,
      completedOrdersTotal: 0,
    };
    saveOrdersState(fresh);
    set(fresh);
  },
}));
