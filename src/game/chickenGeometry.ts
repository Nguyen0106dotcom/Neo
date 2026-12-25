/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Sculpted plump pear-shaped body used for toy-box vinyl chicken & baby chicks.
 * Axis is rotated so +Z is UP and +X is forward in game space.
 */
export function createPlumpBodyGeometry(scale = 1, segments = 22): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.68 * scale),
    new THREE.Vector2(0.32 * scale, -0.64 * scale),
    new THREE.Vector2(0.58 * scale, -0.46 * scale),
    new THREE.Vector2(0.76 * scale, -0.18 * scale),
    new THREE.Vector2(0.8 * scale, 0.1 * scale),
    new THREE.Vector2(0.72 * scale, 0.36 * scale),
    new THREE.Vector2(0.55 * scale, 0.56 * scale),
    new THREE.Vector2(0.32 * scale, 0.68 * scale),
    new THREE.Vector2(0.0, 0.72 * scale),
  ];
  const geo = new THREE.LatheGeometry(pts, segments);
  // Rotate Lathe Y-axis to Z-up so the body sits upright on the XY meadow
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth sculpted rounded teardrop wing shape with subtle bevels.
 */
export function createWingGeometry(scale = 1): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.18 * scale);
  shape.bezierCurveTo(
    0.34 * scale, -0.26 * scale,
    0.58 * scale, -0.06 * scale,
    0.48 * scale, 0.18 * scale
  );
  shape.bezierCurveTo(
    0.36 * scale, 0.38 * scale,
    -0.06 * scale, 0.42 * scale,
    -0.36 * scale, 0.22 * scale
  );
  shape.bezierCurveTo(
    -0.56 * scale, 0.08 * scale,
    -0.38 * scale, -0.14 * scale,
    0, -0.18 * scale
  );

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16 * scale,
    bevelEnabled: true,
    bevelThickness: 0.09 * scale,
    bevelSize: 0.08 * scale,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Cute plump rounded egg/strawberry profile via LatheGeometry (wider bottom or top).
 */
export function createStrawberryGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.46),
    new THREE.Vector2(0.14, -0.42),
    new THREE.Vector2(0.32, -0.24),
    new THREE.Vector2(0.45, 0.0),
    new THREE.Vector2(0.48, 0.22),
    new THREE.Vector2(0.38, 0.39),
    new THREE.Vector2(0.18, 0.46),
    new THREE.Vector2(0.0, 0.47),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Classic smooth egg shape (slightly fuller at the base, tapering upward).
 */
export function createEggGeometry(radius = 0.48): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.62 * radius),
    new THREE.Vector2(0.38 * radius, -0.56 * radius),
    new THREE.Vector2(0.68 * radius, -0.34 * radius),
    new THREE.Vector2(0.76 * radius, -0.02 * radius),
    new THREE.Vector2(0.66 * radius, 0.32 * radius),
    new THREE.Vector2(0.42 * radius, 0.62 * radius),
    new THREE.Vector2(0.14 * radius, 0.8 * radius),
    new THREE.Vector2(0.0, 0.84 * radius),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted corn cob with rounded ends.
 */
export function createCornCobGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.38),
    new THREE.Vector2(0.22, -0.34),
    new THREE.Vector2(0.3, -0.14),
    new THREE.Vector2(0.3, 0.14),
    new THREE.Vector2(0.24, 0.34),
    new THREE.Vector2(0.1, 0.44),
    new THREE.Vector2(0.0, 0.46),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Rounded chicken beak wedge (upper/lower jaw friendly, points along +X).
 */
export function createBeakHalfGeometry(scale = 1): THREE.ConeGeometry {
  const geo = new THREE.ConeGeometry(0.18 * scale, 0.42 * scale, 10);
  geo.rotateZ(-Math.PI / 2);
  geo.scale(1, 1.05, 0.62);
  geo.computeVertexNormals();
  return geo;
}
