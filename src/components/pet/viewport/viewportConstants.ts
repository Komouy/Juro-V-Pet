import type { FoodItem, ToyItem } from "../../../types/pet";
import type { DayTimeWeather, NormalizedWeather } from "../../../types/ui";
import type { DragPayload } from "./ActionTray";

export type ActiveTray = "none" | "food" | "toy" | "bath";

export interface WeatherPalette {
  sky: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fillIntensity: number;
  isNight: boolean;
}

export const WEATHER_PALETTES: Record<NormalizedWeather, WeatherPalette> = {
  pagi: {
    sky: "#a9d7ec",
    fogDensity: 0.0054,
    sunColor: "#ffecd2",
    sunIntensity: 1.02,
    hemiSky: "#eef7ff",
    hemiGround: "#8ea87c",
    hemiIntensity: 0.80,
    fillIntensity: 0.30,
    isNight: false,
  },
  cerah: {
    sky: "#bcdff0",
    fogDensity: 0.005,
    sunColor: "#fff4df",
    sunIntensity: 1.08,
    hemiSky: "#ecf5fd",
    hemiGround: "#94b381",
    hemiIntensity: 0.84,
    fillIntensity: 0.32,
    isNight: false,
  },
  hujan: {
    sky: "#91aebf",
    fogDensity: 0.0095,
    sunColor: "#d9e6f0",
    sunIntensity: 0.72,
    hemiSky: "#bdd1df",
    hemiGround: "#67806c",
    hemiIntensity: 0.72,
    fillIntensity: 0.24,
    isNight: false,
  },
  salju: {
    sky: "#d2e0ee",
    fogDensity: 0.0075,
    sunColor: "#f5f8fc",
    sunIntensity: 0.96,
    hemiSky: "#eef4fa",
    hemiGround: "#aebdc9",
    hemiIntensity: 0.86,
    fillIntensity: 0.32,
    isNight: false,
  },
  senja: {
    sky: "#eab293",
    fogDensity: 0.0072,
    sunColor: "#ffbe8e",
    sunIntensity: 0.98,
    hemiSky: "#ffe0c2",
    hemiGround: "#7e6865",
    hemiIntensity: 0.74,
    fillIntensity: 0.26,
    isNight: false,
  },
  malam: {
    sky: "#1f324d",
    fogDensity: 0.0098,
    sunColor: "#a6c5f2",
    sunIntensity: 0.62,
    hemiSky: "#5879ab",
    hemiGround: "#30473f",
    hemiIntensity: 0.66,
    fillIntensity: 0.25,
    isNight: true,
  },
};

export const RAIN_TIME_PALETTES: Record<DayTimeWeather, WeatherPalette> = {
  pagi: {
    sky: "#99bccf",
    fogDensity: 0.0092,
    sunColor: "#deeaf2",
    sunIntensity: 0.74,
    hemiSky: "#c5d9e8",
    hemiGround: "#6d8e6f",
    hemiIntensity: 0.72,
    fillIntensity: 0.24,
    isNight: false,
  },
  cerah: {
    sky: "#8eacc0",
    fogDensity: 0.0095,
    sunColor: "#d9e6f0",
    sunIntensity: 0.72,
    hemiSky: "#bdd1df",
    hemiGround: "#67806c",
    hemiIntensity: 0.72,
    fillIntensity: 0.24,
    isNight: false,
  },
  senja: {
    sky: "#a48288",
    fogDensity: 0.0102,
    sunColor: "#e2b098",
    sunIntensity: 0.66,
    hemiSky: "#cbb0b5",
    hemiGround: "#615157",
    hemiIntensity: 0.62,
    fillIntensity: 0.22,
    isNight: false,
  },
  malam: {
    sky: "#18273e",
    fogDensity: 0.0112,
    sunColor: "#89abd9",
    sunIntensity: 0.50,
    hemiSky: "#486592",
    hemiGround: "#263b35",
    hemiIntensity: 0.58,
    fillIntensity: 0.22,
    isNight: true,
  },
};

export function getEffectiveWeatherPalette(
  timePhase: DayTimeWeather,
  isRaining: boolean
): WeatherPalette {
  return isRaining ? RAIN_TIME_PALETTES[timePhase] : WEATHER_PALETTES[timePhase];
}

export interface DragVisualState {
  payload: DragPayload;
  moved: boolean;
  overJuro: boolean;
}

export interface DragBubbleItem {
  id: number;
  x: number;
  y: number;
  size: number;
  dx: number;
  popped?: boolean;
}

export interface SpeechInteractionDetail {
  food?: FoodItem;
  toy?: ToyItem;
}

export function getDraggedIllustrationId(payload: DragPayload): string {
  switch (payload.kind) {
    case "soap":
      return "soap-bar";
    case "bucket":
      return "shower-head";
    case "food":
      return payload.food.id;
    case "toy":
      return payload.toy.id;
  }
}
