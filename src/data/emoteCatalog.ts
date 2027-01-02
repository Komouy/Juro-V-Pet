export type GeneralEmoteId = "cheer" | "shy" | "surprised" | "grumpy";

export type PairEmoteId = "pair-highfive" | "pair-hug";

export type EmoteId = GeneralEmoteId | PairEmoteId;

export interface EmoteSpec {
  id: EmoteId;
  label: string;
  category: "general" | "pairing";
  durationMs: number;
  cooldownMs: number;
  /** Audio feedback kind played when triggered */
  sfx: "pop" | "happy" | "boing" | "sleep" | "success";
}

export const GENERAL_EMOTES: readonly EmoteSpec[] = [
  {
    id: "cheer",
    label: "Senang",
    category: "general",
    durationMs: 2600,
    cooldownMs: 1200,
    sfx: "happy",
  },
  {
    id: "shy",
    label: "Malu",
    category: "general",
    durationMs: 2600,
    cooldownMs: 1200,
    sfx: "pop",
  },
  {
    id: "surprised",
    label: "Kaget",
    category: "general",
    durationMs: 2200,
    cooldownMs: 1200,
    sfx: "boing",
  },
  {
    id: "grumpy",
    label: "Kesal",
    category: "general",
    durationMs: 2600,
    cooldownMs: 1200,
    sfx: "pop",
  },
] as const;

export const PAIRING_EMOTES: readonly EmoteSpec[] = [
  {
    id: "pair-highfive",
    label: "Tos",
    category: "pairing",
    durationMs: 2600,
    cooldownMs: 4000,
    sfx: "success",
  },
  {
    id: "pair-hug",
    label: "Peluk",
    category: "pairing",
    durationMs: 3000,
    cooldownMs: 4000,
    sfx: "happy",
  },
] as const;

export const ALL_EMOTES: readonly EmoteSpec[] = [
  ...GENERAL_EMOTES,
  ...PAIRING_EMOTES,
];

const EMOTE_BY_ID = new Map<string, EmoteSpec>(ALL_EMOTES.map((e) => [e.id, e]));

export function getEmoteById(id: string | null | undefined): EmoteSpec | null {
  if (!id) return null;
  return EMOTE_BY_ID.get(id) ?? null;
}

export function isValidEmoteId(id: unknown): id is EmoteId {
  return typeof id === "string" && EMOTE_BY_ID.has(id);
}

export function isPairEmoteId(id: unknown): id is PairEmoteId {
  const spec = typeof id === "string" ? EMOTE_BY_ID.get(id) : null;
  return spec?.category === "pairing";
}
