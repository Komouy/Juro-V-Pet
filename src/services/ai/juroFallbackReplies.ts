/**
 * Contextual offline/fallback reply generator for Juro (short cute 4-7 word monologues).
 */

import {
  computePetEmotionalState,
} from "../../engine/ai/cognitiveCore";
import {
  type PetChatContext,
  computePetActivity,
  computePetLocation,
} from "./juroContext";

export const JURO_FALLBACK_REPLIES = [
  "Anginnya sejuk, Juro senang!",
  "Hari ini asyik sekali!",
  "Rumput lembahnya empuk deh.",
  "Juro suka di sini bersamamu.",
  "Perut kenyang, hati senang!",
  "Langit lembahnya cantik banget.",
  "Ayo santai bareng Juro!",
];

export function getContextualFallbackReply(
  context?: PetChatContext,
  userPrompt?: string
): string {
  const promptLower = (userPrompt || "").toLowerCase();
  const loc = context
    ? computePetLocation(context)
    : {
        locationName: "Lembah Juro",
        locationDescription: "di padang rumput",
      };

  const emo =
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

  if (
    promptLower.includes("perasaan") ||
    promptLower.includes("gimana rasa") ||
    promptLower.includes("kondisi") ||
    promptLower.includes("emosi") ||
    promptLower.includes("mikirin")
  ) {
    return `Juro lagi ${emo.primaryEmotion.toLowerCase()}!`;
  }

  if (
    promptLower.includes("dimana") ||
    promptLower.includes("di mana") ||
    promptLower.includes("lokasi") ||
    promptLower.includes("posisi")
  ) {
    return `Juro lagi di ${loc.locationName}!`;
  }

  if (
    promptLower.includes("lagi apa") ||
    promptLower.includes("sedang apa") ||
    promptLower.includes("ngapain") ||
    promptLower.includes("buat apa")
  ) {
    const act =
      context?.currentActivity ||
      (context ? computePetActivity(context) : "santai");
    return `Juro lagi ${act}!`;
  }

  if (
    promptLower.includes("ada apa") ||
    promptLower.includes("cuaca") ||
    promptLower.includes("suasana") ||
    promptLower.includes("di luar")
  ) {
    if (context?.isRaining) return "Lembahnya lagi hujan sejuk!";
    if (context?.isNight) return "Langit lembahnya penuh bintang!";
    return "Lembahnya cerah dan adem banget!";
  }

  if (
    context?.interactionType === "feed" ||
    context?.isEating ||
    context?.currentState === "eating"
  ) {
    const food = context?.currentFoodName || "camilan";
    return `Wah, ${food} ini enak banget!`;
  }

  if (
    context?.interactionType === "play" ||
    context?.isPlaying ||
    context?.currentState === "play"
  ) {
    const toy = context?.currentToyName || "mainan";
    return `Main ${toy} seru banget!`;
  }

  if (
    context?.interactionType === "bath_scrub" ||
    context?.interactionType === "bath_rinse" ||
    context?.isBathing
  ) {
    return context?.interactionType === "bath_scrub"
      ? "Geli deh, busa sabunnya wangi!"
      : "Segar! Tubuh Juro bersih lagi.";
  }

  if (context?.interactionType === "pet" || context?.isPetting) {
    return "Hangat sekali elusanmu, Juro suka!";
  }

  if (context?.isButterflyActive) {
    return "Ada kupu-kupu cantik terbang!";
  }

  if (context?.isDizzy) {
    const dizzyOptions = [
      "Aduh, kepala Juro pusing berputar...",
      "Waduh, pusing! Bintangnya muter-muter...",
    ];
    return dizzyOptions[Math.floor(Math.random() * dizzyOptions.length)];
  }

  if (context?.isSleeping || context?.currentState === "sleep") {
    const sleepOptions = [
      "Hoam... Juro ngantuk, mimpi indah.",
      "Zzz... tidur nyenyak dulu ya.",
    ];
    return sleepOptions[Math.floor(Math.random() * sleepOptions.length)];
  }

  if (context?.isSittingOnBench) {
    const benchOptions = [
      "Kursi bukitnya sejuk banget!",
      "Enaknya santai di kursi ini.",
    ];
    return benchOptions[Math.floor(Math.random() * benchOptions.length)];
  }

  if (context?.isInWater) {
    const waterOptions = [
      "Air sungainya dingin dan segar!",
      "Asyik mengapung di air jernih!",
    ];
    return waterOptions[Math.floor(Math.random() * waterOptions.length)];
  }

  if (context?.isDragging || context?.currentState === "dragging") {
    return "Waa, Juro melayang tinggi!";
  }

  if (context && context.hunger < 45) {
    return "Perut Juro krucuk-krucuk, minta camilan!";
  }
  if (context && context.energy < 45) {
    return "Hoam... Juro butuh tidur sebentar.";
  }
  if (context && context.affection < 45) {
    return "Juro kangen dielus-elus nih.";
  }
  if (context && context.happiness < 45) {
    return "Bosan nih, ayo main trampolin!";
  }
  if (context && context.cleanliness < 45) {
    return "Agak kotor, mandi busa sabun yuk!";
  }
  if (context?.isRaining) {
    return "Hujannya sejuk, rumputnya wangi!";
  }
  if (context?.isNight) {
    return "Bintang malamnya cantik sekali.";
  }
  if (!context) {
    return JURO_FALLBACK_REPLIES[
      Math.floor(Math.random() * JURO_FALLBACK_REPLIES.length)
    ];
  }

  if (/^(?:halo|hai|hi|hello|pagi|siang|sore|malam)\b/i.test(promptLower)) {
    const cg = context.caregiverRelationship;
    return cg ? `Halo, ${cg.myCaregiverName}!` : "Halo! Juro senang deh!";
  }

  if (promptLower.includes("cerita") || promptLower.includes("harimu")) {
    return "Hari ini di lembah seru banget!";
  }

  if (promptLower.includes("suka main") || promptLower.includes("mainan")) {
    return "Juro suka trampolin dan bola!";
  }

  if (promptLower.includes("jalan") || promptLower.includes("taman")) {
    return "Yuk jalan di setapak jembatan!";
  }

  if (
    promptLower.includes("laper") ||
    promptLower.includes("lapar") ||
    promptLower.includes("makan")
  ) {
    return context.hunger < 60
      ? "Perut Juro lapar, minta camilan!"
      : "Perut Juro masih kenyang kok!";
  }

  if (promptLower.includes("mandi") || promptLower.includes("sabun")) {
    return context.cleanliness < 60
      ? "Yuk mandi busa sabun wangi!"
      : "Tubuh Juro masih bersih kok!";
  }

  if (
    promptLower.includes("tidur") ||
    promptLower.includes("ngantuk") ||
    promptLower.includes("mengantuk")
  ) {
    return context.energy < 50 || context.isNight
      ? "Hoam... mata Juro sudah berat."
      : "Juro masih semangat main kok!";
  }

  if (promptLower.includes("sedih") || promptLower.includes("semangat")) {
    return "Ada kamu, Juro selalu ceria!";
  }

  if (
    promptLower.includes("makasih") ||
    promptLower.includes("terima kasih")
  ) {
    return "Sama-sama, Juro sayang kamu!";
  }

  if (promptLower.includes("namaku") || promptLower.includes("ingat")) {
    const cg = context.caregiverRelationship;
    return cg
      ? `Tentu ingat, ${cg.myCaregiverName}!`
      : "Juro selalu ingat kamu kok!";
  }

  const cg = context?.caregiverRelationship;
  const defaultOptions = [
    cg?.caregiverCount === 2
      ? `Sayang ${cg.myCaregiverName} dan ${cg.partnerCaregiverName}!`
      : cg
      ? `Juro senang bersamamu, ${cg.myCaregiverName}!`
      : "Hari ini damai sekali deh.",
    "Semilir anginnya bikin adem.",
    "Enaknya rebahan di rumput.",
    "Tubuh jeli Juro kenyal banget!",
    "Lembahnya tenang dan hangat.",
  ];
  return defaultOptions[Math.floor(Math.random() * defaultOptions.length)];
}
