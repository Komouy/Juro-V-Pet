import { describe, it, expect } from "vitest";
import {
  shouldCloudOverrideLocal,
  validateDisplayNameLocally,
  type CloudSavePayload,
} from "../src/services/supabase/cloudSaveService";

function makeCloudPayload(overrides?: Partial<CloudSavePayload>): CloudSavePayload {
  return {
    schema_version: 3,
    pet: { name: "Juro", level: 1, xp: 35 },
    game: { coins: 50, warungLevel: 1, deepestFloor: 1 },
    preferences: { theme: "light", soundEnabled: true },
    farm: {},
    journal: {},
    milestones: {},
    personality: {},
    cooking: {},
    visitor_trades: [],
    valley_orders: {},
    social_ritual: {},
    client_updated_at: new Date(1_700_000_000_000).toISOString(),
    ...overrides,
  };
}

describe("Supabase Cloud Save & Unique Display Name", () => {
  it("validates unique player display names cleanly", () => {
    expect(validateDisplayNameLocally("ab").ok).toBe(false);
    expect(validateDisplayNameLocally("NamaYangSangatPanjangSekali123").ok).toBe(false);
    expect(validateDisplayNameLocally("Juro!@#").ok).toBe(false);
    expect(validateDisplayNameLocally("Pengasuh").ok).toBe(false);
    expect(validateDisplayNameLocally(" pengasuh ").ok).toBe(false);

    const valid = validateDisplayNameLocally("  Dhavi_01  ");
    expect(valid.ok).toBe(true);
    expect(valid.normalized).toBe("Dhavi_01");
  });

  it("prevents default/empty cloud save from overwriting local progress", () => {
    const localPet = { level: 5, xp: 120 };
    const localGame = { coins: 400, warungLevel: 2, deepestFloor: 3 };
    const emptyCloud = makeCloudPayload({
      client_updated_at: new Date(Date.now() + 60_000).toISOString(),
    });

    expect(shouldCloudOverrideLocal(localPet, localGame, 1_700_000_000_000, emptyCloud)).toBe(
      false
    );
  });

  it("recovers richer cloud save when local storage looks like default reset", () => {
    const localPet = { level: 1, xp: 35 };
    const localGame = { coins: 50, warungLevel: 1, deepestFloor: 1 };
    const richCloud = makeCloudPayload({
      pet: { name: "Juro", level: 6, xp: 90 },
      game: { coins: 850, warungLevel: 3, deepestFloor: 4 },
      client_updated_at: new Date(1_699_000_000_000).toISOString(),
    });

    expect(shouldCloudOverrideLocal(localPet, localGame, Date.now(), richCloud)).toBe(true);
  });

  it("uses timestamp tie-breaker when progress scores match closely", () => {
    const pet = { level: 3, xp: 40 };
    const game = { coins: 200, warungLevel: 1, deepestFloor: 1 };
    const newerCloud = makeCloudPayload({
      pet,
      game,
      client_updated_at: new Date(1_700_010_000_000).toISOString(),
    });
    expect(shouldCloudOverrideLocal(pet, game, 1_700_000_000_000, newerCloud)).toBe(true);
    expect(shouldCloudOverrideLocal(pet, game, 1_700_020_000_000, newerCloud)).toBe(false);
  });

  it("uses monotonic saveRevision so spending coins locally never rolls back to an older cloud save", () => {
    const localPetAfterBuy = { level: 5, xp: 120 };
    const localGameAfterBuy = { coins: 220, warungLevel: 2, deepestFloor: 2 };
    const olderCloudBeforeBuy = makeCloudPayload({
      pet: { name: "Juro", level: 5, xp: 120 },
      game: { coins: 520, warungLevel: 2, deepestFloor: 2 },
      preferences: { theme: "light", soundEnabled: true, saveRevision: 10 },
      client_updated_at: new Date(1_700_050_000_000).toISOString(),
    });

    // Local has newer revision (11 > 10), even though coins dropped from 520 to 220 after shopping
    expect(
      shouldCloudOverrideLocal(localPetAfterBuy, localGameAfterBuy, 1_700_000_000_000, olderCloudBeforeBuy, 11)
    ).toBe(false);

    // Conversely, if another device has a strictly newer revision (12 > 11), cloud wins cleanly
    const newerCloudFromOtherDevice = makeCloudPayload({
      pet: { name: "Juro", level: 5, xp: 120 },
      game: { coins: 180, warungLevel: 2, deepestFloor: 2 },
      preferences: { theme: "light", soundEnabled: true, saveRevision: 12 },
      client_updated_at: new Date(1_700_000_000_000).toISOString(),
    });
    expect(
      shouldCloudOverrideLocal(localPetAfterBuy, localGameAfterBuy, 1_700_050_000_000, newerCloudFromOtherDevice, 11)
    ).toBe(true);
  });

  it("respects offline Reset Data (default local save with localRev > cloudRev) while still recovering fresh devices (localRev === 0)", () => {
    const defaultResetPet = { level: 1, xp: 0 };
    const defaultResetGame = { coins: 50, warungLevel: 1, deepestFloor: 1 };
    const olderRichCloud = makeCloudPayload({
      pet: { name: "Juro", level: 7, xp: 180 },
      game: { coins: 920, warungLevel: 3, deepestFloor: 4 },
      preferences: { theme: "light", soundEnabled: true, saveRevision: 14 },
      client_updated_at: new Date(1_700_000_000_000).toISOString(),
    });

    // Offline reset bumped local saveRevision to 15 (> cloud 14): must NOT resurrect old cloud save
    expect(
      shouldCloudOverrideLocal(defaultResetPet, defaultResetGame, 1_700_010_000_000, olderRichCloud, 15)
    ).toBe(false);

    // Brand new browser/device has localRevision === 0: MUST recover rich cloud save
    expect(
      shouldCloudOverrideLocal(defaultResetPet, defaultResetGame, 1_700_010_000_000, olderRichCloud, 0)
    ).toBe(true);
  });

  it("treats upgraded pangsitLevel as real non-default progress during cloud conflict resolution", () => {
    const localPet = { level: 1, xp: 35 };
    const localGame = { coins: 50, warungLevel: 1, pangsitLevel: 3, deepestFloor: 1 };
    const emptyCloud = makeCloudPayload({
      client_updated_at: new Date(Date.now() + 60_000).toISOString(),
    });

    expect(shouldCloudOverrideLocal(localPet, localGame, 1_700_000_000_000, emptyCloud)).toBe(
      false
    );
  });
});
