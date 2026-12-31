import React, { Suspense, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  getRegisteredModelSpec,
  type JuroModelAssetId,
} from "../../engine/world/modelRegistry";
import { NOOP_RAYCAST } from "../pet/environment/worldBuilderTypes";

export interface SoftClayGltfModelProps {
  assetId: JuroModelAssetId;
  /** Procedural 3D fallback rendered whenever the `.glb` asset is not enabled or fails to load. */
  fallback: React.ReactNode;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  disableRaycast?: boolean;
  normalizeGroundY?: boolean;
}

class GltfAssetErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(err: Error): void {
    console.warn("SoftClayGltfModel fallback ke geometri prosedural:", err.message);
  }

  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

const LoadedGltfMesh: React.FC<{
  url: string;
  scale: number;
  yOffset: number;
  castShadow: boolean;
  receiveShadow: boolean;
  disableRaycast: boolean;
  normalizeGroundY: boolean;
}> = ({
  url,
  scale,
  yOffset,
  castShadow,
  receiveShadow,
  disableRaycast,
  normalizeGroundY,
}) => {
  const gltf = useGLTF(url);

  const { clonedScene, groundShiftY } = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = receiveShadow;
        if (disableRaycast) {
          obj.raycast = NOOP_RAYCAST;
        }
      }
    });

    let shiftY = 0;
    if (normalizeGroundY) {
      const box = new THREE.Box3().setFromObject(cloned);
      if (Number.isFinite(box.min.y)) {
        shiftY = -box.min.y;
      }
    }
    return { clonedScene: cloned, groundShiftY: shiftY };
  }, [gltf.scene, castShadow, receiveShadow, disableRaycast, normalizeGroundY]);

  return (
    <primitive
      object={clonedScene}
      position={[0, groundShiftY + yOffset, 0]}
      scale={scale}
      dispose={null}
    />
  );
};

/**
 * Hybrid Soft-Clay 3D asset loader:
 * - Renders the optimized Blender `.glb` when enabled in `JURO_MODEL_REGISTRY`.
 * - Falls back automatically to the procedural soft-clay mesh without crashing or 404 churn.
 */
export const SoftClayGltfModel: React.FC<SoftClayGltfModelProps> = ({
  assetId,
  fallback,
  position,
  rotation,
  scale = 1,
  castShadow = false,
  receiveShadow = false,
  disableRaycast = true,
  normalizeGroundY = true,
}) => {
  const spec = getRegisteredModelSpec(assetId);
  const isTestEnv = import.meta.env.MODE === "test";

  if (!spec.enabled || isTestEnv) {
    return (
      <group position={position} rotation={rotation} scale={scale}>
        {fallback}
      </group>
    );
  }

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <GltfAssetErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <LoadedGltfMesh
            url={spec.url}
            scale={spec.scale}
            yOffset={spec.yOffset}
            castShadow={castShadow}
            receiveShadow={receiveShadow}
            disableRaycast={disableRaycast}
            normalizeGroundY={normalizeGroundY}
          />
        </Suspense>
      </GltfAssetErrorBoundary>
    </group>
  );
};
