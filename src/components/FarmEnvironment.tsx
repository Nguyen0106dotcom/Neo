/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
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

export function EnvironmentRig() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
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

  // Fence posts & rails along the arena perimeter
  const postRef = useRef<THREE.InstancedMesh>(null);
  const railRef = useRef<THREE.InstancedMesh>(null);

  // Outer farm scenery
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const foliageRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const hayRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const hillRef = useRef<THREE.InstancedMesh>(null);
  const cloudGroupRef = useRef<THREE.Group>(null);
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
    const treePalette = ['#3f9142', '#4ca64a', '#5db84f', '#357a3a'];
    for (let i = 0; i < 68; i++) {
      const side = Math.floor(rand() * 4);
      const along = (rand() - 0.5) * (WORLD_SIZE + 80);
      const depth = edgeOffset + 5.5 + rand() * 28;
      let x = 0;
      let y = 0;
      if (side === 0) { x = along; y = depth; }
      else if (side === 1) { x = along; y = -depth; }
      else if (side === 2) { x = depth; y = along; }
      else { x = -depth; y = along; }
      trees.push({
        x,
        y,
        s: 1.0 + rand() * 0.75,
        tint: treePalette[Math.floor(rand() * treePalette.length)],
      });
    }

    const bushes: { x: number; y: number; s: number }[] = [];
    for (let i = 0; i < 88; i++) {
      const side = Math.floor(rand() * 4);
      const along = (rand() - 0.5) * (WORLD_SIZE + 28);
      const depth = edgeOffset + 2.6 + rand() * 9;
      let x = 0;
      let y = 0;
      if (side === 0) { x = along; y = depth; }
      else if (side === 1) { x = along; y = -depth; }
      else if (side === 2) { x = depth; y = along; }
      else { x = -depth; y = along; }
      bushes.push({ x, y, s: 0.75 + rand() * 0.65 });
    }

    const hays: { x: number; y: number; rotZ: number }[] = [];
    for (let i = 0; i < 24; i++) {
      const side = i % 4;
      const along = (rand() - 0.5) * (WORLD_SIZE - 8);
      const depth = edgeOffset + 3.8 + rand() * 6.5;
      let x = 0;
      let y = 0;
      if (side === 0) { x = along; y = depth; }
      else if (side === 1) { x = along; y = -depth; }
      else if (side === 2) { x = depth; y = along; }
      else { x = -depth; y = along; }
      hays.push({ x, y, rotZ: rand() * Math.PI });
    }

    // Smooth decorative farm rocks around the meadow perimeter (outside fence)
    const rocks: { x: number; y: number; s: number; rotZ: number }[] = [];
    for (let i = 0; i < 28; i++) {
      const side = i % 4;
      const along = (rand() - 0.5) * (WORLD_SIZE + 14);
      const depth = edgeOffset + 2.2 + rand() * 10;
      let x = 0;
      let y = 0;
      if (side === 0) { x = along; y = depth; }
      else if (side === 1) { x = along; y = -depth; }
      else if (side === 2) { x = depth; y = along; }
      else { x = -depth; y = along; }
      rocks.push({ x, y, s: 0.8 + rand() * 0.9, rotZ: rand() * Math.PI });
    }

    // Soft rolling distant hills encircling the horizon so the side view looks rich & layered
    const hills: { x: number; y: number; sx: number; sy: number; sz: number; tint: string }[] = [];
    const hillColors = ['#7ac97a', '#8fd48b', '#6ab86c', '#9be09c'];
    const hillCount = 26;
    for (let i = 0; i < hillCount; i++) {
      const ang = (i / hillCount) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const r = boundary + 56 + rand() * 24;
      hills.push({
        x: Math.cos(ang) * r,
        y: Math.sin(ang) * r,
        sx: 24 + rand() * 18,
        sy: 20 + rand() * 16,
        sz: 10 + rand() * 9,
        tint: hillColors[i % hillColors.length],
      });
    }

    // Fluffy stylized sky clouds encircling the upper horizon
    const clouds: { x: number; y: number; z: number; s: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const r = boundary + 52 + (i % 2) * 14;
      clouds.push({
        x: Math.cos(ang) * r,
        y: Math.sin(ang) * r,
        z: 18 + rand() * 9,
        s: 2.2 + rand() * 1.4,
      });
    }

    const flowers: { x: number; y: number; s: number; color: string }[] = [];
    const flowerColors = ['#fffef2', '#ffe066', '#ffb4c8', '#bae6fd'];
    for (let i = 0; i < 160; i++) {
      flowers.push({
        x: (rand() - 0.5) * (WORLD_SIZE - 6),
        y: (rand() - 0.5) * (WORLD_SIZE - 6),
        s: 0.7 + rand() * 0.55,
        color: flowerColors[Math.floor(rand() * flowerColors.length)],
      });
    }

    return { fencePosts, fenceRails, trees, bushes, hays, rocks, hills, clouds, flowers };
  }, [boundary]);

  useFrame((_, delta) => {
    if (cloudGroupRef.current) {
      cloudGroupRef.current.rotation.z += Math.min(delta, 0.05) * 0.012;
    }
  });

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

    if (hillRef.current) {
      layout.hills.forEach((hl, i) => {
        dummy.position.set(hl.x, hl.y, -2.5);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(hl.sx, hl.sy, hl.sz);
        dummy.updateMatrix();
        hillRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(hl.tint);
        hillRef.current!.setColorAt(i, color);
      });
      hillRef.current.count = layout.hills.length;
      hillRef.current.instanceMatrix.needsUpdate = true;
      if (hillRef.current.instanceColor) {
        hillRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (flowerCenterRef.current && flowerPetalRef.current) {
      layout.flowers.forEach((f, i) => {
        dummy.position.set(f.x, f.y, 0.06);
        dummy.rotation.set(0, 0, i * 1.2);
        dummy.scale.set(f.s, f.s, 1);
        dummy.updateMatrix();
        flowerPetalRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(f.color);
        flowerPetalRef.current!.setColorAt(i, color);

        dummy.position.set(f.x, f.y, 0.09);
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
      {/* Extended lush pasture so horizon never cuts off into a void */}
      <mesh receiveShadow position={[0, 0, -0.05]}>
        <planeGeometry args={[WORLD_SIZE + 220, WORLD_SIZE + 220]} />
        <meshStandardMaterial
          map={meadowTexture}
          roughness={0.94}
          metalness={0.0}
        />
      </mesh>

      {/* Subtle warm dirt border path directly under the wooden fence */}
      <mesh receiveShadow position={[0, boundary + 1.1, -0.01]}>
        <planeGeometry args={[WORLD_SIZE + 5.2, 3.0]} />
        <meshStandardMaterial color="#b98a54" roughness={0.98} metalness={0} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh receiveShadow position={[0, -boundary - 1.1, -0.01]}>
        <planeGeometry args={[WORLD_SIZE + 5.2, 3.0]} />
        <meshStandardMaterial color="#b98a54" roughness={0.98} metalness={0} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh receiveShadow position={[boundary + 1.1, 0, -0.01]}>
        <planeGeometry args={[3.0, WORLD_SIZE + 5.2]} />
        <meshStandardMaterial color="#b98a54" roughness={0.98} metalness={0} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh receiveShadow position={[-boundary - 1.1, 0, -0.01]}>
        <planeGeometry args={[3.0, WORLD_SIZE + 5.2]} />
        <meshStandardMaterial color="#b98a54" roughness={0.98} metalness={0} polygonOffset polygonOffsetFactor={-1} />
      </mesh>

      {/* Rustic wooden perimeter fence posts & rails */}
      <instancedMesh
        ref={postRef}
        args={[undefined, undefined, layout.fencePosts.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.34, 0.38, 2.5, 7]} />
        <meshStandardMaterial color="#8c5830" roughness={0.88} metalness={0.0} />
      </instancedMesh>

      <instancedMesh
        ref={railRef}
        args={[undefined, undefined, layout.fenceRails.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 0.24, 0.3]} />
        <meshStandardMaterial color="#a66c3e" roughness={0.86} metalness={0.0} />
      </instancedMesh>

      {/* Outer meadow trees */}
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, layout.trees.length]}
        castShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.55, 0.78, 4.2, 7]} />
        <meshStandardMaterial color="#6e472b" roughness={0.92} metalness={0.0} />
      </instancedMesh>
      <instancedMesh
        ref={foliageRef}
        args={[undefined, undefined, layout.trees.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[3.2, 1]} />
        <meshStandardMaterial roughness={0.85} metalness={0.0} />
      </instancedMesh>

      {/* Outer meadow bushes */}
      <instancedMesh
        ref={bushRef}
        args={[undefined, undefined, layout.bushes.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[1.45, 0]} />
        <meshStandardMaterial color="#48983f" roughness={0.88} metalness={0.0} />
      </instancedMesh>

      {/* Golden hay bales outside the fence */}
      <instancedMesh
        ref={hayRef}
        args={[undefined, undefined, layout.hays.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[1.2, 1.2, 2.6, 10]} />
        <meshStandardMaterial color="#e6b84c" roughness={0.92} metalness={0.0} />
      </instancedMesh>

      {/* Smooth rounded farm stones outside the fence */}
      <instancedMesh
        ref={rockRef}
        args={[undefined, undefined, layout.rocks.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[1.05, 1]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.9} metalness={0.02} />
      </instancedMesh>

      {/* Soft rolling green hills ringing the distant horizon */}
      <instancedMesh
        ref={hillRef}
        args={[undefined, undefined, layout.hills.length]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial roughness={0.95} metalness={0.0} />
      </instancedMesh>

      {/* Fluffy drifting sky clouds visible along the upper horizon */}
      <group ref={cloudGroupRef}>
        {layout.clouds.map((c, idx) => (
          <group key={idx} position={[c.x, c.y, c.z]} scale={c.s}>
            <mesh position={[0, 0, 0]}>
              <sphereGeometry args={[2.2, 10, 8]} />
              <meshBasicMaterial color="#ffffff" fog={false} transparent opacity={0.92} />
            </mesh>
            <mesh position={[-1.8, 0.3, -0.35]}>
              <sphereGeometry args={[1.6, 10, 8]} />
              <meshBasicMaterial color="#ffffff" fog={false} transparent opacity={0.9} />
            </mesh>
            <mesh position={[1.9, -0.2, -0.4]}>
              <sphereGeometry args={[1.7, 10, 8]} />
              <meshBasicMaterial color="#ffffff" fog={false} transparent opacity={0.9} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Tiny meadow wildflowers inside the arena */}
      <instancedMesh
        ref={flowerPetalRef}
        args={[undefined, undefined, layout.flowers.length]}
        frustumCulled={false}
      >
        <circleGeometry args={[0.32, 6]} />
        <meshStandardMaterial roughness={0.9} metalness={0.0} />
      </instancedMesh>
      <instancedMesh
        ref={flowerCenterRef}
        args={[undefined, undefined, layout.flowers.length]}
        frustumCulled={false}
      >
        <circleGeometry args={[0.12, 6]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.8} metalness={0.0} />
      </instancedMesh>
    </group>
  );
}
