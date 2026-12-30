import * as THREE from "three";

export interface JuroMouthShapes {
  mouthShape: THREE.Shape;
  tongueShape: THREE.Shape;
  hungryMouthShape: THREE.Shape;
  poutMouthShape: THREE.Shape;
  flatMouthShape: THREE.Shape;
  sleepyMouthShape: THREE.Shape;
}

/**
 * Builds the 2D Three.js shapes for Juro's mouth expressions.
 */
export function createMouthShapes(): JuroMouthShapes {
  // Cute tiny dumpling "w" smile matching the reference illustration
  const mouthShape = new THREE.Shape();
  const w = 0.095;
  const stroke = 0.018;
  mouthShape.moveTo(-w, 0.012);
  mouthShape.quadraticCurveTo(-w * 0.52, -0.052, 0, -0.008);
  mouthShape.quadraticCurveTo(w * 0.52, -0.052, w, 0.012);
  mouthShape.lineTo(w - 0.012, 0.012 - stroke * 0.65);
  mouthShape.quadraticCurveTo(w * 0.52, -0.052 - stroke, 0, -0.008 - stroke * 0.9);
  mouthShape.quadraticCurveTo(-w * 0.52, -0.052 - stroke, -w + 0.012, 0.012 - stroke * 0.65);
  mouthShape.closePath();

  const tongueShape = new THREE.Shape();
  const tw = 0.001;
  tongueShape.moveTo(-tw, 0);
  tongueShape.lineTo(tw, 0);
  tongueShape.lineTo(0, -tw);
  tongueShape.closePath();

  // Cute soft pleading open mouth (rounded bean arch aligned with normal smile baseline)
  const hungryMouthShape = new THREE.Shape();
  const hw = 0.058;
  hungryMouthShape.moveTo(-hw, -0.022);
  hungryMouthShape.quadraticCurveTo(-hw * 1.05, 0.016, 0, 0.018);
  hungryMouthShape.quadraticCurveTo(hw * 1.05, 0.016, hw, -0.022);
  hungryMouthShape.quadraticCurveTo(hw * 0.65, -0.036, 0, -0.036);
  hungryMouthShape.quadraticCurveTo(-hw * 0.65, -0.036, -hw, -0.022);
  hungryMouthShape.closePath();

  const poutMouthShape = new THREE.Shape();
  const pw = 0.095;
  poutMouthShape.moveTo(-pw, -0.016);
  poutMouthShape.quadraticCurveTo(0, 0.026, pw, -0.016);
  poutMouthShape.quadraticCurveTo(pw * 0.9, -0.03, 0, 0.002);
  poutMouthShape.quadraticCurveTo(-pw * 0.9, -0.03, -pw, -0.016);

  const flatMouthShape = new THREE.Shape();
  const fw = 0.08;
  flatMouthShape.moveTo(-fw, 0.002);
  flatMouthShape.lineTo(fw, 0.002);
  flatMouthShape.lineTo(fw, -0.018);
  flatMouthShape.lineTo(-fw, -0.018);

  const sleepyMouthShape = new THREE.Shape();
  const sw = 0.054;
  const sh = 0.02;
  sleepyMouthShape.moveTo(-sw, -0.002);
  sleepyMouthShape.quadraticCurveTo(0, -0.006, sw, -0.002);
  sleepyMouthShape.quadraticCurveTo(sw * 0.9, -0.002 - sh, 0, -0.002 - sh * 0.85);
  sleepyMouthShape.quadraticCurveTo(-sw * 0.9, -0.002 - sh, -sw, -0.002);

  return {
    mouthShape,
    tongueShape,
    hungryMouthShape,
    poutMouthShape,
    flatMouthShape,
    sleepyMouthShape,
  };
}

let _sharedMouthShapes: JuroMouthShapes | null = null;

/**
 * Returns a single shared JuroMouthShapes instance reused across JuroModel
 * and EvolutionJuroPreview to avoid duplicate Three.js Shape allocations.
 */
export function getSharedMouthShapes(): JuroMouthShapes {
  if (!_sharedMouthShapes) {
    _sharedMouthShapes = createMouthShapes();
  }
  return _sharedMouthShapes;
}
