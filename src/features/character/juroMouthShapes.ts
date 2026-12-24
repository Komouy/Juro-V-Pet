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

  const hungryMouthShape = new THREE.Shape();
  hungryMouthShape.absellipse(0, -0.04, 0.056, 0.072, 0, Math.PI * 2, false, 0);

  const poutMouthShape = new THREE.Shape();
  const pw = 0.105;
  poutMouthShape.moveTo(-pw, -0.065);
  poutMouthShape.quadraticCurveTo(0, -0.025, pw, -0.065);
  poutMouthShape.quadraticCurveTo(pw * 0.9, -0.08, 0, -0.05);
  poutMouthShape.quadraticCurveTo(-pw * 0.9, -0.08, -pw, -0.065);

  const flatMouthShape = new THREE.Shape();
  const fw = 0.085;
  flatMouthShape.moveTo(-fw, -0.05);
  flatMouthShape.lineTo(fw, -0.05);
  flatMouthShape.lineTo(fw, -0.065);
  flatMouthShape.lineTo(-fw, -0.065);

  const sleepyMouthShape = new THREE.Shape();
  const sw = 0.052;
  const sh = 0.012;
  sleepyMouthShape.moveTo(-sw, -0.055);
  sleepyMouthShape.quadraticCurveTo(0, -0.058, sw, -0.055);
  sleepyMouthShape.quadraticCurveTo(sw * 0.9, -0.055 - sh, 0, -0.055 - sh * 0.85);
  sleepyMouthShape.quadraticCurveTo(-sw * 0.9, -0.055 - sh, -sw, -0.055);

  return {
    mouthShape,
    tongueShape,
    hungryMouthShape,
    poutMouthShape,
    flatMouthShape,
    sleepyMouthShape,
  };
}
