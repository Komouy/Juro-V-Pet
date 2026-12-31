import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { prepareColoredPartGeometry } from "../../../engine/world/softDioramaKit";
import {
  disableRaycast,
  type AnimatedKoi,
  type RainSystem,
  type WaterfallSystem,
  type WorldBuildContext,
} from "./worldBuilderTypes";

export interface MergeStaticWorldInput {
  ctx: WorldBuildContext;
  terrainMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  waterfall: WaterfallSystem;
  kois: AnimatedKoi[];
  rain: RainSystem;
  landmarkHitboxes: THREE.Mesh[];
}

export interface MergeStaticWorldStats {
  mergedSourceMeshes: number;
  mergedDrawCalls: number;
}

/**
 * Post-pass optimizer for the 3D Valley:
 * Bakes all purely static, untextured, non-interactive decorative sub-meshes into
 * at most 2 world-space vertex-colored Soft-Clay merged geometries (matte + metal),
 * dramatically cutting GPU draw calls and unique materials while preserving every
 * landmark hitbox, named upgrade group, animated mesh, and instanced pool.
 */
export function mergeStaticDecorMeshes({
  ctx,
  terrainMesh,
  waterMesh,
  waterfall,
  kois,
  rain,
  landmarkHitboxes,
}: MergeStaticWorldInput): MergeStaticWorldStats {
  const { rootGroup, shadowsEnabled, trackGeo, trackMat, lanternBulbs, lanternGlows } = ctx;

  const protectedObjects = new Set<THREE.Object3D>([
    terrainMesh,
    waterMesh,
    waterfall.group,
    rain.mesh,
    ...rain.ripples,
    ...lanternBulbs,
    ...lanternGlows,
    ...landmarkHitboxes,
  ]);
  for (const k of kois) {
    protectedObjects.add(k.group);
  }

  rootGroup.updateMatrixWorld(true);

  const matteGeos: THREE.BufferGeometry[] = [];
  const metalGeos: THREE.BufferGeometry[] = [];
  const matteSourceMeshes: THREE.Mesh[] = [];
  const metalSourceMeshes: THREE.Mesh[] = [];

  const visit = (obj: THREE.Object3D) => {
    if (protectedObjects.has(obj)) return;

    if (obj instanceof THREE.Mesh && !(obj instanceof THREE.InstancedMesh)) {
      const mat = Array.isArray(obj.material) ? null : obj.material;
      const hasVisibleEmissive =
        mat instanceof THREE.MeshStandardMaterial &&
        mat.emissive.getHex() !== 0 &&
        (mat.emissiveIntensity ?? 0) > 0.05;
      const isStaticUntexturedStd =
        mat instanceof THREE.MeshStandardMaterial &&
        !mat.map &&
        !mat.alphaMap &&
        !mat.normalMap &&
        !mat.roughnessMap &&
        !mat.transparent &&
        !mat.vertexColors &&
        mat.side === THREE.FrontSide &&
        mat.opacity >= 0.99 &&
        !hasVisibleEmissive;

      const isInteractive = Boolean(obj.userData?.landmarkId);
      const hasQueryName = Boolean(obj.name);
      const hasPosAttr = Boolean(obj.geometry?.getAttribute?.("position"));
      const hasPositiveWinding = obj.matrixWorld.determinant() > 0;

      if (
        obj.visible &&
        isStaticUntexturedStd &&
        !isInteractive &&
        !hasQueryName &&
        hasPosAttr &&
        hasPositiveWinding
      ) {
        const cloned = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
        cloned.applyMatrix4(obj.matrixWorld);

        const baked = prepareColoredPartGeometry({
          geometry: cloned,
          color: `#${mat.color.getHexString()}`,
          aoStrength: 0.14,
          topHighlight: 0.05,
        });
        cloned.dispose();

        if (mat.metalness >= 0.25) {
          metalGeos.push(baked);
          metalSourceMeshes.push(obj);
        } else {
          matteGeos.push(baked);
          matteSourceMeshes.push(obj);
        }
      }
      return;
    }

    // Iterate over a shallow copy so tree structure remains stable
    const children = obj.children;
    for (let i = 0; i < children.length; i += 1) {
      visit(children[i]);
    }
  };

  visit(rootGroup);

  const totalCandidates = matteSourceMeshes.length + metalSourceMeshes.length;
  if (totalCandidates < 4) {
    for (const g of matteGeos) g.dispose();
    for (const g of metalGeos) g.dispose();
    return { mergedSourceMeshes: 0, mergedDrawCalls: 0 };
  }

  let mergedDrawCalls = 0;
  let mergedSourceMeshes = 0;

  if (matteGeos.length >= 2) {
    const mergedMatte = mergeGeometries(matteGeos, false);
    for (const g of matteGeos) g.dispose();
    if (mergedMatte) {
      for (const mesh of matteSourceMeshes) {
        mesh.parent?.remove(mesh);
      }
      mergedSourceMeshes += matteSourceMeshes.length;
      mergedMatte.computeBoundingSphere();
      const matteMat = trackMat(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.8,
          metalness: 0.02,
        })
      );
      const matteMesh = new THREE.Mesh(trackGeo(mergedMatte), matteMat);
      matteMesh.name = "valley-merged-soft-clay-matte";
      matteMesh.castShadow = shadowsEnabled;
      matteMesh.receiveShadow = shadowsEnabled;
      disableRaycast(matteMesh);
      rootGroup.add(matteMesh);
      mergedDrawCalls += 1;
    }
  } else {
    for (const g of matteGeos) g.dispose();
  }

  if (metalGeos.length >= 2) {
    const mergedMetal = mergeGeometries(metalGeos, false);
    for (const g of metalGeos) g.dispose();
    if (mergedMetal) {
      for (const mesh of metalSourceMeshes) {
        mesh.parent?.remove(mesh);
      }
      mergedSourceMeshes += metalSourceMeshes.length;
      mergedMetal.computeBoundingSphere();
      const metalMat = trackMat(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.42,
          metalness: 0.45,
        })
      );
      const metalMesh = new THREE.Mesh(trackGeo(mergedMetal), metalMat);
      metalMesh.name = "valley-merged-soft-clay-metal";
      metalMesh.castShadow = shadowsEnabled;
      metalMesh.receiveShadow = shadowsEnabled;
      disableRaycast(metalMesh);
      rootGroup.add(metalMesh);
      mergedDrawCalls += 1;
    }
  } else {
    for (const g of metalGeos) g.dispose();
  }

  return {
    mergedSourceMeshes,
    mergedDrawCalls,
  };
}
