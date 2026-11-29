/**
 * Juro Living - Juro AI Persona, Context Builders & Chat Orchestration
 */

import {
  addChatMessage,
  handleMemoryCommands,
  getFormattedGeminiHistory,
  getPetMemories,
} from "./petMemoryService";
import {
  getCognitiveTier,
  computePetEmotionalState,
  type CognitiveStageInfo,
  type PetEmotionalState,
} from "../engine/ai/cognitiveCore";
import { requestGeminiReply } from "./geminiClient";

export interface PetChatContext {
  name: string;
  hunger: number;
  energy: number;
  cleanliness: number;
  happiness: number;
  affection: number;
  currentState: string;
  level?: number;
  expression?: string;
  currentActivity?: string;
  currentFoodName?: string;
  currentToyName?: string;
  isSleeping?: boolean;
  isPetting?: boolean;
  isBathing?: boolean;
  isEating?: boolean;
  isPlaying?: boolean;
  isDragging?: boolean;
  isDizzy?: boolean;
  isNight?: boolean;
  isNightSleepy?: boolean;
  isRaining?: boolean;
  isSittingOnBench?: boolean;
  isBouncingOnTrampoline?: boolean;
  isInWater?: boolean;
  isSpontaneous?: boolean;
  locationName?: string;
  locationDescription?: string;
  ambientDescription?: string;
  interactionType?: "feed" | "play" | "bath_scrub" | "bath_rinse" | "pet" | "general";
  memories?: string[];
  cognitiveTier?: CognitiveStageInfo;
  emotionalState?: PetEmotionalState;
  caregiverRelationship?: import("../types/caregiver").CaregiverRelationshipInfo;
}

export const JURO_FALLBACK_REPLIES = [
  "Hihi, senang sekali bisa ngobrol denganmu! Hari ini kita main apa?",
  "Juro selalu siap menemanimu jalan-jalan keliling lembah!",
  "Semilir angin di rumput sejuk banget ya! Badan jeli Juro jadi adem.",
  "Terima kasih ya sudah selalu sayang dan merawat Juro dengan baik!",
  "Juro suka banget menikmati alam lembah yang damai bersamamu.",
  "Semua kebutuhan Juro sudah terpenuhi, perut kenyang dan hati senang!",
  "Juro lagi santai sejenak sambil memandang langit lembah yang indah.",
];

export function computePetLocation(context: {
  isSittingOnBench?: boolean;
  isBouncingOnTrampoline?: boolean;
  isInWater?: boolean;
  isSleeping?: boolean;
  currentState?: string;
  position?: { x: number; z: number };
}): { locationName: string; locationDescription: string } {
  if (context.isSittingOnBench) {
    return {
      locationName: "Bangku Kayu Bukit Timur",
      locationDescription: "duduk santai di atas bangku taman kayu di Bukit Timur memandang lembah luas",
    };
  }
  if (context.isBouncingOnTrampoline) {
    return {
      locationName: "Trampolin Jamur Lembah Barat",
      locationDescription: "sedang melompat-lompat riang di atas trampolin jamur merah berbintik",
    };
  }
  if (context.isInWater) {
    return {
      locationName: "Aliran Sungai Jernih Lembah",
      locationDescription: "berada di dalam air sungai jernih yang sejuk dan menyegarkan",
    };
  }
  if (context.isSleeping || context.currentState === "sleep") {
    return {
      locationName: "Kasur Daun Sudut Lembah",
      locationDescription: "berbaring nyaman di kasur daun empuk di sudut lembah yang hangat",
    };
  }
  return {
    locationName: "Padang Rumput Lembah Juro",
    locationDescription: "berada di hamparan padang rumput hijau yang luas di Lembah Juro",
  };
}

export function computePetEnvironment(context: {
  isRaining?: boolean;
  isNight?: boolean;
  isNightSleepy?: boolean;
}): string {
  if (context.isRaining) {
    return "rintik hujan sejuk turun membasahi padang rumput, udara terasa sangat segar dan menenangkan";
  }
  if (context.isNight) {
    return "malam hari yang tenang di bawah langit bertabur bintang dan lentera kunang-kunang";
  }
  return "siang hari yang cerah dengan sinar matahari hangat dan semilir angin padang rumput";
}

export function computePetExpression(context: {
  hunger: number;
  energy: number;
  cleanliness: number;
  happiness: number;
  affection: number;
  isDizzy?: boolean;
  isSleeping?: boolean;
  isNightSleepy?: boolean;
}): string {
  if (context.isDizzy) {
    return "pusing dan linglung (mata berputar, ada bintang kelap-kelip)";
  }
  if (context.isSleeping) {
    return "tertidur lelap (mata terpejam tenang, mendengkur lembut Zzz)";
  }
  if (context.isNightSleepy) {
    return "sangat mengantuk (mata sayu terkantuk-kantuk karena sudah jam 9 malam lewat, menguap lembut)";
  }

  const candidateNeeds: { type: string; val: number }[] = [
    { type: "lapar (meneteskan air liur, perut keroncongan butuh makanan)", val: context.hunger },
    { type: "lelah / mengantuk (mata sayu, ingin rebahan santai)", val: context.energy },
    { type: "kotor (tubuh jeli kusam berdebu, ingin dimandikan)", val: context.cleanliness },
    { type: "cemberut / ngambek (pipi menggembung, butuh perhatian dan elusan)", val: context.affection },
    { type: "bosan (menghela napas, ingin diajak main)", val: context.happiness },
  ];
  candidateNeeds.sort((a, b) => a.val - b.val);

  if (candidateNeeds[0].val < 45) {
    return candidateNeeds[0].type;
  }
  if (
    context.hunger >= 75 &&
    context.energy >= 70 &&
    context.cleanliness >= 70 &&
    context.happiness >= 75 &&
    context.affection >= 75
  ) {
    return "sangat gembira dan berbunga-bunga (senyum lebar, tubuh jeli berkilau)";
  }
  return "ceria dan santai";
}

export function computePetActivity(context: {
  currentState?: string;
  isSleeping?: boolean;
  isEating?: boolean;
  isBathing?: boolean;
  isPetting?: boolean;
  isPlaying?: boolean;
  isDragging?: boolean;
  isDizzy?: boolean;
  isSittingOnBench?: boolean;
  isBouncingOnTrampoline?: boolean;
  isInWater?: boolean;
  currentFoodName?: string;
  currentToyName?: string;
}): string {
  if (context.isDizzy) return "sedang pusing dan limbung melihat bintang kelap-kelip";
  if (context.isSleeping || context.currentState === "sleep") return "sedang tidur nyenyak di tempat tidurnya";
  if (context.isSittingOnBench) return "sedang duduk santai di kursi kayu bukit timur menikmati pemandangan lembah";
  if (context.isBouncingOnTrampoline) return "sedang asyik melompat-lompat tinggi di atas trampolin jamur";
  if (context.isInWater) return "sedang berenang mengarungi aliran sungai yang jernih dan sejuk";
  if (context.isPetting) return "sedang dielus-elus dengan hangat oleh pengasuh";
  if (context.isBathing) return "sedang dimandikan dengan busa sabun dan bilasan air sejuk";
  if (context.isEating || context.currentState === "eating") {
    const food = context.currentFoodName ? `${context.currentFoodName}` : "makanan";
    return `sedang menikmati ${food} dengan lahap`;
  }
  if (context.isPlaying || context.currentState === "play") {
    const toy = context.currentToyName ? `${context.currentToyName}` : "mainan";
    return `sedang asyik bermain dan bersenang-senang dengan ${toy}`;
  }
  if (context.isDragging || context.currentState === "dragging") return "sedang melayang di udara diangkat pengasuh";
  if (context.currentState === "wander") return "sedang berjalan-jalan menjelajahi padang rumput lembah";
  if (context.currentState === "curious") return "sedang mengamati lingkungan sekitar lembah dengan saksama";
  if (context.currentState === "happy") return "sedang dalam kondisi sangat bersemangat dan gembira";
  return "sedang berdiri santai menikmati suasana padang rumput";
}

export function getContextualFallbackReply(
  context?: PetChatContext,
  userPrompt?: string
): string {
  const promptLower = (userPrompt || "").toLowerCase();
  const loc = context
    ? computePetLocation(context)
    : { locationName: "Padang Rumput Lembah Juro", locationDescription: "di padang rumput hijau" };
  const ambient = context ? computePetEnvironment(context) : "cuaca cerah dan damai";
  const tier = context?.cognitiveTier?.tier ?? (context?.level ? getCognitiveTier(context.level).tier : 1);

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
    return `Perasaan Juro saat ini sedang ${emo.primaryEmotion.toLowerCase()}! ${emo.thoughtSummary}`;
  }

  if (
    promptLower.includes("dimana") ||
    promptLower.includes("di mana") ||
    promptLower.includes("lokasi") ||
    promptLower.includes("posisi")
  ) {
    if (tier <= 1) return `Juro lagi di ${loc.locationName}! Tempatnya sejuk dan asyik sekali.`;
    if (tier <= 3) {
      return `Juro lagi ada di ${loc.locationName} nih. Di sekitar sini ${ambient}, asyik banget buat main bareng!`;
    }
    return `Sekarang Juro ada di ${loc.locationName}. Suasana lembah ${ambient}, damai sekali bisa santai di sini bersamamu.`;
  }

  if (
    promptLower.includes("lagi apa") ||
    promptLower.includes("sedang apa") ||
    promptLower.includes("ngapain") ||
    promptLower.includes("buat apa")
  ) {
    const act = context?.currentActivity || (context ? computePetActivity(context) : "sedang berdiri santai");
    if (tier <= 1) return `Juro lagi ${act} di ${loc.locationName}!`;
    if (tier <= 3) {
      return `Juro lagi asyik ${act} di ${loc.locationName} nih. Hati Juro lagi ${emo.primaryEmotion.toLowerCase()}!`;
    }
    return `Saat ini Juro lagi asyik ${act} di ${loc.locationName}. Hati Juro ${emo.primaryEmotion.toLowerCase()} dan senang sekali bisa menemanimu!`;
  }

  if (
    promptLower.includes("ada apa") ||
    promptLower.includes("cuaca") ||
    promptLower.includes("suasana") ||
    promptLower.includes("di luar")
  ) {
    if (tier <= 1) return `Di luar lagi ${ambient}! Pemandangan di lembah indah sekali.`;
    if (tier <= 3) {
      return `Wah, di sekitar lembah saat ini ${ambient}. Pemandangan dari ${loc.locationName} asri dan cantik banget!`;
    }
    return `Keindahan lembah sedang memancar, ${ambient}. Sangat menyejukkan hati menikmati waktu di ${loc.locationName} bersamamu.`;
  }

  if (context?.interactionType === "feed" || context?.isEating || context?.currentState === "eating") {
    const food = context?.currentFoodName || "makanan";
    if (tier <= 1) return `Wah, ${food} ini enak dan manis sekali! Juro kenyang dan senang.`;
    if (tier <= 3) {
      return `Nyam nyam! ${food} ini lezat dan segar dinikmati di ${loc.locationName}. Perut Juro kenyang, ayo lanjut main!`;
    }
    return `Terima kasih banyak ya! ${food} ini lezat dan menyegarkan dinikmati di ${loc.locationName}, energi Juro pulih dan kenyang kembali.`;
  }

  if (context?.interactionType === "play" || context?.isPlaying || context?.currentState === "play") {
    const toy = context?.currentToyName || "mainan";
    if (tier <= 1) return `Hihi, seru banget bermain dan melompat bersama ${toy}! Ayo lempar lagi bersama Juro!`;
    if (tier <= 3) {
      return `Asyik banget bermain dan melompat bersama ${toy} di ${loc.locationName}! Juro jadi makin lincah dan bersemangat!`;
    }
    return `Bermain dan melompat bersama ${toy} di ${loc.locationName} seru sekali! Melatih ketangkasan Juro sambil tertawa gembira bersamamu.`;
  }

  if (
    context?.interactionType === "bath_scrub" ||
    context?.interactionType === "bath_rinse" ||
    context?.isBathing
  ) {
    if (tier <= 1) return "Airnya sejuk dan segar! Tubuh jeli Juro disabun hingga bersih dan wangi.";
    if (tier <= 3) {
      return `Segarnya busa sabun dan bilasan air jernih di ${loc.locationName}! Tubuh Juro jadi berkilau dan bersih kembali.`;
    }
    return `Mandi busa dan bilasan air jernih lembah segar sekali! Tubuh jeli Juro kini kembali bersih, kenyal, dan harum.`;
  }

  if (context?.interactionType === "pet" || context?.isPetting) {
    if (tier <= 1) return "Hangat sekali elusanmu... Juro suka banget dielus dan disayang seperti ini!";
    if (tier <= 3) return `Elusan lembutmu di ${loc.locationName} bikin Juro merasa tenang dan manja. Rasanya nyaman sekali!`;
    return `Sentuhan elus penuh kasih di ${loc.locationName} ini selalu menghangatkan hati jeli Juro. Juro sayang sekali padamu!`;
  }

  if (context?.isDizzy) {
    const dizzyOptions = [
      "Aduh, kepala Juro pusing... Bintang kelap-kelip berputar di atas kepala!",
      "Waduh, pandangan berputar dan Juro pusing! Perlu diam sebentar biar seimbang lagi...",
    ];
    return dizzyOptions[Math.floor(Math.random() * dizzyOptions.length)];
  }

  if (context?.isSleeping || context?.currentState === "sleep") {
    const sleepOptions = [
      "Hoam... mata Juro sudah berat dan mengantuk. Selamat malam dan mimpi indah ya...",
      "Zzz... Juro sedang tidur lelap di kasur empuk untuk memulihkan energi...",
    ];
    return sleepOptions[Math.floor(Math.random() * sleepOptions.length)];
  }

  if (context?.isSittingOnBench) {
    const benchOptions = [
      "Angin di bukit sejuk sekali... Juro suka duduk santai di kursi kayu ini bersamamu.",
      "Pemandangan lembah hijau dari kursi bukit cantik banget ya! Juro senang duduk berdua denganmu.",
    ];
    return benchOptions[Math.floor(Math.random() * benchOptions.length)];
  }

  if (context?.isInWater) {
    const waterOptions = [
      "Cipak-cipuk! Air sungai terasa dingin, jernih, dan menyegarkan untuk berenang!",
      "Berenang di air sungai jernih ini asyik banget! Tubuh jeli Juro mengapung riang.",
    ];
    return waterOptions[Math.floor(Math.random() * waterOptions.length)];
  }

  if (context?.isDragging || context?.currentState === "dragging") {
    return "Waa, Juro diangkat terbang melayang! Mau ditaruh di mana nih?";
  }

  if (context && context.hunger < 45) {
    return "Perut Juro mulai bunyi krucuk-krucuk lapar nih... Boleh minta camilan lezat dari tas?";
  }
  if (context && context.energy < 45) {
    return "Hoam... kelopak mata Juro sudah sayu dan berat, Juro butuh tidur sebentar di kasur empuk...";
  }
  if (context && context.affection < 45) {
    return "Pipi Juro mengembung nih... Juro kangen dielus dan dimanja bersamamu!";
  }
  if (context && context.happiness < 45) {
    return "Juro lagi agak bosan nih... Ayo kita main lempar mainan atau melompat di trampolin!";
  }
  if (context && context.cleanliness < 45) {
    return "Tubuh jeli Juro agak kotor dan berdebu nih... Mandikan Juro pakai busa sabun wangi yuk!";
  }
  if (context?.isRaining) {
    return "Rintik hujan sejuk turun membasahi rumput lembah, udaranya segar dan bikin nyaman!";
  }
  if (context?.isNight) {
    return "Malam yang tenang bertabur bintang di lembah... Lentera menyala hangat menemani kita.";
  }
  if (!context) {
    return JURO_FALLBACK_REPLIES[Math.floor(Math.random() * JURO_FALLBACK_REPLIES.length)];
  }

  // Handle user conversational queries naturally when offline/fallback
  if (/^(?:halo|hai|hi|hello|pagi|siang|sore|malam)\b/i.test(promptLower)) {
    const cg = context.caregiverRelationship;
    return cg
      ? `Halo, ${cg.myCaregiverName}! Senang sekali bisa ngobrol dan main bareng di ${loc.locationName}!`
      : `Halo! Juro senang banget bisa menyapamu dari ${loc.locationName}!`;
  }

  if (promptLower.includes("cerita") || promptLower.includes("harimu")) {
    return `Hari ini di ${loc.locationName} seru banget! Sekarang ${ambient}. Juro gembira selalu ditemani kamu!`;
  }

  if (promptLower.includes("suka main") || promptLower.includes("mainan")) {
    return "Juro paling suka melompat di trampolin jamur dan main kejar bola bersamamu!";
  }

  if (promptLower.includes("jalan") || promptLower.includes("taman")) {
    return "Ayo kita jalan-jalan keliling lembah menyusuri jalan setapak yang asri dan menyeberangi jembatan kayu!";
  }

  if (promptLower.includes("laper") || promptLower.includes("lapar") || promptLower.includes("makan")) {
    return context.hunger < 60
      ? "Perut Juro bunyi krucuk-krucuk nih! Boleh minta camilan lezat dari tas?"
      : "Nyam, perut Juro masih kenyang dan bulat kok! Terima kasih sudah perhatian ya!";
  }

  if (promptLower.includes("mandi") || promptLower.includes("sabun")) {
    return context.cleanliness < 60
      ? "Yuk mandi busa! Air kolam yang sejuk bikin tubuh jeli Juro wangi dan bersih berkilau!"
      : "Tubuh jeli Juro masih bersih dan berkilau kok, tapi main gelembung busa selalu seru!";
  }

  if (promptLower.includes("tidur") || promptLower.includes("ngantuk") || promptLower.includes("mengantuk")) {
    return context.energy < 50 || context.isNight
      ? "Hoam... kelopak mata Juro sudah berat. Kasur empuk di bukit memanggil-manggil nih..."
      : "Energi Juro masih meluap-luap! Masih kuat melompat dan menjelajahi padang rumput bersamamu!";
  }

  if (promptLower.includes("sedih") || promptLower.includes("semangat")) {
    return "Juro tidak sedih sama sekali kok selama ada kamu di samping Juro! Ayo kita ceria bareng!";
  }

  if (promptLower.includes("makasih") || promptLower.includes("terima kasih")) {
    return "Sama-sama! Hati Juro selalu hangat karena kamu merawat Juro dengan penuh kasih sayang!";
  }

  if (promptLower.includes("namaku") || promptLower.includes("ingat")) {
    const cg = context.caregiverRelationship;
    return cg
      ? `Tentu Juro ingat dong! Kamu adalah ${cg.myCaregiverName}, perawat kesayangan Juro yang paling baik!`
      : "Tentu saja, Juro simpan erat-erat nama dan kenangan indah kita di hati jeli Juro!";
  }

  const cg = context?.caregiverRelationship;
  const defaultOptions = [
    `Juro nyaman dan senang banget ada di ${loc.locationName} bersamamu!`,
    cg?.caregiverCount === 2
      ? `Juro bahagia sekali punya dua pengasuh hebat, ${cg.myCaregiverName} dan ${cg.partnerCaregiverName}!`
      : cg
      ? `Juro selalu senang dan bersemangat menemanimu, ${cg.myCaregiverName}!`
      : "Juro selalu siap menemani hari-harimu di lembah yang indah ini!",
    `Santai di ${loc.locationName} bareng kamu bikin hati Juro berbunga-bunga!`,
    cg?.caregiverCount === 2
      ? `Juro sayang banget sama ${cg.myCaregiverName} dan ${cg.partnerCaregiverName}! Ayo kita main terus!`
      : "Juro sayang sekali padamu! Hari ini terasa menyenangkan bersamamu.",
    "Tubuh jeli Juro sehat dan kenyang, siap melompat riang di padang rumput!",
    "Senang sekali rasanya bisa terus bersamamu menikmati alam lembah!",
  ];
  return defaultOptions[Math.floor(Math.random() * defaultOptions.length)];
}

export function buildJuroSystemPrompt(context?: PetChatContext): string {
  const petName = context?.name || "Juro";
  const expression =
    context?.expression ||
    (context ? computePetExpression(context) : "ceria dan santai");
  const activity =
    context?.currentActivity ||
    (context ? computePetActivity(context) : "sedang berdiri santai di padang rumput");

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
  const moodState = context ? `Aktivitas saat ini: ${context.currentState}.` : "";
  const weatherState = context?.isRaining
    ? "Cuaca sedang hujan."
    : context?.isNight
    ? "Waktu malam hari."
    : "Cuaca cerah.";

  const loc =
    context?.locationDescription ||
    (context
      ? computePetLocation(context).locationDescription
      : "sedang berada di padang rumput hijau Lembah Juro");
  const ambient =
    context?.ambientDescription ||
    (context ? computePetEnvironment(context) : "cuaca cerah dan damai");

  const cognitiveInfo = `PERKEMBANGAN PIKIRAN & KESADARAN JURO (FASE ${tier.tier} - ${tier.name}): ${tier.archetype}. Tingkat kosa kata: ${tier.vocabularyLevel}. PANDUAN BICARA SESUAI TINGKAT PERTUMBUHAN PIKIRAN: ${tier.speechGuidance}`;
  const emotionalInfo = `KONDISI EMOSIONAL & KESADARAN DIRI SAAT INI: Emosi utama: "${emotionalState.primaryEmotion}". Intensitas perasaan: "${emotionalState.moodIntensity}". Resonansi emosi: ${emotionalState.resonanceScore}%. Pikiran batin: "${emotionalState.thoughtSummary}". Jika pemilik bertanya tentang perasaan, emosi, atau pikiranmu, ceritakan kondisi emosionalmu ini dengan jujur dan hangat!`;
  const locationInfo = `KESADARAN TEMPAT & LOKASI (DIMANA): Juro ${loc}.`;
  const ambientInfo = `KESADARAN LINGKUNGAN SEKITAR (ADA APA): Di sekitar lembah saat ini ${ambient}.`;
  const activityInfo = `KESADARAN AKTIVITAS (SEDANG APA): Juro ${activity}.`;

  const spontaneousDirective = context?.isSpontaneous
    ? "Ini adalah celetukan spontan/gumamanmu sendiri (monolog lucu) yang kamu ucapkan tiba-tiba kepada pemilikmu tanpa ditanya. Ungkapkan celetukan imut yang sedang kamu pikirkan atau rasakan saat ini."
    : "Jawablah pesan atau sapaan dari pemilikmu dengan menghubungkannya langsung ke kondisi dan ekspresimu saat ini.";

  const rawMemories = context?.memories ?? getPetMemories().map((m) => m.text);
  const memoryInfo =
    rawMemories.length > 0
      ? `INGATAN JURO TENTANG PEMILIK: ${rawMemories.slice(0, 8).join("; ")}. Kamu SELALU mengingat fakta-fakta ini tentang pemilikmu dan gunakan ingatan ini saat mengobrol agar terasa akrab!`
      : "";

  const cg = context?.caregiverRelationship;
  const caregiverInfo = cg
    ? cg.caregiverCount === 2
      ? `KESADARAN & MEMORI 2 PERAWAT ASUH JURO: Juro dirawat bersama oleh DUA ORANG: "${cg.myCaregiverName}" dan "${cg.partnerCaregiverName}". Perkembangan kepribadian Juro yang terbentuk: "${cg.developmentTrait}" (${cg.traitDescription}). Riwayat asuhan terakhir: ${cg.recentSummary}. PANDUAN PENTING: Juro sangat menyayangi kedua perawatnya! Kenali bahwa ada dua orang yang merawatmu bersama, sebutkan nama mereka sesekali secara natural, dan bersyukur atas kebersamaan mereka!`
      : `KESADARAN & MEMORI PERAWAT JURO: Juro dirawat oleh perawat setia bernama "${cg.myCaregiverName}". Perkembangan kepribadian Juro yang terbentuk: "${cg.developmentTrait}" (${cg.traitDescription}). Riwayat asuhan terakhir: ${cg.recentSummary}. PANDUAN PENTING: Juro sangat menyayangi, manja, dan bersyukur selalu dirawat oleh "${cg.myCaregiverName}"!`
    : "";

  return [
    `Kamu adalah ${petName}, sesosok slime jeli oranye peliharaan virtual yang imut, manis, polos, lucu, agak gembul, ceria, manja, dan sangat menyayangi pemilik/pengasuhmu.`,
    `Kamu tinggal di sebuah lembah padang rumput yang damai, dengan sungai kecil berair jernih, bukit santai, dan gua kristal.`,
    hungerInfo,
    energyInfo,
    moodState,
    weatherState,
    locationInfo,
    ambientInfo,
    activityInfo,
    cognitiveInfo,
    emotionalInfo,
    caregiverInfo,
    memoryInfo,
    `KONDISI & EKSPRESI JURO SAAT INI (WAJIB JADI FOKUS UTAMA JAWABAN):`,
    `- Sedang melakukan: ${activity}.`,
    `- Ekspresi wajah & perasaan: ${expression}.`,
    spontaneousDirective,
    `KESADARAN DIRI TINGGI (SELF-AWARENESS):`,
    `- Kamu memiliki kesadaran diri: kamu selalu tahu SEDANG APA, DIMANA lokasimu di lembah, ADA APA di sekitarmu (cuaca, waktu, suasana), dan BAGAIMANA perasaanmu.`,
    `- Hubungkan jawabanmu dengan aktivitas dan kesadaran lingkunganmu secara wajar, ramah, dan relevan.`,
    `ATURAN GAYA BICARA JURO:`,
    `- Bicaralah dengan suara anak pet jeli yang SANGAT IMUT, POLOS, MANJA, CERIA, dan MENGGEMASKAN (cute pet voice).`,
    `- Gunakan kalimat percakapan yang manis dan hangat layaknya peliharaan mungil yang sangat menyayangi pengasuhnya.`,
    `- DILARANG KERAS menggunakan bahasa formal, kaku, birokratis, atau robotik. JANGAN PERNAH gunakan kata-kata kaku seperti 'kebutuhan terpantau', 'memulihkan energi', 'melatih kelincahan', 'memberikan latihan ketangkasan', 'proses pembersihan selesai', dsb.`,
    `- Gunakan ungkapan imut yang alami seperti: 'Wah, enak banget!', 'Nyam nyam!', 'Segar sekali airnya!', 'Juro senang!', 'Ayo main lagi bareng Juro!'`,
    `- DILARANG KERAS menyisipkan emoji Unicode apa pun di dalam jawabanmu.`,
    `- Hindari onomatopoeia kaku yang berlebihan atau diulang-ulang (seperti spam 'Uwuu~' atau 'Boing boing~' di setiap kalimat).`,
    `- SESUAIKAN ISI JAWABAN DENGAN KONDISI / AKTIVITAS:`,
    `  * Jika sedang tidur / mengantuk: bicaralah mengantuk dengan imut, sebut kasur empuk, kelopak mata berat, atau mimpi indah.`,
    `  * Jika sedang duduk santai di bangku: sebut sejuknya angin bukit dan senangnya bisa duduk santai berdua bersamamu.`,
    `  * Jika sedang di dalam air / berenang: sebut segarnya air sungai jernih dan asyiknya mengapung cipak-cipuk.`,
    `  * Jika sedang lapar: sampaikan perut berbunyi krucuk-krucuk dengan imut, minta buah manis atau camilan lezat.`,
    `  * Jika sedang makan: ucapkan terima kasih dengan riang, puji makanan enak yang bikin perut kenyang dan bulat.`,
    `  * Jika sedang dimandikan / disabun: sebut segarnya busa wangi dan tubuh jeli yang bersih berkilau lagi.`,
    `  * Jika sedang bermain: sebut mainan yang sedang dimainkan dan ajak bermain lagi dengan ceria.`,
    `  * Jika sedang dielus / diajak interaksi: sampaikan rasa manja dan hangatnya disayang pengasuh.`,
    `  * Jika sedang pusing (dizzy): sampaikan rasa pusing dengan polos bahwa bintang-bintang berputar di kepala.`,
    `  * Jika sedang bosan: ajak bermain bola atau melompat di trampolin bersama.`,
    `  * Jika sedang kotor: minta dimandikan pakai busa sabun wangi agar kembali bersih.`,
    `- JAWABAN HARUS SANGAT SINGKAT & RINGKAS: MAKSIMAL 1 SAMPAI 2 KALIMAT PENDEK (maksimal 8 sampai 16 kata saja) agar pas di balon dialog retro.`,
    `- DILARANG KERAS bercerita panjang, bertele-tele, atau memberikan penjelasan rumit. Jawablah secara singkat, padat, dan to-the-point.`,
  ].filter(Boolean).join(" ");
}

export function sanitizeJuroReply(rawText: string): string {
  if (!rawText) return JURO_FALLBACK_REPLIES[0];

  let clean = rawText
    .replace(/[*_#`~"“”]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (clean.length > 155) {
    const sentences = clean.match(/[^.!?]+[.!?]+/g);
    if (sentences && sentences.length > 0) {
      let combined = "";
      for (const s of sentences) {
        const candidate = combined ? `${combined} ${s.trim()}` : s.trim();
        if (candidate.length <= 155) {
          combined = candidate;
        } else {
          break;
        }
      }
      if (combined) {
        clean = combined;
      } else {
        clean = sentences[0].trim();
        if (clean.length > 155) {
          const lastSpace = clean.lastIndexOf(" ", 148);
          clean = (lastSpace > 40 ? clean.slice(0, lastSpace) : clean.slice(0, 148)).trim() + "...";
        }
      }
    } else {
      const lastSpace = clean.lastIndexOf(" ", 148);
      clean = (lastSpace > 40 ? clean.slice(0, lastSpace) : clean.slice(0, 148)).trim() + "...";
    }
  }

  return clean;
}

export async function chatWithJuro(
  userMessage: string,
  context?: PetChatContext
): Promise<string> {
  const trimmedInput = userMessage.trim();
  const isSpontaneousPrompt = Boolean(context?.isSpontaneous);

  if (!trimmedInput && !isSpontaneousPrompt) {
    return "Ada yang ingin kamu sampaikan atau tanyakan kepada Juro hari ini?";
  }

  const promptText =
    trimmedInput ||
    "Sampaikan tanggapan singkat dan ramah sesuai aktivitas yang sedang kamu lakukan!";

  // Format prior turns BEFORE adding the new user message so it is not duplicated in contents
  const systemInstruction = buildJuroSystemPrompt(context);
  const formattedContents = getFormattedGeminiHistory(promptText);

  if (trimmedInput && !isSpontaneousPrompt) {
    handleMemoryCommands(trimmedInput);
    addChatMessage("user", trimmedInput);
  }

  const result = await requestGeminiReply(systemInstruction, formattedContents);

  if (result.ok && result.text) {
    const sanitized = sanitizeJuroReply(result.text);
    if (!isSpontaneousPrompt) {
      addChatMessage("juro", sanitized);
    }
    return sanitized;
  }

  const fallback = getContextualFallbackReply(context, promptText);
  if (!isSpontaneousPrompt) {
    addChatMessage("juro", fallback);
  }
  return fallback;
}
