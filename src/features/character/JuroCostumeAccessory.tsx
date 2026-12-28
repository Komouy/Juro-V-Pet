import React from "react";
import { CatCreamCakeAccessory } from "./CatCreamCakeAccessory";
import { HoneyBeeAccessory } from "./costumes/HoneyBeeAccessory";
import { NinjaBaoAccessory } from "./costumes/NinjaBaoAccessory";
import { PirateCaptainAccessory } from "./costumes/PirateCaptainAccessory";
import { SwimDuckAccessory } from "./costumes/SwimDuckAccessory";
import { FrogHoodieAccessory } from "./costumes/FrogHoodieAccessory";

export interface JuroCostumeAccessoryProps {
  modelVariant?: string;
  shadowsEnabled?: boolean;
}

/**
 * Unified 3D costume accessory dispatcher shared across the main Valley viewport
 * and the Evolution 3D preview canvas.
 */
export const JuroCostumeAccessory: React.FC<JuroCostumeAccessoryProps> = React.memo(
  ({ modelVariant, shadowsEnabled = false }) => {
    switch (modelVariant) {
      case "cat-cream-cake":
        return <CatCreamCakeAccessory shadowsEnabled={shadowsEnabled} />;
      case "honey-bee":
        return <HoneyBeeAccessory shadowsEnabled={shadowsEnabled} />;
      case "ninja-bao":
        return <NinjaBaoAccessory shadowsEnabled={shadowsEnabled} />;
      case "pirate-captain":
        return <PirateCaptainAccessory shadowsEnabled={shadowsEnabled} />;
      case "swim-duck":
        return <SwimDuckAccessory shadowsEnabled={shadowsEnabled} />;
      case "frog-hoodie":
        return <FrogHoodieAccessory shadowsEnabled={shadowsEnabled} />;
      default:
        return null;
    }
  }
);
JuroCostumeAccessory.displayName = "JuroCostumeAccessory";
