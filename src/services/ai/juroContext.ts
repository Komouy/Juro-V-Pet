/**
 * Shared Juro AI context types & environment/state evaluators.
 */

import type {
  CognitiveStageInfo,
  PetEmotionalState,
} from "../../engine/ai/cognitiveCore";
import type { CaregiverRelationshipInfo } from "../../types/caregiver";
import {
  JURO_CAMPFIRE_POS,
  JURO_FARM_POS,
  JURO_FISHING_PIER_POS,
} from "../../engine/world/worldLandmarks";
import { isSnowSeasonDate } from "../../types/ui";
import { evaluatePersonalityState } from "../../domain/cognition/personalityEngine";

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
  isButterflyActive?: boolean;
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
  interactionType?:
    | "feed"
    | "play"
    | "bath_scrub"
    | "bath_rinse"
    | "pet"
    | "general";
  memories?: string[];
  cognitiveTier?: CognitiveStageInfo;
  emotionalState?: PetEmotionalState;
  caregiverRelationship?: CaregiverRelationshipInfo;
}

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
      locationDescription:
        "duduk santai di atas bangku taman kayu di Bukit Timur memandang lembah luas",
    };
  }
  if (context.isBouncingOnTrampoline) {
    return {
      locationName: "Trampolin Jamur Lembah Barat",
      locationDescription:
        "sedang melompat-lompat riang di atas trampolin jamur merah berbintik",
    };
  }
  if (context.isInWater) {
    return {
      locationName: "Aliran Sungai Jernih Lembah",
      locationDescription:
        "berada di dalam air sungai jernih yang sejuk dan menyegarkan",
    };
  }
  if (context.isSleeping || context.currentState === "sleep") {
    return {
      locationName: "Kasur Daun Sudut Lembah",
      locationDescription:
        "berbaring nyaman di kasur daun empuk di sudut lembah yang hangat",
    };
  }
  if (context.position) {
    if (
      Math.hypot(
        context.position.x - JURO_CAMPFIRE_POS.x,
        context.position.z - JURO_CAMPFIRE_POS.z
      ) <= 3.5
    ) {
      return {
        locationName: "Api Unggun Lembah",
        locationDescription:
          "sedang menghangatkan diri di dekat Api Unggun dan panci masak yang harum",
      };
    }
    if (
      Math.hypot(
        context.position.x - JURO_FISHING_PIER_POS.x,
        context.position.z - JURO_FISHING_PIER_POS.z
      ) <= 3.5
    ) {
      return {
        locationName: "Dermaga Sungai",
        locationDescription:
          "berdiri di Dermaga Sungai kayu memandang air yang jernih",
      };
    }
    if (
      Math.hypot(
        context.position.x - JURO_FARM_POS.x,
        context.position.z - JURO_FARM_POS.z
      ) <= 5.2
    ) {
      return {
        locationName: "Kebun Lembah",
        locationDescription:
          "berada di dekat petak tanaman hijau Kebun Lembah",
      };
    }
  }
  return {
    locationName: "Padang Rumput Lembah Juro",
    locationDescription:
      "berada di hamparan padang rumput hijau yang luas di Lembah Juro",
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
  if (isSnowSeasonDate()) {
    return context.isNight
      ? "malam hari bersalju yang tenang di lembah dengan butiran salju lembut dan kunang-kunang hangat"
      : "hari bersalju periodik di lembah dengan udara sejuk, pepohonan berselimut salju, dan suasana damai";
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

  const evalState = evaluatePersonalityState(
    {
      hunger: context.hunger,
      energy: context.energy,
      cleanliness: context.cleanliness,
      happiness: context.happiness,
      affection: context.affection,
    },
    { isSleeping: context.isSleeping, isDizzy: context.isDizzy }
  );

  switch (evalState.mood) {
    case "hungry":
      return "lapar (perut keroncongan, mata memohon butuh makanan)";
    case "sleepy":
      return "lelah / mengantuk (mata sayu, ingin rebahan santai)";
    case "dirty":
      return "kotor (kulit pangsit kusam berdebu, ingin dimandikan)";
    case "angry":
      return "cemberut / ngambek (pipi menggembung, butuh perhatian dan elusan)";
    case "bored":
      return "bosan (menghela napas, ingin diajak main)";
    case "happy":
    case "butterfly_joy":
      return "sangat gembira dan berbunga-bunga (senyum lebar, tubuh pangsit berkilau)";
    default:
      return "ceria dan santai";
  }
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
  if (context.isDizzy)
    return "sedang pusing dan limbung melihat bintang kelap-kelip";
  if (context.isSleeping || context.currentState === "sleep")
    return "sedang tidur nyenyak di tempat tidurnya";
  if (context.isSittingOnBench)
    return "sedang duduk santai di kursi kayu bukit timur menikmati pemandangan lembah";
  if (context.isBouncingOnTrampoline)
    return "sedang asyik melompat-lompat tinggi di atas trampolin jamur";
  if (context.isInWater)
    return "sedang berenang mengarungi aliran sungai yang jernih dan sejuk";
  if (context.isPetting) return "sedang dielus-elus dengan hangat oleh pengasuh";
  if (context.isBathing)
    return "sedang dimandikan dengan busa sabun dan bilasan air sejuk";
  if (context.isEating || context.currentState === "eating") {
    const food = context.currentFoodName ? `${context.currentFoodName}` : "makanan";
    return `sedang menikmati ${food} dengan lahap`;
  }
  if (context.isPlaying || context.currentState === "play") {
    const toy = context.currentToyName ? `${context.currentToyName}` : "mainan";
    return `sedang asyik bermain dan bersenang-senang dengan ${toy}`;
  }
  if (context.isDragging || context.currentState === "dragging")
    return "sedang melayang di udara diangkat pengasuh";
  if (context.currentState === "wander")
    return "sedang berjalan-jalan menjelajahi padang rumput lembah";
  if (context.currentState === "curious")
    return "sedang mengamati lingkungan sekitar lembah dengan saksama";
  if (context.currentState === "happy")
    return "sedang dalam kondisi sangat bersemangat dan gembira";
  return "sedang berdiri santai menikmati suasana padang rumput";
}
