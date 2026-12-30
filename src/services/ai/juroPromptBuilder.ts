/**
 * System prompt builder & response sanitizer for Juro AI.
 */

import { getPetMemories } from "../petMemoryService";
import {
  getCognitiveTier,
  computePetEmotionalState,
} from "../../engine/ai/cognitiveCore";
import { evaluateUrgentNeedSpeech } from "../../domain/cognition/needSpeechEngine";
import { JURO_FALLBACK_REPLIES } from "./juroFallbackReplies";
import {
  type PetChatContext,
  computePetActivity,
  computePetEnvironment,
  computePetExpression,
  computePetLocation,
} from "./juroContext";

export function buildJuroSystemPrompt(context?: PetChatContext): string {
  const petName = context?.name || "Juro";
  const expression =
    context?.expression ||
    (context ? computePetExpression(context) : "ceria dan santai");
  const activity =
    context?.currentActivity ||
    (context
      ? computePetActivity(context)
      : "sedang berdiri santai di padang rumput");

  const tier = context?.cognitiveTier || getCognitiveTier(context?.level ?? 1);
  const emotionalState =
    context?.emotionalState ||
    computePetEmotionalState(
      {
        hunger: context?.hunger,
        energy: context?.energy,
        happiness: context?.happiness,
        cleanliness: context?.cleanliness,
        affection: context?.affection,
      },
      context
    );

  const hungerInfo = context ? `Kondisi lapar: ${context.hunger}/100.` : "";
  const energyInfo = context ? `Kondisi energi: ${context.energy}/100.` : "";
  const extraStatsInfo = context
    ? `Bersih: ${context.cleanliness}/100. Kasih: ${context.affection}/100. Senang: ${context.happiness}/100.`
    : "";
  const urgentNeed = context
    ? evaluateUrgentNeedSpeech(context, {
        isSleeping: context.isSleeping || context.currentState === "sleep",
        isDizzy: context.isDizzy,
        isNightSleepy: context.isNightSleepy,
      })
    : null;
  const moodState = context
    ? `Aktivitas saat ini: ${context.currentState}.`
    : "";
  const weatherState = context?.isRaining
    ? "Cuaca sedang hujan."
    : context?.isNight
    ? "Waktu malam hari."
    : "Cuaca cerah.";

  const loc =
    context?.locationDescription ||
    (context
      ? computePetLocation(context).locationDescription
      : "padang rumput hijau Lembah Juro");
  const ambient =
    context?.ambientDescription ||
    (context ? computePetEnvironment(context) : "cuaca cerah dan damai");

  const butterflyInfo = Boolean(context?.isButterflyActive);

  const rawMemories = context?.memories ?? getPetMemories().map((m) => m.text);
  const memoryInfo =
    rawMemories.length > 0 ? `Ingatan: ${rawMemories.slice(0, 4).join("; ")}.` : "";

  const cg = context?.caregiverRelationship;
  const caregiverInfo = cg
    ? cg.caregiverCount === 2
      ? `Dirawat oleh ${cg.myCaregiverName} dan ${cg.partnerCaregiverName} (${cg.developmentTrait}).`
      : `Dirawat oleh ${cg.myCaregiverName} (${cg.developmentTrait}).`
    : "";

  const modeHint = context?.isSpontaneous
    ? "Ini celetukan spontan/gumamanmu sendiri tanpa ditanya."
    : "Berikan reaksi singkat yang manis sesuai kondisimu.";

  return [
    `Kamu adalah ${petName}, pangsit oranye mungil yang imut, polos, ceria, dan manja.`,
    `Fase ${tier.tier} (${tier.name}): ${tier.speechGuidance}`,
    hungerInfo,
    energyInfo,
    extraStatsInfo,
    moodState,
    weatherState,
    `Lokasi: ${loc}. Suasana: ${ambient}.`,
    `Aktivitas: ${activity}. Ekspresi: ${expression}.`,
    `Emosi: ${emotionalState.primaryEmotion} (${emotionalState.thoughtSummary}).`,
    urgentNeed ? `Kebutuhan mendesak: ${urgentNeed.promptInstruction}` : "",
    butterflyInfo ? "Momen spesial: ada kupu-kupu terbang di sekitarmu!" : "",
    caregiverInfo,
    memoryInfo,
    modeHint,
    `ATURAN:`,
    `- Pakai suara pet imut yang ringan, manis, dan alami.`,
    `- Dilarang bahasa formal/kaku atau robotik.`,
    `- Dilarang emoji Unicode dan dilarang mengulang kata kaku berlebihan.`,
    `- Jawab SANGAT SINGKAT: 1 kalimat lucu (maksimal 4 sampai 7 kata saja) agar pas di balon kecil.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function sanitizeJuroReply(rawText: string): string {
  if (!rawText) return JURO_FALLBACK_REPLIES[0];

  let clean = rawText
    .replace(/[*_#`~"“”]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Always take only the first short sentence/clause when longer than 65 chars
  if (clean.length > 65) {
    const sentences = clean.match(/[^.!?]+[.!?]+/g);
    if (sentences && sentences.length > 0) {
      clean = sentences[0].trim();
    }
    if (clean.length > 65) {
      const lastSpace = clean.lastIndexOf(" ", 58);
      clean =
        (lastSpace > 20 ? clean.slice(0, lastSpace) : clean.slice(0, 58)).trim() +
        "...";
    }
  }

  return clean;
}
