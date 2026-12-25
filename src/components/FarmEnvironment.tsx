/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WORLD_SIZE } from '../shared/types';
import { createMeadowTexture } from '../game/farmTextures';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Subtle PMREM studio reflection so glossy beaks, eyes, berries, and golden eggs
 * sparkle without washing out the vivid toy-box meadow colors.
 */
export function EnvironmentRig() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.22;
    pmrem.dispose();

    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene]);

  return null;
}

export function FarmEnvironment() {
  const { gl } = useThree();
  const boundary = WORLD_SIZE / 2;

  const meadowTexture = useMemo(() => {
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy?.() || 4);
    return createMeadowTexture(maxAniso);
  }, [gl]);

  useEffect(() => {
    return () => {
      meadowTexture.dispose();
    };
  }, [meadowTexture]);

  const postRef = useRef<THREE.InstancedMesh>(null);
  const railRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const foliageRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const hayRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const flowerCenterRef = useRef<THREE.InstancedMesh>(null);
  const flowerPetalRef = useRef<THREE.InstancedMesh>(null);

  const layout = useMemo(() => {
    const rand = mulberry32(2026);
    const fencePosts: { x: number; y: number }[] = [];
    const fenceRails: { x: number; y: number; z: number; rotZ: number; len: number }[] = [];
    const spacing = 5;
    const steps = Math.floor(WORLD_SIZE / spacing);
    const edgeOffset = boundary + 1.1;

    for (let i = 0; i <= steps; i++) {
      const p = -boundary + i * spacing;
      fencePosts.push({ x: p, y: edgeOffset });
      fencePosts.push({ x: p, y: -edgeOffset });
      if (i > 0 && i < steps) {
        fencePosts.push({ x: edgeOffset, y: p });
        fencePosts.push({ x: -edgeOffset, y: p });
      }
      if (i < steps) {
        const mid = p + spacing / 2;
        for (const rz of [0.85, 1.75]) {
          fenceRails.push({ x: mid, y: edgeOffset, z: rz, rotZ: 0, len: spacing });
          fenceRails.push({ x: mid, y: -edgeOffset, z: rz, rotZ: 0, len: spacing });
          fenceRails.push({ x: edgeOffset, y: mid, z: rz, rotZ: Math.PI / 2, len: spacing });
          fenceRails.push({ x: -edgeOffset, y: mid, z: rz, rotZ: Math.PI / 2, len: spacing });
        }
      }
    }

    const trees: { x: number; y: number; s: number; tint: string }[] = [];
    const treePalette = ['#38a33a', '#48b846', '#56c74f', '#2f8c34'];
    for (let i = 0; i < 64; i++) {
      const side = Math.floor(rand() * 4);
      const along = (rand() - 0.5) * (WORLD_SIZE + 56);
      const depth = edgeOffset + 5.5 + rand() * 22;
      let x = 0;
      let y = 0;
      if (side === 0) { x = along; y = depth; }
      else if (side === 1) { x = along; y = -depth; }
      else if (side === 2) { x = depth; y = along; }
      else { x = -depth; y = along; }
      trees.push({
        x,
        y,
        s: 1.0 + rand() * 0.65,
        tint: treePalette[Math.floor(rand() * treePalette.length)],
      });
    }

    const bushes: { x: number; y: number; s: number }[] = [];
    for (let i = 0; i < 82; i++) {
      const side = Math.floor(rand() * 4);
      const along = (rand() - 0.5) * (WORLD_SIZE + 28);
      const depth = edgeOffset + 2.6 + rand() * 8;
      let x = 0;
      let y = 0;
      if (side === 0) { x = along; y = depth; }
      else if (side === 1) { x = along; y = -depth; }
      else if (side === 2) { x = depth; y = along; }
      else { x = -depth; y = along; }
      bushes.push({ x, y, s: 0.78 + rand() * 0.58 });
    }

    const hays: { x: number; y: number; rotZ: number }[] = [];
    for (let i = 0; i < 24; i++) {
      const side = i % 4;
      const along = (rand() - 0.5) * (WORLD_SIZE - 8);
      const depth = edgeOffset + 3.8 + rand() * 5.8;
      let x = 0;
      let y = 0;
      if (side === 0) { x = along; y = depth; }
      else if (side === 1) { x = along; y = -depth; }
      else if (side === 2) { x = depth; y = along; }
      else { x = -depth; y = along; }
      hays.push({ x, y, rotZ: rand() * Math.PI });
    }

    const rocks: { x: number; y: number; s: number; rotZ: number }[] = [];
    for (let i = 0; i < 28; i++) {
      const side = i % 4;
      const along = (rand() - 0.5) * (WORLD_SIZE + 14);
      const depth = edgeOffset + 2.2 + rand() * 9;
      let x = 0;
      let y = 0;
      if (side === 0) { x = along; y = depth; }
      else if (side === 1) { x = along; y = -depth; }
      else if (side === 2) { x = depth; y = along; }
      else { x = -depth; y = along; }
      rocks.push({ x, y, s: 0.8 + rand() * 0.85, rotZ: rand() * Math.PI });
    }

    const flowers: { x: number; y: number; s: number; color: string }[] = [];
    const flowerColors = ['#ffffff', '#ffe45e', '#ffb3c6', '#a8e6ff'];
    for (let i = 0; i < 150; i++) {
      flowers.push({
        x: (rand() - 0.5) * (WORLD_SIZE - 6),
        y: (rand() - 0.5) * (WORLD_SIZE - 6),
        s: 0.72 + rand() * 0.48,
        color: flowerColors[Math.floor(rand() * flowerColors.length)],
      });
    }

    return { fencePosts, fenceRails, trees, bushes, hays, rocks, flowers };
  }, [boundary]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (postRef.current) {
      layout.fencePosts.forEach((p, i) => {
        dummy.position.set(p.x, p.y, 1.2);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postRef.current!.setMatrixAt(i, dummy.matrix);
      });
      postRef.current.count = layout.fencePosts.length;
      postRef.current.instanceMatrix.needsUpdate = true;
    }

    if (railRef.current) {
      layout.fenceRails.forEach((r, i) => {
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0, 0, r.rotZ);
        dummy.scale.set(r.len, 1, 1);
        dummy.updateMatrix();
        railRef.current!.setMatrixAt(i, dummy.matrix);
      });
      railRef.current.count = layout.fenceRails.length;
      railRef.current.instanceMatrix.needsUpdate = true;
    }

    if (trunkRef.current && foliageRef.current) {
      layout.trees.forEach((t, i) => {
        dummy.position.set(t.x, t.y, 2.0 * t.s);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.set(t.s, t.s, t.s);
        dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, t.y, 4.9 * t.s);
        dummy.rotation.set(0, 0, i * 0.7);
        dummy.scale.set(t.s * 1.18, t.s * 1.18, t.s * 1.05);
        dummy.updateMatrix();
        foliageRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(t.tint);
        foliageRef.current!.setColorAt(i, color);
      });
      trunkRef.current.count = layout.trees.length;
      trunkRef.current.instanceMatrix.needsUpdate = true;
      foliageRef.current.count = layout.trees.length;
      foliageRef.current.instanceMatrix.needsUpdate = true;
      if (foliageRef.current.instanceColor) {
        foliageRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (bushRef.current) {
      layout.bushes.forEach((b, i) => {
        dummy.position.set(b.x, b.y, 0.8 * b.s);
        dummy.rotation.set(0, 0, i);
        dummy.scale.set(b.s * 1.1, b.s * 0.95, b.s * 0.78);
        dummy.updateMatrix();
        bushRef.current!.setMatrixAt(i, dummy.matrix);
      });
      bushRef.current.count = layout.bushes.length;
      bushRef.current.instanceMatrix.needsUpdate = true;
    }

    if (hayRef.current) {
      layout.hays.forEach((h, i) => {
        dummy.position.set(h.x, h.y, 1.1);
        dummy.rotation.set(0, 0, h.rotZ);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        hayRef.current!.setMatrixAt(i, dummy.matrix);
      });
      hayRef.current.count = layout.hays.length;
      hayRef.current.instanceMatrix.needsUpdate = true;
    }

    if (rockRef.current) {
      layout.rocks.forEach((rk, i) => {
        dummy.position.set(rk.x, rk.y, 0.6 * rk.s);
        dummy.rotation.set(0.2, 0.1, rk.rotZ);
        dummy.scale.set(rk.s * 1.2, rk.s * 0.95, rk.s * 0.82);
        dummy.updateMatrix();
        rockRef.current!.setMatrixAt(i, dummy.matrix);
      });
      rockRef.current.count = layout.rocks.length;
      rockRef.current.instanceMatrix.needsUpdate = true;
    }

    if (flowerCenterRef.current && flowerPetalRef.current) {
      layout.flowers.forEach((f, i) => {
        dummy.position.set(f.x, f.y, 0.05);
        dummy.rotation.set(0, 0, i * 1.2);
        dummy.scale.set(f.s, f.s, 1);
        dummy.updateMatrix();
        flowerPetalRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(f.color);
        flowerPetalRef.current!.setColorAt(i, color);

        dummy.position.set(f.x, f.y, 0.08);
        dummy.scale.set(f.s, f.s, 1);
        dummy.updateMatrix();
        flowerCenterRef.current!.setMatrixAt(i, dummy.matrix);
      });
      flowerPetalRef.current.count = layout.flowers.length;
      flowerPetalRef.current.instanceMatrix.needsUpdate = true;
      if (flowerPetalRef.current.instanceColor) {
        flowerPetalRef.current.instanceColor.needsUpdate = true;
      }
      flowerCenterRef.current.count = layout.flowers.length;
      flowerCenterRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [layout]);

  return (
    <group>
      {/* Massive vibrant checkered pasture so no horizon edge ever appears */}
      <mesh receiveShadow position={[0, 0, -0.05]}>
        <planeGeometry args={[WORLD_SIZE + 200, WORLD_SIZE + 200]} />
        <meshStandardMaterial
          map={meadowTexture}
          roughness={0.96}
          metalness={0.0}
        />
      </mesh>

      {/* Warm toy-wood dirt strip beneath the wooden fence */}
      <mesh receiveShadow position={[0, boundary + 1.1, -0.01]}>
        <planeGeometry args={[WORLD_SIZE + 5.2, 3.0]} />
        <meshStandardMaterial color="#c99352" roughness={0.96} metalness={0} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh receiveShadow position={[0, -boundary - 1.1, -0.01]}>
        <planeGeometry args={[WORLD_SIZE + 5.2, 3.0]} />
        <meshStandardMaterial color="#c99352" roughness={0.96} metalness={0} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh receiveShadow position={[boundary + 1.1, 0, -0.01]}>
        <planeGeometry args={[3.0, WORLD_SIZE + 5.2]} />
        <meshStandardMaterial color="#c99352" roughness={0.96} metalness={0} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh receiveShadow position={[-boundary - 1.1, 0, -0.01]}>
        <planeGeometry args={[3.0, WORLD_SIZE + 5.2]} />
        <meshStandardMaterial color="#c99352" roughness={0.96} metalness={0} polygonOffset polygonOffsetFactor={-1} />
      </mesh>

      {/* Crisp wooden perimeter fence */}
      <instancedMesh
        ref={postRef}
        args={[undefined, undefined, layout.fencePosts.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.35, 0.39, 2.5, 8]} />
        <meshStandardMaterial color="#9c5e2c" roughness={0.82} metalness={0.0} />
      </instancedMesh>
      <instancedMesh
        ref={railRef}
        args={[undefined, undefined, layout.fenceRails.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 0.25, 0.32]} />
        <meshStandardMaterial color="#bc763c" roughness={0.8} metalness={0.0} />
      </instancedMesh>

      {/* Lush toy-box trees around the fence */}
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, layout.trees.length]}
        castShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.55, 0.78, 4.2, 8]} />
        <meshStandardMaterial color="#7d4f28" roughness={0.88} metalness={0.0} />
      </instancedMesh>
      <instancedMesh
        ref={foliageRef}
        args={[undefined, undefined, layout.trees.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <sphereGeometry args={[3.1, 14, 12]} />
        <meshStandardMaterial roughness={0.78} metalness={0.0} />
      </instancedMesh>

      {/* Rounded bushes */}
      <instancedMesh
        ref={bushRef}
        args={[undefined, undefined, layout.bushes.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <sphereGeometry args={[1.4, 12, 10]} />
        <meshStandardMaterial color="#3ea63c" roughness={0.82} metalness={0.0} />
      </instancedMesh>

      {/* Golden hay bales */}
      <instancedMesh
        ref={hayRef}
        args={[undefined, undefined, layout.hays.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[1.2, 1.2, 2.6, 12]} />
        <meshStandardMaterial color="#f5c43d" roughness={0.86} metalness={0.0} />
      </instancedMesh>

      {/* Smooth meadow stones */}
      <instancedMesh
        ref={rockRef}
        args={[undefined, undefined, layout.rocks.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[1.05, 1]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.86} metalness={0.02} />
      </instancedMesh>

      {/* Cheerful tiny meadow daisies */}
      <instancedMesh
        ref={flowerPetalRef}
        args={[undefined, undefined, layout.flowers.length]}
        frustumCulled={false}
      >
        <circleGeometry args={[0.3, 6]} />
        <meshStandardMaterial roughness={0.88} metalness={0.0} />
      </instancedMesh>
      <instancedMesh
        ref={flowerCenterRef}
        args={[undefined, undefined, layout.flowers.length]}
        frustumCulled={false}
      >
        <circleGeometry args={[0.12, 6]} />
        <meshStandardMaterial color="#ffbe0b" roughness={0.75} metalness={0.0} />
      </instancedMesh>
    </group>
  );
}
