import { describe, it, expect } from "vitest";
import { createCloudSpriteTextures } from "../src/components/pet/environment/cloudSpriteTextures";

describe("Cloud sprite textures", () => {
  it("returns empty array safely when DOM canvas is unavailable", () => {
    const result = createCloudSpriteTextures();
    expect(Array.isArray(result)).toBe(true);
    // In happy-dom/jsdom canvas 2d context may be null; in browser it returns 3 textures
    if (result.length > 0) {
      expect(result.length).toBe(3);
      for (const tex of result) {
        tex.dispose();
      }
    }
  });
});
