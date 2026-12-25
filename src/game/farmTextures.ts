/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Generates a vibrant, crisp two-tone toy-box checkerboard grass texture
 * using the exact target meadow greens (#8CCB4F and #9DD65C).
 */
export function createMeadowTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const tile = size / 2; // 2x2 checks per repeat tile -> crisp readable squares
  const colorA = '#8CCB4F';
  const colorB = '#9DD65C';

  // Crisp 2-tone checkerboard fill
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, tile, tile);
  ctx.fillRect(tile, tile, tile, tile);

  ctx.fillStyle = colorB;
  ctx.fillRect(tile, 0, tile, tile);
  ctx.fillRect(0, tile, tile, tile);

  // Subtle seeded grass tufts & tiny sunlit specks so it feels handcrafted (not flat plastic)
  let seed = 8842;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 650; i++) {
    const bx = rand() * size;
    const by = rand() * size;
    const h = 5 + rand() * 8;
    const tilt = (rand() - 0.5) * 4;
    ctx.strokeStyle =
      rand() > 0.48
        ? 'rgba(205, 240, 128, 0.28)'
        : 'rgba(102, 162, 54, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + tilt, by - h);
    ctx.stroke();
  }

  // Tiny cheerful grass highlight dots
  for (let i = 0; i < 90; i++) {
    const px = rand() * size;
    const py = rand() * size;
    ctx.fillStyle = 'rgba(235, 255, 175, 0.26)';
    ctx.beginPath();
    ctx.arc(px, py, 2 + rand() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp gingham / checkered scarf texture combining each player's
 * signature color with bright white so players are immediately distinguishable.
 */
export function createScarfTexture(accentHex: string): THREE.CanvasTexture {
  const size = 128;
  const cells = 8;
  const cell = size / cells;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const evenX = x % 2 === 0;
      const evenY = y % 2 === 0;
      if (evenX && evenY) {
        ctx.fillStyle = accentHex;
        ctx.fillRect(x * cell, y * cell, cell, cell);
      } else if (evenX || evenY) {
        ctx.save();
        ctx.globalAlpha = 0.48;
        ctx.fillStyle = accentHex;
        ctx.fillRect(x * cell, y * cell, cell, cell);
        ctx.restore();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial contact shadow placed cleanly beneath characters and props.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(42, 82, 22, 0.42)');
  grad.addColorStop(0.58, 'rgba(42, 82, 22, 0.18)');
  grad.addColorStop(1, 'rgba(42, 82, 22, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
