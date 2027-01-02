// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  PAIR_EMOTE_AFFECTION_BONUS,
  PAIR_EMOTE_BONUS_COOLDOWN_MS,
  canGrantPairEmoteAffectionBonus,
  evaluateEmoteTrigger,
  isEmoteActiveAt,
} from "../src/domain/pet/emoteEngine";
import { ALL_EMOTES, GENERAL_EMOTES, PAIRING_EMOTES } from "../src/data/emoteCatalog";
import {
  EmotePickerOverlay,
  PairEmoteInviteToast,
} from "../src/components/pet/viewport/EmotePickerOverlay";
import { useCaregiverStore } from "../src/stores/caregiverStore";
import { usePetStore } from "../src/stores/petStore";

describe("Sistem Ekspresi Emote Umum & Pairing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
    useCaregiverStore.setState({
      activeRoomCode: null,
      partnerPet: null,
      localEmote: null,
      incomingPairInvite: null,
      myProfile: { id: "u1", name: "Andi", roleTitle: "Pengasuh", joinedAt: 1000 },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps compact roster of 4 general + 2 pairing expression emotes (6 total)", () => {
    expect(GENERAL_EMOTES).toHaveLength(4);
    expect(PAIRING_EMOTES).toHaveLength(2);
    expect(ALL_EMOTES).toHaveLength(6);
  });

  it("allows general expression emotes in Solo mode and enforces anti-spam cooldown", () => {
    const now = Date.now();
    const first = evaluateEmoteTrigger({
      emoteId: "cheer",
      isPaired: false,
      isPartnerOnline: false,
      lastTriggeredAt: 0,
      nowMs: now,
    });
    expect(first.ok).toBe(true);

    const tooFast = evaluateEmoteTrigger({
      emoteId: "shy",
      isPaired: false,
      isPartnerOnline: false,
      lastTriggeredAt: now,
      nowMs: now + 500,
    });
    expect(tooFast.ok).toBe(false);
    expect(tooFast.reason).toBe("cooldown");
  });

  it("blocks pairing expression emotes when Solo or when partner is offline", () => {
    const now = Date.now();
    const soloRes = evaluateEmoteTrigger({
      emoteId: "pair-highfive",
      isPaired: false,
      isPartnerOnline: false,
      lastTriggeredAt: 0,
      nowMs: now,
    });
    expect(soloRes.ok).toBe(false);
    expect(soloRes.reason).toBe("requires_pairing");

    const offlineRes = evaluateEmoteTrigger({
      emoteId: "pair-hug",
      isPaired: true,
      isPartnerOnline: false,
      lastTriggeredAt: 0,
      nowMs: now,
    });
    expect(offlineRes.ok).toBe(false);
    expect(offlineRes.reason).toBe("partner_offline");

    const pairedOnlineRes = evaluateEmoteTrigger({
      emoteId: "pair-hug",
      isPaired: true,
      isPartnerOnline: true,
      lastTriggeredAt: 0,
      nowMs: now,
    });
    expect(pairedOnlineRes.ok).toBe(true);
  });

  it("accepts incoming pair invite and grants affection bonus with cooldown", () => {
    const now = Date.now();
    expect(canGrantPairEmoteAffectionBonus(0, now)).toBe(true);
    expect(canGrantPairEmoteAffectionBonus(now, now + PAIR_EMOTE_BONUS_COOLDOWN_MS - 500)).toBe(false);
    expect(canGrantPairEmoteAffectionBonus(now, now + PAIR_EMOTE_BONUS_COOLDOWN_MS)).toBe(true);

    usePetStore.setState({ affection: 50 });
    useCaregiverStore.setState({
      activeRoomCode: "JURO-PAIR",
      partnerPet: {
        name: "Juro Rekan",
        ownerName: "Budi",
        isOnline: true,
        currentState: "idle",
        activeSkin: "classic-orange",
        activeHat: "hat-none",
        level: 4,
        position: { x: 0, y: 0, z: 0 },
        lastUpdated: now,
      },
      incomingPairInvite: {
        id: "inv-1",
        emoteId: "pair-highfive",
        fromCaregiverId: "u2",
        fromName: "Budi",
        createdAt: now,
        status: "pending",
      },
    });

    const ok = useCaregiverStore.getState().acceptPairEmoteInvite();
    expect(ok).toBe(true);
    expect(useCaregiverStore.getState().incomingPairInvite).toBeNull();
    const localEmote = useCaregiverStore.getState().localEmote;
    expect(localEmote?.id).toBe("pair-highfive");
    expect(isEmoteActiveAt(localEmote, now + 100)).toBe(true);
    expect(usePetStore.getState().affection).toBe(50 + PAIR_EMOTE_AFFECTION_BONUS);
  });

  it("renders mixed general and pairing emotes together in one compact grid without tabs", () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(
      <EmotePickerOverlay
        open={true}
        anchorPos={{ x: 300, y: 260 }}
        isPaired={false}
        isPartnerOnline={false}
        activeEmoteId={null}
        onSelectEmote={onSelect}
        onClose={onClose}
      />
    );

    // General and pairing emotes appear together in one grid
    const cheerBtn = screen.getByRole("button", { name: "Senang" });
    const highFiveBtn = screen.getByRole("button", { name: "Tos" }) as HTMLButtonElement;
    expect(highFiveBtn.disabled).toBe(true);

    fireEvent.click(cheerBtn);
    expect(onSelect).toHaveBeenCalledWith("cheer");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders PairEmoteInviteToast and invokes accept/dismiss callbacks", () => {
    const now = Date.now();
    const onAccept = vi.fn();
    const onDismiss = vi.fn();
    render(
      <PairEmoteInviteToast
        invite={{
          id: "inv-2",
          emoteId: "pair-hug",
          fromCaregiverId: "u2",
          fromName: "Budi",
          createdAt: now,
          status: "pending",
        }}
        onAccept={onAccept}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByText("Budi mengajak Peluk")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Balas" }));
    expect(onAccept).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Abaikan ajakan ekspresi" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
