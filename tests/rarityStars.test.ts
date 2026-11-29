import { describe, it, expect } from "vitest";
import { getRarityStarConfig } from "../src/components/ui/rarityConfig";

describe("RarityStars Configuration & Logic", () => {
  it("mengembalikan 1 bintang hijau untuk tier Umum / Common", () => {
    const configUmum = getRarityStarConfig("Umum");
    expect(configUmum.count).toBe(1);
    expect(configUmum.starColorClass).toContain("emerald");
    expect(configUmum.label).toBe("Umum");

    const configCommon = getRarityStarConfig("common");
    expect(configCommon.count).toBe(1);
    expect(configCommon.starColorClass).toContain("emerald");
  });

  it("mengembalikan 2 bintang biru untuk tier Langka / Rare", () => {
    const configLangka = getRarityStarConfig("Langka");
    expect(configLangka.count).toBe(2);
    expect(configLangka.starColorClass).toContain("sky");
    expect(configLangka.label).toBe("Langka");

    const configRare = getRarityStarConfig("rare");
    expect(configRare.count).toBe(2);
    expect(configRare.starColorClass).toContain("sky");
  });

  it("mengembalikan 3 bintang ungu untuk tier Sangat Langka dan Epik", () => {
    const configSangatLangka = getRarityStarConfig("Sangat Langka");
    expect(configSangatLangka.count).toBe(3);
    expect(configSangatLangka.starColorClass).toContain("purple");
    expect(configSangatLangka.label).toBe("Sangat Langka");

    const configEpik = getRarityStarConfig("Epik");
    expect(configEpik.count).toBe(3);
    expect(configEpik.starColorClass).toContain("purple");
    expect(configEpik.label).toBe("Epik");

    const configEpic = getRarityStarConfig("epic");
    expect(configEpic.count).toBe(3);
    expect(configEpic.starColorClass).toContain("purple");
  });

  it("mengembalikan 5 bintang kuning untuk tier Legendaris / Legendary", () => {
    const configLegendaris = getRarityStarConfig("Legendaris");
    expect(configLegendaris.count).toBe(5);
    expect(configLegendaris.starColorClass).toContain("amber");
    expect(configLegendaris.label).toBe("Legendaris");

    const configLegendary = getRarityStarConfig("legendary");
    expect(configLegendary.count).toBe(5);
    expect(configLegendary.starColorClass).toContain("amber");
  });

  it("menyesuaikan ukuran bintang berdasarkan prop size", () => {
    const smConfig = getRarityStarConfig("Umum", "sm");
    expect(smConfig.starSize).toBe(10);

    const mdConfig = getRarityStarConfig("Umum", "md");
    expect(mdConfig.starSize).toBe(12);

    const lgConfig = getRarityStarConfig("Umum", "lg");
    expect(lgConfig.starSize).toBe(15);
  });
});
