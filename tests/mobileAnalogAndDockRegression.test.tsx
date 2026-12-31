// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import * as THREE from "three";
import { BehaviorStateMachine } from "../src/engine/behavior/BehaviorStateMachine";
import { SpringOscillator3D } from "../src/engine/physics/SpringOscillator";
import { stepJuroMovementAndPhysics } from "../src/features/character/juroNavigation";
import { stepWanderLocomotion } from "../src/features/character/navigation/hopMovement";
import {
  resetJuroAnalogInput,
  setJuroAnalogInput,
} from "../src/features/character/analogInput";
import {
  BODY_BOTTOM_LOCAL,
  JURO_BASE_SCALE,
  type FetchBallState,
  type JumpState,
} from "../src/features/character/juroTypes";
import { computeJuroMotionProfile } from "../src/domain/cognition/personalityEngine";
import { getWalkableSurfaceY } from "../src/engine/world/mapTerrain";
import { ActionDock } from "../src/components/pet/viewport/ActionDock";
import { ActionTray } from "../src/components/pet/viewport/ActionTray";
import { ViewportHUD } from "../src/components/pet/viewport/ViewportHUD";
import { requestGeminiReply } from "../src/services/geminiClient";
import {
  checkForAppUpdate,
  clearAppUpdateCache,
  compareSemver,
  extractSemverFromRelease,
} from "../src/services/appUpdateService";
import { useUIStore } from "../src/stores/uiStore";
import capacitorConfig from "../capacitor.config";
import type { PetAttributes } from "../src/types/pet";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: {
    playClick: vi.fn(),
    playPop: vi.fn(),
    playDismiss: vi.fn(),
    playTab: vi.fn(),
    playSuccess: vi.fn(),
    playWarning: vi.fn(),
    playHop: vi.fn(),
    playPlop: vi.fn(),
    playSplash: vi.fn(),
    playSnore: vi.fn(),
    playScrub: vi.fn(),
    playSquish: vi.fn(),
    playTired: vi.fn(),
  },
}));

const HEALTHY_ATTRS: PetAttributes = {
  hunger: 85,
  energy: 85,
  happiness: 85,
  cleanliness: 85,
  affection: 85,
};

function mockPointerCoarse(coarse: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("pointer: coarse") ? coarse : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function simulateAnalogDistance(fps: number, durationSec: number): {
  distance: number;
  finalVelX: number;
  finalVelZ: number;
  targetSynced: boolean;
} {
  const startX = -4.0;
  const startZ = 2.0;
  const groundY = getWalkableSurfaceY(startX, startZ);
  const currentPetScale = JURO_BASE_SCALE;
  const currentBottomOffset = BODY_BOTTOM_LOCAL * currentPetScale;

  const spring = new SpringOscillator3D(
    new THREE.Vector3(startX, groundY + currentBottomOffset, startZ),
    { stiffness: 190, damping: 12.5, mass: 1 }
  );
  const fsm = new BehaviorStateMachine("wander");
  const group = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ opacity: 0.5, transparent: true })
  );
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 200);
  camera.position.set(0, 10, 10);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const jumpRef = {
    current: {
      active: false,
      elapsed: 0,
      duration: 0.5,
      startX,
      startY: groundY + currentBottomOffset,
      startZ,
      endX: startX,
      endY: groundY + currentBottomOffset,
      endZ: startZ,
      peakY: 0,
    } satisfies JumpState,
  };
  const fetchBallRef = {
    current: {
      active: false,
      stage: "throwing",
      timer: 0,
      startX: 0,
      startY: 0,
      startZ: 0,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      ballX: 0,
      ballY: 0,
      ballZ: 0,
      rotX: 0,
      rotZ: 0,
      bouncesPlayed: 0,
      scale: 1,
    } satisfies FetchBallState,
  };

  setJuroAnalogInput(0, 1);
  const delta = 1 / fps;
  const steps = Math.round(fps * durationSec);

  for (let i = 0; i < steps; i++) {
    stepJuroMovementAndPhysics({
      t: i * delta,
      delta,
      isPartner: false,
      currentState: "wander",
      storeState: "wander",
      isSleepy: false,
      isSleepingNow: false,
      isEatingNow: false,
      isPlayingToyNow: false,
      motionScale: 1,
      currentPetScale,
      currentBottomOffset,
      liveAttributes: HEALTHY_ATTRS,
      liveBath: undefined,
      fsm,
      spring,
      groupRef: { current: group },
      shadowRef: { current: shadow },
      jumpRef,
      waypointQueueRef: { current: [] },
      lastFsmWanderRef: { current: new THREE.Vector3() },
      blockedTimerRef: { current: 0 },
      bedHeadingTimerRef: { current: 0 },
      wakeCooldownRef: { current: 0 },
      snoreTimerRef: { current: 0 },
      scrubSoundTimerRef: { current: 0 },
      tummyRumbleTimer: { current: { nextRumble: 12, timer: 0 } },
      sleepyYawnTimer: { current: { nextYawn: 12, timer: 0 } },
      dizzyRef: { current: { buildup: 0, timer: 0, lastSoundAt: -10, dragAge: 0 } },
      fetchBallRef,
      currentToyBeingPlayed: null,
      myBedSlot: { x: -15, z: 4 },
      isSittingOnBench: false,
      isBouncingOnTrampoline: false,
      isFishingOnPier: false,
      isBlowingBubbles: false,
      isDraggingFood: false,
      camera,
      size: { width: 800, height: 400 },
    });
  }

  const distance = Math.hypot(spring.position.x - startX, spring.position.z - startZ);
  const targetSynced =
    Math.hypot(fsm.wanderTarget.x - spring.position.x, fsm.wanderTarget.z - spring.position.z) <
    0.05;

  resetJuroAnalogInput();
  return {
    distance,
    finalVelX: spring.velocity.x,
    finalVelZ: spring.velocity.z,
    targetSynced,
  };
}

function simulateHopDistance(fps: number, durationSec: number): number {
  const startX = -4.0;
  const startZ = 2.0;
  const goalX = -4.0;
  const goalZ = -8.0;
  const groundY = getWalkableSurfaceY(startX, startZ);
  const currentPetScale = JURO_BASE_SCALE;
  const currentBottomOffset = BODY_BOTTOM_LOCAL * currentPetScale;

  const spring = new SpringOscillator3D(
    new THREE.Vector3(startX, groundY + currentBottomOffset, startZ),
    { stiffness: 240, damping: 14.5, mass: 1 }
  );
  const fsm = new BehaviorStateMachine("wander");
  fsm.wanderTarget.set(goalX, 0, goalZ);
  const group = new THREE.Group();
  const motionProfile = computeJuroMotionProfile(HEALTHY_ATTRS, {
    butterflyActive: false,
    isSleeping: false,
    isDizzy: false,
    isHeadingToLandmark: false,
    isCuriousState: false,
  });

  const jumpRef = {
    current: {
      active: false,
      elapsed: 0,
      duration: 0.5,
      startX,
      startY: groundY + currentBottomOffset,
      startZ,
      endX: startX,
      endY: groundY + currentBottomOffset,
      endZ: startZ,
      peakY: 0,
    } satisfies JumpState,
  };
  const waypointQueueRef = { current: [{ x: goalX, z: goalZ }] };
  const lastFsmWanderRef = { current: new THREE.Vector3(goalX, 0, goalZ) };

  const delta = 1 / fps;
  const steps = Math.round(fps * durationSec);

  for (let i = 0; i < steps; i++) {
    const currGroundY = getWalkableSurfaceY(spring.position.x, spring.position.z);
    stepWanderLocomotion({
      t: i * delta,
      delta,
      isPartner: false,
      currGroundY,
      restY: currGroundY + currentBottomOffset,
      storeState: "wander",
      isSleepy: false,
      motionProfile,
      motionScale: 1,
      currentPetScale,
      currentBottomOffset,
      fsm,
      spring,
      groupRef: { current: group },
      jumpRef,
      waypointQueueRef,
      lastFsmWanderRef,
      myBedSlot: { x: -15, z: 4 },
      isSittingOnBench: false,
      isBouncingOnTrampoline: false,
    });
    spring.config.stiffness = Math.max(240, motionProfile.springStiffness * 1.75);
    spring.config.damping = Math.max(14.5, motionProfile.springDamping + 3.5);
    spring.update(delta);
  }

  return Math.hypot(spring.position.x - startX, spring.position.z - startZ);
}

describe("Mobile Analog Speed & Bilah Bawah Non-Overlap Regressions", () => {
  beforeEach(() => {
    resetJuroAnalogInput();
    useUIStore.getState().setActionMenuStyle("dock");
    mockPointerCoarse(true);
  });

  afterEach(() => {
    cleanup();
    resetJuroAnalogInput();
    useUIStore.getState().setActionMenuStyle("floating");
    mockPointerCoarse(false);
  });

  it("keeps mobile analog movement brisk and framerate-independent across 30Hz, 60Hz, and 120Hz", () => {
    const res30 = simulateAnalogDistance(30, 0.5);
    const res60 = simulateAnalogDistance(60, 0.5);
    const res120 = simulateAnalogDistance(120, 0.5);

    // Must move at responsive ~6+ units/sec (at least 3.0 units in 0.5s), never crawling at ~1-2 units/sec
    expect(res60.distance).toBeGreaterThan(3.0);
    expect(res120.distance).toBeGreaterThan(3.0);
    expect(res30.distance).toBeGreaterThan(3.0);

    // Framerate independence: 120Hz and 30Hz within 5% of 60Hz
    expect(Math.abs(res120.distance - res60.distance) / res60.distance).toBeLessThan(0.05);
    expect(Math.abs(res30.distance - res60.distance) / res60.distance).toBeLessThan(0.05);

    // Clean stop & wanderTarget sync
    expect(res60.finalVelX).toBe(0);
    expect(res60.finalVelZ).toBe(0);
    expect(res60.targetSynced).toBe(true);
  });

  it("keeps tap-to-walk hop locomotion consistent between 60Hz and 120Hz screens", () => {
    const dist60 = simulateHopDistance(60, 1.0);
    const dist120 = simulateHopDistance(120, 1.0);

    expect(dist60).toBeGreaterThan(4.0);
    expect(dist120).toBeGreaterThan(4.0);
    // Previously 120Hz was ~50% slower than 60Hz; now should match closely
    expect(Math.abs(dist120 - dist60) / dist60).toBeLessThan(0.15);
  });

  it("positions ActionDock and ActionTray cleanly clear of the mobile analog joystick without overlap", () => {
    const { rerender } = render(
      <MemoryRouter>
        <ActionDock
          activeTray="none"
          onSelectTray={vi.fn()}
          onToggleSleep={vi.fn()}
          onToggleBackpack={vi.fn()}
          isBackpackOpen={false}
          onToggleChat={vi.fn()}
          isChatOpen={false}
          currentState="idle"
          hunger={80}
          energy={80}
          happiness={80}
          cleanliness={80}
          totalFoodStock={3}
        />
        <ActionTray
          activeTray="bath"
          onClose={vi.fn()}
          foodInventory={{}}
          ownedToys={[]}
          soapBadgePercent={0}
          isDockMode={true}
          onStartItemDrag={vi.fn()}
        />
      </MemoryRouter>
    );

    const dockNav = screen.getByRole("navigation", { name: "Aksi Perawatan Juro" });
    expect(dockNav.className).toContain("z-30");
    expect(dockNav.className).toContain("landscape:left-auto");
    expect(dockNav.className).toContain("landscape:translate-x-0");
    expect(dockNav.className).toContain("landscape:right-");

    // Verify ActionTray shares z-30 and bottom-right landscape alignment on touch devices
    const soapButton = screen.getByRole("button", { name: "Sabun Busa" });
    const trayRoot = soapButton.closest("div.absolute");
    expect(trayRoot?.className).toContain("z-30");
    expect(trayRoot?.className).toContain("landscape:left-auto");
    expect(trayRoot?.className).toContain("landscape:right-");

    // Verify desktop (non-touch) keeps ActionDock centered
    cleanup();
    mockPointerCoarse(false);
    render(
      <MemoryRouter>
        <ActionDock
          activeTray="none"
          onSelectTray={vi.fn()}
          onToggleSleep={vi.fn()}
          onToggleBackpack={vi.fn()}
          isBackpackOpen={false}
          onToggleChat={vi.fn()}
          isChatOpen={false}
          currentState="idle"
          hunger={80}
          energy={80}
          happiness={80}
          cleanliness={80}
          totalFoodStock={3}
        />
      </MemoryRouter>
    );
    const desktopDock = screen.getByRole("navigation", { name: "Aksi Perawatan Juro" });
    expect(desktopDock.className).toContain("left-1/2");
    expect(desktopDock.className).not.toContain("landscape:left-auto");
    void rerender;
  });

  it("lifts analog above ActionDock in portrait dock mode, hides it during portrait tray, and triggers onAnalogEngage once per drag", () => {
    const onAnalogEngage = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <ViewportHUD
          name="Juro"
          level={3}
          hunger={80}
          energy={80}
          happiness={80}
          cleanliness={80}
          affection={80}
          currentState="idle"
          showStatDetails={false}
          onToggleStatDetails={vi.fn()}
          onOpenTray={vi.fn()}
          isScenePaused={false}
          isFishingOpen={false}
          isActionTrayOpen={false}
          onAnalogEngage={onAnalogEngage}
          juroWorldPosRef={{ current: new THREE.Vector3() }}
          juroYawRef={{ current: 0 }}
          openJournal={vi.fn()}
          pendingQuestsCount={0}
          partnerPet={null}
        />
      </MemoryRouter>
    );

    const analog = screen.getByRole("application", { name: "Analog Jalan Juro" });
    expect(analog.getAttribute("data-juro-analog")).toBe("true");
    expect(analog.className).toContain("z-20");
    expect(analog.className).toContain("bottom-[max(5.5rem");
    expect(analog.className).toContain("landscape:bottom-[max(1.85rem");
    expect(analog.className).toContain("left-[max(2.25rem");

    // Mock bounding rect & simulate continuous drag across multiple pointermove events
    vi.spyOn(analog, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 100,
      height: 100,
      right: 100,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.pointerDown(analog, { pointerId: 1, clientX: 80, clientY: 50 });
    fireEvent.pointerMove(analog, { pointerId: 1, clientX: 85, clientY: 45 });
    fireEvent.pointerMove(analog, { pointerId: 1, clientX: 90, clientY: 40 });
    expect(onAnalogEngage).toHaveBeenCalledTimes(1);

    // Release and drag again -> engages once more
    fireEvent.pointerUp(analog, { pointerId: 1, clientX: 90, clientY: 40 });
    fireEvent.pointerDown(analog, { pointerId: 2, clientX: 20, clientY: 50 });
    expect(onAnalogEngage).toHaveBeenCalledTimes(2);

    // When ActionTray opens in dock mode, analog gets portrait:hidden so portrait tray is unobstructed
    rerender(
      <MemoryRouter>
        <ViewportHUD
          name="Juro"
          level={3}
          hunger={80}
          energy={80}
          happiness={80}
          cleanliness={80}
          affection={80}
          currentState="idle"
          showStatDetails={false}
          onToggleStatDetails={vi.fn()}
          onOpenTray={vi.fn()}
          isScenePaused={false}
          isFishingOpen={false}
          isActionTrayOpen={true}
          onAnalogEngage={onAnalogEngage}
          juroWorldPosRef={{ current: new THREE.Vector3() }}
          juroYawRef={{ current: 0 }}
          openJournal={vi.fn()}
          pendingQuestsCount={0}
          partnerPet={null}
        />
      </MemoryRouter>
    );
    expect(screen.getByRole("application", { name: "Analog Jalan Juro" }).className).toContain(
      "portrait:hidden"
    );
  });

  it("defaults Capacitor Android config to offline local dist bundle and fast-paths Gemini replies when offline", async () => {
    expect(capacitorConfig.webDir).toBe("dist");
    expect(capacitorConfig.server?.url).toBeUndefined();

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const prevOnline = Object.getOwnPropertyDescriptor(window.navigator, "onLine");
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      get: () => false,
    });
    try {
      const res = await requestGeminiReply("test", [
        { role: "user", parts: [{ text: "Halo Juro" }] },
      ]);
      expect(res).toEqual({ ok: false, errorText: "offline" });
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
      if (prevOnline) {
        Object.defineProperty(window.navigator, "onLine", prevOnline);
      } else {
        Object.defineProperty(window.navigator, "onLine", {
          configurable: true,
          get: () => true,
        });
      }
    }
  });

  it("compares semver cleanly and detects GitHub APK updates while failing safely offline", async () => {
    clearAppUpdateCache();
    expect(compareSemver("1.1.0", "1.0.0")).toBe(1);
    expect(compareSemver("1.0.0", "1.0.0")).toBe(0);
    expect(compareSemver("1.0.0", "1.0.1")).toBe(-1);
    expect(
      extractSemverFromRelease({
        tag_name: "latest",
        name: "JURO Si Pangsit v1.2.0 Android APK",
      })
    ).toBe("1.2.0");

    // Offline returns immediately without calling fetch
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const prevOnline = Object.getOwnPropertyDescriptor(window.navigator, "onLine");
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      get: () => false,
    });
    try {
      const offlineRes = await checkForAppUpdate({ currentVersion: "1.0.0" });
      expect(offlineRes).toEqual({ status: "offline", currentVersion: "1.0.0" });
      expect(fetchSpy).not.toHaveBeenCalled();

      // Online with newer GitHub release returns update-available with APK URL
      Object.defineProperty(window.navigator, "onLine", {
        configurable: true,
        get: () => true,
      });
      fetchSpy.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            tag_name: "latest",
            name: "JURO Si Pangsit v1.1.0 Android APK",
            html_url: "https://github.com/Komouy/Juro-V-Pet/releases/tag/latest",
            assets: [
              {
                name: "Juro-Virtual-Pet.apk",
                browser_download_url:
                  "https://github.com/Komouy/Juro-V-Pet/releases/download/latest/Juro-Virtual-Pet.apk",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      const available = await checkForAppUpdate({ currentVersion: "1.0.0", force: true });
      expect(available.status).toBe("update-available");
      if (available.status === "update-available") {
        expect(available.latestVersion).toBe("1.1.0");
        expect(available.downloadUrl).toContain("Juro-Virtual-Pet.apk");
      }

      // Same version reports up-to-date
      fetchSpy.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            tag_name: "latest",
            name: "JURO Si Pangsit v1.1.0 Android APK",
            assets: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
      const upToDate = await checkForAppUpdate({ currentVersion: "1.1.0", force: true });
      expect(upToDate.status).toBe("up-to-date");
    } finally {
      clearAppUpdateCache();
      fetchSpy.mockRestore();
      if (prevOnline) {
        Object.defineProperty(window.navigator, "onLine", prevOnline);
      } else {
        Object.defineProperty(window.navigator, "onLine", {
          configurable: true,
          get: () => true,
        });
      }
    }
  });
});
