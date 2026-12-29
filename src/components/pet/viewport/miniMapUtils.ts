import { HALF_WORLD, WORLD_SIZE, clampToCircularWorld } from "../../../engine/world/mapTerrain";

/**
 * Converts a client pointer position inside the MiniMap canvas into clamped world coordinates.
 */
export function clientPointToWorld(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number }
): { x: number; z: number } {
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: 0, z: 0 };
  }
  const u = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const v = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
  const rawX = u * WORLD_SIZE - HALF_WORLD;
  const rawZ = v * WORLD_SIZE - HALF_WORLD;
  return clampToCircularWorld(rawX, rawZ);
}
