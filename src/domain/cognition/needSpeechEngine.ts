import type { PetAttributes } from "../../types/pet";

import {
  ONE_BAR_STAT_THRESHOLD,
  isStatAtOneBar,
} from "../pet/circadianSchedule";

export type NeedVoiceKind = "hungry" | "sleepy" | "affection" | "dirty" | "bored";

export const NEED_SPEECH_THRESHOLD = ONE_BAR_STAT_THRESHOLD + 0.5;
export const CRITICAL_NEED_SPEECH_THRESHOLD = 12.5;

type CognitiveTierKey = "early" | "growing" | "mature";

const NEED_VOICE_LINES: Record<NeedVoiceKind, Record<CognitiveTierKey, string[]>> = {
  hungry: {
    early: [
      "Perut Juro bunyi terus, mau camilan dong.",
      "Juro lapar nih, suapi camilan enak yuk!",
      "Perut Juro kosong, minta camilan hangat ya.",
    ],
    growing: [
      "Perut Juro keroncongan, ada camilan hangat?",
      "Aduh perut Juro lapar banget, makan camilan yuk!",
      "Wangi masakan bikin perut Juro minta camilan nih.",
    ],
    mature: [
      "Perut Juro mulai lapar, makan camilan bareng yuk.",
      "Sepertinya perut Juro butuh camilan hangat darimu.",
      "Temani Juro makan camilan ya, perut sudah lapar.",
    ],
  },
  sleepy: {
    early: [
      "Hoam... mata Juro berat, ngantuk banget.",
      "Juro ngantuk nih, mau bobo di sofa ya.",
      "Energi Juro habis, pengen tidur sebentar...",
    ],
    growing: [
      "Hoam, Juro sudah ngantuk berat, ke sofa yuk.",
      "Kelopak mata Juro turun terus, istirahat dulu ya.",
      "Badan Juro lelah main, pengen tidur empuk.",
    ],
    mature: [
      "Mata Juro mulai mengantuk, rebahan sebentar ya.",
      "Angin lembah bikin ngantuk, Juro izin tidur dulu.",
      "Tenaga Juro tinggal sedikit, istirahat yuk.",
    ],
  },
  affection: {
    early: [
      "Juro kangen kamu, elus kepala Juro dong.",
      "Jangan jauh-jauh ya, Juro lagi pengen manja!",
      "Sini dekat Juro, mau dielus lembut...",
    ],
    growing: [
      "Juro lagi manja nih, elus-elus sebentar yuk!",
      "Juro kangen diperhatikan kamu, sini dekat-dekat!",
      "Temani Juro ngobrol atau elus Juro dong!",
    ],
    mature: [
      "Juro rindu sentuhan hangatmu, elus sebentar ya.",
      "Hari ini Juro ingin manja di dekatmu saja.",
      "Tetap di sini ya, Juro butuh perhatianmu.",
    ],
  },
  dirty: {
    early: [
      "Badan Juro lengket belum mandi, sabuni yuk!",
      "Ih Juro kotor berdebu, mau mandi busa!",
      "Juro belum mandi nih, siram air segar dong.",
    ],
    growing: [
      "Tubuh Juro kusam belum mandi, main busa yuk!",
      "Badan Juro kotor habis main, mandikan Juro ya.",
      "Juro pengen wangi lagi, mandi sabun yuk!",
    ],
    mature: [
      "Tubuh Juro berdebu belum mandi, bersihkan yuk.",
      "Segar rasanya kalau mandi sekarang, sabuni Juro ya.",
      "Juro ingin bersih dan wangi lagi di dekatmu.",
    ],
  },
  bored: {
    early: [
      "Juro bosan diam terus, ayo main bola!",
      "Sepi nih, ajak Juro lompat trampolin yuk!",
    ],
    growing: [
      "Juro bosan nih, main lempar bola bareng yuk!",
      "Ayo main atau lompat jamur bareng Juro!",
    ],
    mature: [
      "Ajak Juro jalan atau main sebentar yuk.",
      "Juro ingin bergerak sedikit, main bersama yuk.",
    ],
  },
};

const NEED_PROMPT_INSTRUCTIONS: Record<NeedVoiceKind, string> = {
  hungry:
    "Perutmu sedang lapar sekali. Bilang dengan imut dan jujur kalau kamu lapar dan minta disuapi camilan (1 kalimat sangat pendek, tanpa emoji).",
  sleepy:
    "Matamu berat dan kamu sangat mengantuk. Bilang dengan imut kalau kamu ngantuk dan ingin tidur di sofa (1 kalimat sangat pendek, tanpa emoji).",
  affection:
    "Kamu sedang sangat manja dan kangen pengasuhmu. Bilang dengan imut minta dielus atau ditemani (1 kalimat sangat pendek, tanpa emoji).",
  dirty:
    "Tubuhmu lengket dan berdebu karena belum mandi. Bilang dengan imut minta dimandikan pakai sabun (1 kalimat sangat pendek, tanpa emoji).",
  bored:
    "Kamu sedang bosan. Ajak pengasuh bermain bersama dengan imut (1 kalimat sangat pendek, tanpa emoji).",
};

function toStat(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 100;
}

function getTierKey(level: number): CognitiveTierKey {
  if (level >= 10) return "mature";
  if (level >= 5) return "growing";
  return "early";
}

export interface UrgentNeedSpeechEvaluation {
  kind: NeedVoiceKind;
  severity: "mild" | "critical";
  statValue: number;
  promptInstruction: string;
  pickFallbackLine: (
    level?: number,
    avoidLine?: string,
    rng?: () => number
  ) => string;
}

/**
 * Evaluates Juro's lowest urgent need (1 bar remaining, <= 25%) or bedtime sleepiness and returns
 * a structured vocal personality cue + level-appropriate fallback selector.
 */
export function evaluateUrgentNeedSpeech(
  stats: Partial<PetAttributes> | undefined,
  options?: {
    isSleeping?: boolean;
    isDizzy?: boolean;
    isNightSleepy?: boolean;
    forcedKind?: NeedVoiceKind;
  }
): UrgentNeedSpeechEvaluation | null {
  if (!stats || options?.isSleeping || options?.isDizzy) {
    return null;
  }

  const hunger = toStat(stats.hunger);
  const energy = toStat(stats.energy);
  const affection = toStat(stats.affection);
  const cleanliness = toStat(stats.cleanliness);
  const happiness = toStat(stats.happiness);

  const candidates: Array<{ kind: NeedVoiceKind; val: number }> = [
    { kind: "hungry", val: hunger },
    { kind: "sleepy", val: energy },
    { kind: "affection", val: affection },
    { kind: "dirty", val: cleanliness },
    { kind: "bored", val: happiness },
  ];

  let chosen: { kind: NeedVoiceKind; val: number } | null = null;

  if (options?.forcedKind) {
    const forced = candidates.find((c) => c.kind === options.forcedKind);
    if (
      forced &&
      (forced.val < NEED_SPEECH_THRESHOLD ||
        (forced.kind === "sleepy" && Boolean(options.isNightSleepy)))
    ) {
      chosen = forced;
    }
  } else {
    const urgent = candidates
      .filter((c) => isStatAtOneBar(c.val))
      .sort((a, b) => a.val - b.val);
    if (urgent.length > 0) {
      chosen = urgent[0];
    } else if (options?.isNightSleepy && energy <= 35) {
      chosen = { kind: "sleepy", val: energy };
    }
  }

  if (!chosen) return null;

  const chosenKind = chosen.kind;
  const severity: "mild" | "critical" =
    chosen.val < CRITICAL_NEED_SPEECH_THRESHOLD ? "critical" : "mild";

  return {
    kind: chosenKind,
    severity,
    statValue: chosen.val,
    promptInstruction: NEED_PROMPT_INSTRUCTIONS[chosenKind],
    pickFallbackLine: (level = 1, avoidLine, rng = Math.random) => {
      const pool = NEED_VOICE_LINES[chosenKind][getTierKey(level)];
      const filtered =
        avoidLine && pool.length > 1
          ? pool.filter((line) => line !== avoidLine)
          : pool;
      const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * filtered.length);
      return filtered[idx] ?? pool[0];
    },
  };
}

const STAT_PAIRS: Array<[keyof PetAttributes, NeedVoiceKind]> = [
  ["hunger", "hungry"],
  ["energy", "sleepy"],
  ["affection", "affection"],
  ["cleanliness", "dirty"],
  ["happiness", "bored"],
];

/**
 * Detects when a stat crosses downward across 25% (1 bar left) or 12% (critical)
 * so Juro proactively speaks up as soon as he becomes hungry, sleepy, manja, dirty, or bored.
 */
export function detectCrossedNeedThreshold(
  prev: Partial<Record<keyof PetAttributes, number>>,
  next: Partial<Record<keyof PetAttributes, number>>
): NeedVoiceKind | null {
  let lowestKind: NeedVoiceKind | null = null;
  let lowestVal = Infinity;

  for (const [statKey, kind] of STAT_PAIRS) {
    const prevVal = prev[statKey];
    const nextVal = next[statKey];
    if (
      typeof prevVal !== "number" ||
      !Number.isFinite(prevVal) ||
      typeof nextVal !== "number" ||
      !Number.isFinite(nextVal)
    ) {
      continue;
    }

    const crossedMild =
      prevVal >= NEED_SPEECH_THRESHOLD && nextVal < NEED_SPEECH_THRESHOLD;
    const crossedCritical =
      prevVal >= CRITICAL_NEED_SPEECH_THRESHOLD &&
      nextVal < CRITICAL_NEED_SPEECH_THRESHOLD;

    if ((crossedMild || crossedCritical) && nextVal < lowestVal) {
      lowestVal = nextVal;
      lowestKind = kind;
    }
  }

  return lowestKind;
}
