/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Generates a tileable sunlit meadow grass texture with subtle mowing stripes,
 * tiny blades, and clover specks so the arena feels alive without visual noise.
 */
export function createMeadowTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base sunny grass green
  ctx.fillStyle = '#5fa845';
  ctx.fillRect(0, 0, size, size);

  // Subtle diagonal/checkerboard mowed pasture stripes
  const stripe = size / 4;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = 'rgba(130, 208, 86, 0.24)';
      } else {
        ctx.fillStyle = 'rgba(54, 122, 42, 0.14)';
      }
      ctx.fillRect(x * stripe, y * stripe, stripe, stripe);
    }
  }

  // Soft mottled organic patches for natural depth
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 90; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const r = 18 + rand() * 34;
    const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
    if (rand() > 0.45) {
      grad.addColorStop(0, 'rgba(166, 224, 98, 0.18)');
      grad.addColorStop(1, 'rgba(166, 224, 98, 0)');
    } else {
      grad.addColorStop(0, 'rgba(42, 98, 34, 0.16)');
      grad.addColorStop(1, 'rgba(42, 98, 34, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp tiny grass blade strokes
  for (let i = 0; i < 1800; i++) {
    const bx = rand() * size;
    const by = rand() * size;
    const h = 4 + rand() * 7;
    const tilt = (rand() - 0.5) * 4;
    ctx.strokeStyle =
      rand() > 0.5
        ? 'rgba(148, 220, 96, 0.34)'
        : 'rgba(48, 108, 36, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + tilt, by - h);
    ctx.stroke();
  }

  // Occasional tiny white & yellow meadow clover dots
  for (let i = 0; i < 42; i++) {
    const fx = rand() * size;
    const fy = rand() * size;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(255, 252, 232, 0.65)' : 'rgba(255, 230, 96, 0.65)';
    ctx.beginPath();
    ctx.arc(fx, fy, 1.8 + rand() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft radial contact shadow texture used beneath chickens, chicks,
 * foods, and farm props so nothing appears to float above the grass.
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
  grad.addColorStop(0, 'rgba(24, 52, 18, 0.52)');
  grad.addColorStop(0.55, 'rgba(24, 52, 18, 0.24)');
  grad.addColorStop(1, 'rgba(24, 52, 18, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
