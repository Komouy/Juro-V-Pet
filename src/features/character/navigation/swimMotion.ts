export interface SwimKinematics {
  crawlScale: { x: number; y: number; z: number };
  waterFloat: number;
  targetPitch: number;
  targetRoll: number;
}

export const SWIM_SPRING_DAMPING = 16.5;
export const SWIM_SPRING_STIFFNESS = 220;
export const SWIM_BASE_MOVE_SPEED = 4.6;

/**
 * Pure swimming kinematics shared between analog joystick swimming and
 * click-to-walk / wander swimming so both movement paths stay 100% consistent.
 */
export function computeSwimKinematics(
  t: number,
  motionScale: number,
  isMoving: boolean
): SwimKinematics {
  const swimWave = Math.sin(t * 6.4);
  const floatAmp = isMoving ? 0.035 : 0.025;
  const waterFloat = Math.sin(t * 3.8) * floatAmp * motionScale;

  const crawlScale = {
    x: 1.03 - swimWave * 0.018 * motionScale,
    y: 0.95 + swimWave * 0.025 * motionScale,
    z: 1.04 + swimWave * 0.018 * motionScale,
  };

  const targetPitch = isMoving
    ? (0.24 + Math.cos(t * 6.4) * 0.05) * motionScale
    : Math.cos(t * 3.2) * 0.03 * motionScale;
  const targetRoll = isMoving
    ? Math.sin(t * 7.6) * 0.14 * motionScale
    : Math.sin(t * 2.6) * 0.04 * motionScale;

  return {
    crawlScale,
    waterFloat,
    targetPitch,
    targetRoll,
  };
}
