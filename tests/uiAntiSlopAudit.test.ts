import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf-8");
}

function collectFiles(dirRel: string): string[] {
  const full = path.join(process.cwd(), dirRel);
  const out: string[] = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const childRel = path.join(dirRel, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(childRel));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(childRel);
    }
  }
  return out;
}

describe("UI/UX Anti-AI-Slop & Mobile Landscape Validation Audit", () => {
  it("never imports Sparkles from lucide-react anywhere in src/", () => {
    const files = collectFiles("src");
    const offenders: string[] = [];
    for (const file of files) {
      const content = readRel(file);
      if (/import\s*\{[^}]*\bSparkles\b[^}]*\}\s*from\s*["']lucide-react["']/.test(content)) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keeps key World Juro and Toko Pangsit modals guarded with 100dvh max height and horizontal overflow clipping", () => {
    const modalFiles = [
      { path: "src/components/pangsit/PangsitUpgradeModal.tsx" },
      { path: "src/components/pangsit/PangsitPantryRestockModal.tsx" },
      { path: "src/components/pangsit/PangsitRecipeBookModal.tsx" },
      { path: "src/components/farm/SeedShopModal.tsx" },
      { path: "src/components/journal/CaregiverJournalModal.tsx" },
      { path: "src/components/caregiver/CaregiverHubModal.tsx" },
      {
        path: "src/components/inventory/BackpackModal.tsx",
        overflowPath: "src/components/inventory/BackpackSlotGrid.tsx",
      },
    ];
    for (const entry of modalFiles) {
      const src = readRel(entry.path);
      const overflowSrc = entry.overflowPath ? readRel(entry.overflowPath) : src;
      expect(src, `${entry.path} should guard max height with 100dvh`).toContain("max-h-[calc(100dvh-");
      expect(overflowSrc, `${entry.overflowPath ?? entry.path} should prevent horizontal overflow`).toContain("overflow-x-hidden");
    }
  });

  it("keeps thin 1px borders without thick border-2 regressions on mobile HUD, FarmPlotMenu, and PangsitUpgradeModal", () => {
    const thinBorderFiles = [
      "src/components/pet/viewport/StatBars.tsx",
      "src/components/pet/viewport/MiniMap.tsx",
      "src/components/farm/FarmPlotMenu.tsx",
      "src/components/pangsit/PangsitUpgradeModal.tsx",
      "src/components/pangsit/PangsitPantryRestockModal.tsx",
      "src/components/chat/RobloxChatOverlay.tsx",
      "src/components/pet/viewport/EmotePickerOverlay.tsx",
      "src/components/pet/viewport/StoryQuestTrackerHUD.tsx",
    ];
    for (const file of thinBorderFiles) {
      const src = readRel(file);
      expect(src, `${file} should not revert to thick border-2`).not.toMatch(/\bborder-2\b/);
    }
  });

  it("keeps World Juro and Toko Pangsit mobile sidebars aligned in size and MiniMap free of filler text", () => {
    const valleyHud = readRel("src/components/pet/viewport/ViewportHUD.tsx");
    const pangsitHud = readRel("src/components/pangsit/PangsitShopHudOverlays.tsx");
    expect(valleyHud).toContain("land-short:w-11 land-short:h-11");
    expect(pangsitHud).toContain("land-short:w-11 land-short:h-11");
    expect(valleyHud).toContain("land-short:w-8 land-short:h-15");
    expect(pangsitHud).toContain("land-short:w-8 land-short:h-15");

    const miniMap = readRel("src/components/pet/viewport/MiniMap.tsx");
    expect(miniMap).not.toContain("Klik area peta atau lokasi");

    const cookingStage = readRel("src/components/pangsit/CookingStage.tsx");
    expect(cookingStage).not.toContain("Kurang Pas");
  });

  it("uses 2-column compact landscape grid in PangsitUpgradeModal and 4-column grid in PangsitPantryRestockModal", () => {
    const upgrade = readRel("src/components/pangsit/PangsitUpgradeModal.tsx");
    expect(upgrade).toContain("land-short:grid-cols-2");

    const restock = readRel("src/components/pangsit/PangsitPantryRestockModal.tsx");
    expect(restock).toContain("land-short:grid-cols-4");
  });

  it("keeps CSS modular, layered, free of dead legacy classes, and guarded by a single reduced-motion block", () => {
    const globals = readRel("src/styles/globals.css");
    const modules = [
      "src/styles/tokens.css",
      "src/styles/base.css",
      "src/styles/surfaces.css",
      "src/styles/responsive.css",
      "src/styles/animations-ui.css",
      "src/styles/animations-mining.css",
      "src/styles/motion.css",
    ];

    expect(globals.split("\n").length).toBeLessThan(60);
    for (const mod of modules) {
      const basename = path.basename(mod);
      expect(globals).toContain(`@import "./${basename}"`);
    }

    const combinedCss = [globals, ...modules.map((m) => readRel(m))].join("\n");
    expect(readRel("src/styles/base.css")).toContain("@layer base");
    expect(readRel("src/styles/surfaces.css")).toContain("@layer components");

    // Exactly one consolidated prefers-reduced-motion block across all stylesheets
    const reducedMotionBlocks = combinedCss.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)/g) ?? [];
    expect(reducedMotionBlocks).toHaveLength(1);

    // Dead legacy classes stay removed
    for (const dead of [
      ".cartridge-chamfer",
      ".pixel-btn-press",
      ".console-surface",
      ".juro-chat-scroll",
      ".animate-console-cursor",
      ".animate-pet-heart",
    ]) {
      expect(combinedCss).not.toContain(dead);
    }
  });

  it("enforces craft-driven anti-slop motion without continuous pulse/bounce/ping on new HUD and NPC overlays", () => {
    const guardedFiles = [
      "src/components/pet/viewport/ContextActionButton.tsx",
      "src/components/social/NpcShopDialogueOverlay.tsx",
      "src/components/pet/viewport/ActionTray.tsx",
      "src/components/farm/FarmPlotMenu.tsx",
    ];
    for (const file of guardedFiles) {
      const src = readRel(file);
      expect(src, `${file} should not use generic idle pulse/bounce/ping`).not.toMatch(
        /\banimate-(pulse|bounce|ping|ui-bob)\b/
      );
      expect(src, `${file} should not use thick border-2`).not.toMatch(/\bborder-2\b/);
    }
  });
});
