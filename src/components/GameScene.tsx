/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGameStore, globalGameState, mobileInput, resetMobileInput } from '../store/gameStore';
import { WORLD_SIZE, TURN_SPEED, BOOST_SPEED, BASE_SPEED } from '../shared/types';
import * as THREE from 'three';
import { EnvironmentRig, FarmEnvironment } from './FarmEnvironment';
import { createContactShadowTexture } from '../game/farmTextures';

const localCollectedOrbs = new Set<string>();
const CHICK_SPACING = 1.06; // World-unit spacing along trail for uniform adorable marching
const MAX_CHICKS_PER_FLOCK = 350;
const MAX_FOOD_PER_TYPE = 500;
const MAX_POPUPS = 16;

const _dummy = new THREE.Object3D();
const _chickColor = new THREE.Color();
const _baseYellow = new THREE.Color('#ffd84d');
const _parentColor = new THREE.Color();
const _camTarget = new THREE.Vector3();

type ScorePopup = {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  value: number;
};

function createPopupTexture(label: string, fill: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 64);
  ctx.font = '800 44px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(60, 36, 21, 0.85)';
  ctx.strokeText(label, 64, 34);
  ctx.fillStyle = fill;
  ctx.fillText(label, 64, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function ChickenFlock({
  playerId,
  color,
  isLocal,
  shadowTex,
}: {
  playerId: string;
  color: string;
  isLocal: boolean;
  shadowTex: THREE.CanvasTexture;
}) {
  const headGroupRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Mesh>(null);
  const rightWingRef = useRef<THREE.Mesh>(null);
  const bodyMeshRef = useRef<THREE.Mesh>(null);
  const headMeshRef = useRef<THREE.Mesh>(null);

  const chickBodyRef = useRef<THREE.InstancedMesh>(null);
  const chickBeakRef = useRef<THREE.InstancedMesh>(null);
  const chickTuftRef = useRef<THREE.InstancedMesh>(null);
  const chickEyeLRef = useRef<THREE.InstancedMesh>(null);
  const chickEyeRRef = useRef<THREE.InstancedMesh>(null);
  const chickShadowRef = useRef<THREE.InstancedMesh>(null);

  const currentPositions = useRef<{ x: number; y: number }[]>([]);
  const smoothedAngle = useRef<number>(0);

  const chickTint = useMemo(() => {
    _parentColor.set(color);
    return _baseYellow.clone().lerp(_parentColor, 0.25).getHex();
  }, [color]);

  useFrame((state, delta) => {
    if (
      !headGroupRef.current ||
      !chickBodyRef.current ||
      !chickBeakRef.current ||
      !chickTuftRef.current ||
      !chickEyeLRef.current ||
      !chickEyeRRef.current ||
      !chickShadowRef.current
    ) {
      return;
    }
    const gs = globalGameState.current;
    if (!gs) return;

    const player = gs.players[playerId];
    if (!player || player.segments.length === 0) {
      headGroupRef.current.visible = false;
      chickBodyRef.current.count = 0;
      chickBeakRef.current.count = 0;
      chickTuftRef.current.count = 0;
      chickEyeLRef.current.count = 0;
      chickEyeRRef.current.count = 0;
      chickShadowRef.current.count = 0;
      return;
    }

    headGroupRef.current.visible = true;
    const count = player.segments.length;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const boostFactor = player.isBoosting ? 1.85 : 1.0;

    while (currentPositions.current.length < count) {
      const idx = currentPositions.current.length;
      currentPositions.current.push({
        x: player.segments[idx]?.x || 0,
        y: player.segments[idx]?.y || 0,
      });
    }

    for (let i = 0; i < count; i++) {
      const seg = player.segments[i];
      if (!seg) continue;
      const curr = currentPositions.current[i];
      if (isLocal) {
        curr.x = seg.x;
        curr.y = seg.y;
      } else {
        const dist = Math.abs(seg.x - curr.x) + Math.abs(seg.y - curr.y);
        if (dist > 10) {
          curr.x = seg.x;
          curr.y = seg.y;
        } else {
          const alpha = Math.min(1, 16 * dt);
          curr.x += (seg.x - curr.x) * alpha;
          curr.y += (seg.y - curr.y) * alpha;
        }
      }
    }

    // Update Mother Chicken position, heading, waddle hop, and wing flap
    const headPos = currentPositions.current[0];
    const targetAngle = player.currentAngle;
    let angleDiff = targetAngle - smoothedAngle.current;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    smoothedAngle.current += angleDiff * (isLocal ? 1 : Math.min(1, 18 * dt));

    const waddle = Math.sin(t * 11 * boostFactor) * (player.isBoosting ? 0.14 : 0.08);
    const hopZ = Math.abs(Math.sin(t * 11 * boostFactor)) * (player.isBoosting ? 0.25 : 0.12);

    headGroupRef.current.position.set(headPos.x, headPos.y, hopZ);
    headGroupRef.current.rotation.set(waddle, 0, smoothedAngle.current);

    if (leftWingRef.current && rightWingRef.current) {
      const flap = Math.sin(t * (player.isBoosting ? 24 : 9)) * (player.isBoosting ? 0.56 : 0.16);
      leftWingRef.current.rotation.x = 0.25 + flap;
      rightWingRef.current.rotation.x = -0.25 - flap;
    }

    if (bodyMeshRef.current && headMeshRef.current) {
      const squash = 1 + Math.sin(t * 11 * boostFactor) * 0.035;
      bodyMeshRef.current.scale.set(1.16 * squash, 0.94, 0.92 / squash);
      headMeshRef.current.position.set(0.5, 0, 1.1 + hopZ * 0.1);
    }

    // Arc-length sample baby chicks behind Mother Chicken so spacing is always crisp
    let chickCount = 0;
    const maxChicks = Math.min(MAX_CHICKS_PER_FLOCK, Math.max(0, Math.floor((player.score - 1) / 3)));
    let nextTargetDist = 1.32;
    let accDist = 0;
    let prevX = headPos.x;
    let prevY = headPos.y;

    for (let i = 1; i < count && chickCount < maxChicks; i++) {
      const seg = currentPositions.current[i];
      const segLen = Math.hypot(seg.x - prevX, seg.y - prevY);
      if (segLen < 0.0001) continue;

      while (accDist + segLen >= nextTargetDist && chickCount < maxChicks) {
        const frac = (nextTargetDist - accDist) / segLen;
        const cx = prevX + (seg.x - prevX) * frac;
        const cy = prevY + (seg.y - prevY) * frac;
        const dx = prevX - seg.x;
        const dy = prevY - seg.y;
        const yaw = Math.atan2(dy, dx);
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);

        const phase = t * 9.5 * boostFactor - chickCount * 0.78;
        const cHop = Math.abs(Math.sin(phase)) * (player.isBoosting ? 0.34 : 0.18);
        const cRoll = Math.sin(phase) * 0.09;
        const cScale = 0.96 + ((chickCount % 3) - 1) * 0.04;

        // Body
        _dummy.position.set(cx, cy, 0.56 * cScale + cHop);
        _dummy.rotation.set(cRoll, 0, yaw);
        _dummy.scale.set(1.02 * cScale, 0.95 * cScale, 0.96 * cScale);
        _dummy.updateMatrix();
        chickBodyRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Orange beak forward (+X)
        _dummy.position.set(cx + cosY * 0.55 * cScale, cy + sinY * 0.55 * cScale, 0.58 * cScale + cHop);
        _dummy.rotation.set(0, 0, yaw - Math.PI / 2);
        _dummy.scale.set(0.24 * cScale, 0.36 * cScale, 0.24 * cScale);
        _dummy.updateMatrix();
        chickBeakRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Red tuft on top of chick head
        _dummy.position.set(cx + cosY * 0.04 * cScale, cy + sinY * 0.04 * cScale, 1.06 * cScale + cHop);
        _dummy.rotation.set(cRoll, 0, yaw);
        _dummy.scale.set(0.22 * cScale, 0.14 * cScale, 0.22 * cScale);
        _dummy.updateMatrix();
        chickTuftRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Expressive left & right glossy eyes visible cleanly from the side view!
        const eyeForward = 0.39 * cScale;
        const eyeSide = 0.28 * cScale;
        const eyeZ = 0.72 * cScale + cHop;
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(cScale, cScale, cScale);

        _dummy.position.set(cx + cosY * eyeForward - sinY * eyeSide, cy + sinY * eyeForward + cosY * eyeSide, eyeZ);
        _dummy.updateMatrix();
        chickEyeLRef.current.setMatrixAt(chickCount, _dummy.matrix);

        _dummy.position.set(cx + cosY * eyeForward + sinY * eyeSide, cy + sinY * eyeForward - cosY * eyeSide, eyeZ);
        _dummy.updateMatrix();
        chickEyeRRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Ground contact shadow
        const sScale = (1 - cHop * 0.5) * cScale;
        _dummy.position.set(cx, cy, 0.025);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1.22 * sScale, 1.15 * sScale, 1);
        _dummy.updateMatrix();
        chickShadowRef.current.setMatrixAt(chickCount, _dummy.matrix);

        _chickColor.setHex(chickTint);
        if (chickCount % 2 === 1) _chickColor.offsetHSL(0.01, 0.02, 0.025);
        chickBodyRef.current.setColorAt(chickCount, _chickColor);

        chickCount++;
        nextTargetDist += CHICK_SPACING;
      }

      accDist += segLen;
      prevX = seg.x;
      prevY = seg.y;
    }

    chickBodyRef.current.count = chickCount;
    chickBeakRef.current.count = chickCount;
    chickTuftRef.current.count = chickCount;
    chickEyeLRef.current.count = chickCount;
    chickEyeRRef.current.count = chickCount;
    chickShadowRef.current.count = chickCount;

    chickBodyRef.current.instanceMatrix.needsUpdate = true;
    chickBeakRef.current.instanceMatrix.needsUpdate = true;
    chickTuftRef.current.instanceMatrix.needsUpdate = true;
    chickEyeLRef.current.instanceMatrix.needsUpdate = true;
    chickEyeRRef.current.instanceMatrix.needsUpdate = true;
    chickShadowRef.current.instanceMatrix.needsUpdate = true;
    if (chickBodyRef.current.instanceColor) {
      chickBodyRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Composite Mother Chicken */}
      <group ref={headGroupRef}>
        <mesh position={[0, 0, 0.03]} renderOrder={1}>
          <planeGeometry args={[2.5, 2.1]} />
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.72} />
        </mesh>

        {/* Cute peeking orange feet */}
        <mesh position={[0.05, 0.28, 0.12]} scale={[1.3, 0.7, 0.45]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshStandardMaterial color="#ff9f1c" roughness={0.45} />
        </mesh>
        <mesh position={[0.05, -0.28, 0.12]} scale={[1.3, 0.7, 0.45]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshStandardMaterial color="#ff9f1c" roughness={0.45} />
        </mesh>

        {/* Plump feathered body */}
        <mesh ref={bodyMeshRef} position={[-0.08, 0, 0.78]} castShadow receiveShadow scale={[1.16, 0.94, 0.92]}>
          <sphereGeometry args={[0.8, 20, 16]} />
          <meshStandardMaterial color={color} roughness={0.76} metalness={0.02} />
        </mesh>

        {/* Chest puff */}
        <mesh position={[0.45, 0, 0.76]} castShadow receiveShadow scale={[0.72, 0.78, 0.78]}>
          <sphereGeometry args={[0.56, 14, 12]} />
          <meshStandardMaterial color={color} roughness={0.8} metalness={0.0} />
        </mesh>

        {/* Head */}
        <mesh ref={headMeshRef} position={[0.5, 0, 1.1]} castShadow receiveShadow>
          <sphereGeometry args={[0.52, 18, 16]} />
          <meshStandardMaterial color={color} roughness={0.74} metalness={0.02} />
        </mesh>

        {/* Iconic bright red 3-lobe comb */}
        <mesh position={[0.64, 0, 1.62]} castShadow>
          <sphereGeometry args={[0.2, 12, 10]} />
          <meshStandardMaterial color="#e63946" roughness={0.46} metalness={0.04} />
        </mesh>
        <mesh position={[0.42, 0, 1.68]} castShadow>
          <sphereGeometry args={[0.22, 12, 10]} />
          <meshStandardMaterial color="#e63946" roughness={0.46} metalness={0.04} />
        </mesh>
        <mesh position={[0.2, 0, 1.56]} castShadow>
          <sphereGeometry args={[0.17, 10, 10]} />
          <meshStandardMaterial color="#e63946" roughness={0.46} metalness={0.04} />
        </mesh>

        {/* Golden-orange pointed beak */}
        <mesh position={[1.08, 0, 1.06]} rotation={[0, 0, -Math.PI / 2]} castShadow>
          <coneGeometry args={[0.19, 0.46, 8]} />
          <meshStandardMaterial color="#ff9f1c" roughness={0.34} metalness={0.06} />
        </mesh>

        {/* Red wattle under beak */}
        <mesh position={[0.92, 0, 0.8]} castShadow scale={[0.95, 0.8, 1.28]}>
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color="#d62828" roughness={0.48} metalness={0.04} />
        </mesh>

        {/* Larger expressive glossy eyes + crisp catchlights */}
        <mesh position={[0.82, 0.28, 1.22]}>
          <sphereGeometry args={[0.11, 12, 10]} />
          <meshStandardMaterial color="#1a1a20" roughness={0.1} metalness={0.12} />
        </mesh>
        <mesh position={[0.82, -0.28, 1.22]}>
          <sphereGeometry args={[0.11, 12, 10]} />
          <meshStandardMaterial color="#1a1a20" roughness={0.1} metalness={0.12} />
        </mesh>
        <mesh position={[0.91, 0.3, 1.26]}>
          <sphereGeometry args={[0.042, 6, 6]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.91, -0.3, 1.26]}>
          <sphereGeometry args={[0.042, 6, 6]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>

        {/* Rosy cheeks */}
        <mesh position={[0.76, 0.4, 1.0]} scale={[0.8, 0.52, 0.58]}>
          <sphereGeometry args={[0.15, 8, 8]} />
          <meshStandardMaterial color="#ff8fa3" roughness={0.85} />
        </mesh>
        <mesh position={[0.76, -0.4, 1.0]} scale={[0.8, 0.52, 0.58]}>
          <sphereGeometry args={[0.15, 8, 8]} />
          <meshStandardMaterial color="#ff8fa3" roughness={0.85} />
        </mesh>

        {/* Flapping side wings */}
        <mesh
          ref={leftWingRef}
          position={[-0.1, 0.74, 0.8]}
          rotation={[0.25, 0, -0.1]}
          scale={[0.85, 0.26, 0.58]}
          castShadow
        >
          <sphereGeometry args={[0.6, 12, 10]} />
          <meshStandardMaterial color={color} roughness={0.68} metalness={0.04} />
        </mesh>
        <mesh
          ref={rightWingRef}
          position={[-0.1, -0.74, 0.8]}
          rotation={[-0.25, 0, 0.1]}
          scale={[0.85, 0.26, 0.58]}
          castShadow
        >
          <sphereGeometry args={[0.6, 12, 10]} />
          <meshStandardMaterial color={color} roughness={0.68} metalness={0.04} />
        </mesh>

        {/* Upturned fluffy tail feathers */}
        <mesh position={[-0.9, 0, 1.08]} rotation={[0, -0.6, 0]} scale={[0.38, 0.55, 0.85]} castShadow>
          <sphereGeometry args={[0.45, 10, 8]} />
          <meshStandardMaterial color={color} roughness={0.78} metalness={0.02} />
        </mesh>
        <mesh position={[-0.96, 0.2, 0.98]} rotation={[0.2, -0.5, 0.25]} scale={[0.32, 0.35, 0.65]} castShadow>
          <sphereGeometry args={[0.38, 8, 8]} />
          <meshStandardMaterial color={color} roughness={0.8} metalness={0.02} />
        </mesh>
        <mesh position={[-0.96, -0.2, 0.98]} rotation={[-0.2, -0.5, -0.25]} scale={[0.32, 0.35, 0.65]} castShadow>
          <sphereGeometry args={[0.38, 8, 8]} />
          <meshStandardMaterial color={color} roughness={0.8} metalness={0.02} />
        </mesh>
      </group>

      {/* Arc-length spaced Baby Chicks with expressive eyes */}
      <instancedMesh ref={chickBodyRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} castShadow receiveShadow frustumCulled={false}>
        <sphereGeometry args={[0.52, 14, 12]} />
        <meshStandardMaterial roughness={0.8} metalness={0.0} />
      </instancedMesh>
      <instancedMesh ref={chickBeakRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} castShadow frustumCulled={false}>
        <coneGeometry args={[0.46, 0.92, 6]} />
        <meshStandardMaterial color="#ff9f1c" roughness={0.35} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={chickTuftRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false}>
        <sphereGeometry args={[0.62, 8, 8]} />
        <meshStandardMaterial color="#e63946" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={chickEyeLRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false}>
        <sphereGeometry args={[0.075, 8, 8]} />
        <meshStandardMaterial color="#1a1a20" roughness={0.12} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={chickEyeRRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false}>
        <sphereGeometry args={[0.075, 8, 8]} />
        <meshStandardMaterial color="#1a1a20" roughness={0.12} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={chickShadowRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.55} />
      </instancedMesh>
    </group>
  );
}

function FarmFoods({ shadowTex }: { shadowTex: THREE.CanvasTexture }) {
  const cornRef = useRef<THREE.InstancedMesh>(null);
  const cornLeafRef = useRef<THREE.InstancedMesh>(null);
  const seedRef = useRef<THREE.InstancedMesh>(null);
  const berryRef = useRef<THREE.InstancedMesh>(null);
  const berryLeafRef = useRef<THREE.InstancedMesh>(null);
  const wormSegARef = useRef<THREE.InstancedMesh>(null);
  const wormSegBRef = useRef<THREE.InstancedMesh>(null);
  const wormHeadRef = useRef<THREE.InstancedMesh>(null);
  const wormEyeLRef = useRef<THREE.InstancedMesh>(null);
  const wormEyeRRef = useRef<THREE.InstancedMesh>(null);
  const eggRef = useRef<THREE.InstancedMesh>(null);
  const eggHaloRef = useRef<THREE.InstancedMesh>(null);
  const foodShadowRef = useRef<THREE.InstancedMesh>(null);

  useFrame((state) => {
    const gs = globalGameState.current;
    if (!gs) return;
    if (
      !cornRef.current ||
      !cornLeafRef.current ||
      !seedRef.current ||
      !berryRef.current ||
      !berryLeafRef.current ||
      !wormSegARef.current ||
      !wormSegBRef.current ||
      !wormHeadRef.current ||
      !wormEyeLRef.current ||
      !wormEyeRRef.current ||
      !eggRef.current ||
      !eggHaloRef.current ||
      !foodShadowRef.current
    ) {
      return;
    }

    const t = state.clock.elapsedTime;
    let cIdx = 0;
    let sIdx = 0;
    let bIdx = 0;
    let wIdx = 0;
    let eIdx = 0;
    let shIdx = 0;

    for (const orbId in gs.orbs) {
      if (localCollectedOrbs.has(orbId)) continue;
      const orb = gs.orbs[orbId];
      const kind = orb.kind || 'corn';
      const phase = orb.x * 0.37 + orb.y * 0.53;
      const bob = Math.sin(t * 2.8 + phase) * 0.08;

      if (shIdx < MAX_FOOD_PER_TYPE * 2) {
        _dummy.position.set(orb.x, orb.y, 0.02);
        _dummy.rotation.set(0, 0, 0);
        const sSize = kind === 'golden_egg' ? 1.35 : kind === 'berry' ? 1.15 : kind === 'worm' ? 1.25 : 0.9;
        _dummy.scale.set(sSize, sSize * 0.85, 1);
        _dummy.updateMatrix();
        foodShadowRef.current.setMatrixAt(shIdx++, _dummy.matrix);
      }

      if (kind === 'corn' && cIdx < MAX_FOOD_PER_TYPE) {
        _dummy.position.set(orb.x, orb.y, 0.42 + bob);
        _dummy.rotation.set(0.35, 0.25, t * 0.7 + phase);
        _dummy.scale.set(1.0, 1.4, 1.0);
        _dummy.updateMatrix();
        cornRef.current.setMatrixAt(cIdx, _dummy.matrix);

        _dummy.position.set(orb.x, orb.y, 0.2 + bob);
        _dummy.rotation.set(0, 0, t * 0.7 + phase);
        _dummy.scale.set(1.1, 1.1, 1.05);
        _dummy.updateMatrix();
        cornLeafRef.current.setMatrixAt(cIdx, _dummy.matrix);
        cIdx++;
      } else if (kind === 'seed' && sIdx < MAX_FOOD_PER_TYPE) {
        _dummy.position.set(orb.x, orb.y, 0.22 + bob * 0.5);
        _dummy.rotation.set(0, 0, phase + t * 0.25);
        _dummy.scale.set(1.38, 0.74, 0.58);
        _dummy.updateMatrix();
        seedRef.current.setMatrixAt(sIdx++, _dummy.matrix);
      } else if (kind === 'berry' && bIdx < MAX_FOOD_PER_TYPE) {
        // Upright plump strawberry visible clearly from side angle
        _dummy.position.set(orb.x, orb.y, 0.56 + bob);
        _dummy.rotation.set(Math.PI / 2, t * 0.8 + phase, 0);
        _dummy.scale.set(1.08, 1.12, 1.08);
        _dummy.updateMatrix();
        berryRef.current.setMatrixAt(bIdx, _dummy.matrix);

        _dummy.position.set(orb.x, orb.y, 1.06 + bob);
        _dummy.rotation.set(Math.PI / 2, t * 0.8 + phase, 0);
        _dummy.scale.set(1.15, 0.65, 1.15);
        _dummy.updateMatrix();
        berryLeafRef.current.setMatrixAt(bIdx, _dummy.matrix);
        bIdx++;
      } else if (kind === 'worm' && wIdx < MAX_FOOD_PER_TYPE) {
        // Cute arched 3-part pink worm with lifted head and dot eyes
        const wiggle = Math.sin(t * 6 + phase) * 0.14;
        const heading = phase;
        const cosH = Math.cos(heading);
        const sinH = Math.sin(heading);

        // Tail
        _dummy.position.set(orb.x - cosH * 0.42, orb.y - sinH * 0.42, 0.22);
        _dummy.rotation.set(0, 0, heading);
        _dummy.scale.set(1.05, 0.82, 0.82);
        _dummy.updateMatrix();
        wormSegARef.current.setMatrixAt(wIdx, _dummy.matrix);

        // Arched mid-body
        _dummy.position.set(orb.x + sinH * wiggle * 0.5, orb.y - cosH * wiggle * 0.5, 0.38 + Math.abs(wiggle) * 0.2);
        _dummy.rotation.set(0, 0, heading);
        _dummy.scale.set(1.1, 0.86, 0.9);
        _dummy.updateMatrix();
        wormSegBRef.current.setMatrixAt(wIdx, _dummy.matrix);

        // Lifted cute head
        const hx = orb.x + cosH * 0.38;
        const hy = orb.y + sinH * 0.38;
        const hz = 0.62 + Math.sin(t * 5 + phase) * 0.06;
        _dummy.position.set(hx, hy, hz);
        _dummy.rotation.set(0, 0, heading);
        _dummy.scale.set(1.05, 1.0, 1.05);
        _dummy.updateMatrix();
        wormHeadRef.current.setMatrixAt(wIdx, _dummy.matrix);

        // Tiny dark worm eyes
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.position.set(hx + cosH * 0.22 - sinH * 0.11, hy + sinH * 0.22 + cosH * 0.11, hz + 0.06);
        _dummy.updateMatrix();
        wormEyeLRef.current.setMatrixAt(wIdx, _dummy.matrix);
        _dummy.position.set(hx + cosH * 0.22 + sinH * 0.11, hy + sinH * 0.22 - cosH * 0.11, hz + 0.06);
        _dummy.updateMatrix();
        wormEyeRRef.current.setMatrixAt(wIdx, _dummy.matrix);
        wIdx++;
      } else if (kind === 'golden_egg' && eIdx < MAX_FOOD_PER_TYPE) {
        const ez = 0.86 + Math.sin(t * 3.4 + phase) * 0.22;
        _dummy.position.set(orb.x, orb.y, ez);
        _dummy.rotation.set(0.12 * Math.sin(t * 2 + phase), 0.12 * Math.cos(t * 2 + phase), t * 1.4 + phase);
        _dummy.scale.set(1.05, 1.05, 1.38);
        _dummy.updateMatrix();
        eggRef.current.setMatrixAt(eIdx, _dummy.matrix);

        const pulse = 1.0 + Math.sin(t * 4.2 + phase) * 0.12;
        _dummy.position.set(orb.x, orb.y, ez);
        _dummy.rotation.set(0, 0, t * 0.8);
        _dummy.scale.set(1.35 * pulse, 1.35 * pulse, 1.35 * pulse);
        _dummy.updateMatrix();
        eggHaloRef.current.setMatrixAt(eIdx, _dummy.matrix);
        eIdx++;
      }
    }

    cornRef.current.count = cIdx;
    cornLeafRef.current.count = cIdx;
    seedRef.current.count = sIdx;
    berryRef.current.count = bIdx;
    berryLeafRef.current.count = bIdx;
    wormSegARef.current.count = wIdx;
    wormSegBRef.current.count = wIdx;
    wormHeadRef.current.count = wIdx;
    wormEyeLRef.current.count = wIdx;
    wormEyeRRef.current.count = wIdx;
    eggRef.current.count = eIdx;
    eggHaloRef.current.count = eIdx;
    foodShadowRef.current.count = shIdx;

    cornRef.current.instanceMatrix.needsUpdate = true;
    cornLeafRef.current.instanceMatrix.needsUpdate = true;
    seedRef.current.instanceMatrix.needsUpdate = true;
    berryRef.current.instanceMatrix.needsUpdate = true;
    berryLeafRef.current.instanceMatrix.needsUpdate = true;
    wormSegARef.current.instanceMatrix.needsUpdate = true;
    wormSegBRef.current.instanceMatrix.needsUpdate = true;
    wormHeadRef.current.instanceMatrix.needsUpdate = true;
    wormEyeLRef.current.instanceMatrix.needsUpdate = true;
    wormEyeRRef.current.instanceMatrix.needsUpdate = true;
    eggRef.current.instanceMatrix.needsUpdate = true;
    eggHaloRef.current.instanceMatrix.needsUpdate = true;
    foodShadowRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={foodShadowRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE * 2]} frustumCulled={false} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.45} />
      </instancedMesh>

      {/* Golden Corn (+1) */}
      <instancedMesh ref={cornRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.25, 0.3, 0.65, 10]} />
        <meshStandardMaterial color="#ffca28" roughness={0.44} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={cornLeafRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} frustumCulled={false}>
        <coneGeometry args={[0.36, 0.34, 6]} />
        <meshStandardMaterial color="#4f9d3a" roughness={0.78} metalness={0.0} />
      </instancedMesh>

      {/* Sunflower Seed (+1) */}
      <instancedMesh ref={seedRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.32, 10, 8]} />
        <meshStandardMaterial color="#4a3222" roughness={0.52} metalness={0.08} />
      </instancedMesh>

      {/* Upright Juicy Strawberry (+2) */}
      <instancedMesh ref={berryRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.48, 0.14, 0.92, 12]} />
        <meshStandardMaterial color="#e63946" roughness={0.34} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={berryLeafRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} frustumCulled={false}>
        <coneGeometry args={[0.46, 0.28, 6]} />
        <meshStandardMaterial color="#2f9e44" roughness={0.76} metalness={0.0} />
      </instancedMesh>

      {/* Wiggly Garden Worm (+3) with lifted head & eyes */}
      <instancedMesh ref={wormSegARef} args={[undefined, undefined, MAX_FOOD_PER_FLOCK_SAFE]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.27, 10, 8]} />
        <meshStandardMaterial color="#f472b6" roughness={0.34} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={wormSegBRef} args={[undefined, undefined, MAX_FOOD_PER_FLOCK_SAFE]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.29, 10, 8]} />
        <meshStandardMaterial color="#fb7185" roughness={0.34} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={wormHeadRef} args={[undefined, undefined, MAX_FOOD_PER_FLOCK_SAFE]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.28, 12, 10]} />
        <meshStandardMaterial color="#f9a8d4" roughness={0.3} metalness={0.04} />
      </instancedMesh>
      <instancedMesh ref={wormEyeLRef} args={[undefined, undefined, MAX_FOOD_PER_FLOCK_SAFE]} frustumCulled={false}>
        <sphereGeometry args={[0.055, 6, 6]} />
        <meshStandardMaterial color="#1a1a20" roughness={0.12} />
      </instancedMesh>
      <instancedMesh ref={wormEyeRRef} args={[undefined, undefined, MAX_FOOD_PER_FLOCK_SAFE]} frustumCulled={false}>
        <sphereGeometry args={[0.055, 6, 6]} />
        <meshStandardMaterial color="#1a1a20" roughness={0.12} />
      </instancedMesh>

      {/* Rare Glowing Golden Egg (+5) */}
      <instancedMesh ref={eggRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.52, 16, 14]} />
        <meshStandardMaterial color="#ffd166" roughness={0.15} metalness={0.88} emissive="#f59e0b" emissiveIntensity={0.35} />
      </instancedMesh>
      <instancedMesh ref={eggHaloRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} frustumCulled={false}>
        <sphereGeometry args={[0.62, 12, 10]} />
        <meshBasicMaterial color="#fde68a" transparent opacity={0.28} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}

const MAX_FOOD_PER_FLOCK_SAFE = MAX_FOOD_PER_TYPE;

export function GameScene() {
  const { gameState, playerId, sendPlayerState, sendCollectOrb } = useGameStore();
  const { camera, size } = useThree();
  const inputs = useRef({ left: false, right: false, boost: false });
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const [lightTarget] = useState(() => new THREE.Object3D());

  const shadowTex = useMemo(() => createContactShadowTexture(), []);
  const popupTextures = useMemo(
    () => ({
      1: createPopupTexture('+1', '#fffdf2'),
      2: createPopupTexture('+2', '#ffe066'),
      3: createPopupTexture('+3', '#fda4af'),
      5: createPopupTexture('+5', '#fbbf24'),
    }),
    []
  );

  useEffect(() => {
    return () => {
      shadowTex.dispose();
      Object.values(popupTextures).forEach((tex) => tex.dispose());
    };
  }, [shadowTex, popupTextures]);

  // Pooled floating +1/+2/+3/+5 score sprites (zero React re-renders!)
  const popupRefs = useRef<(THREE.Sprite | null)[]>([]);
  const popupsData = useRef<ScorePopup[]>(
    Array.from({ length: MAX_POPUPS }, () => ({ active: false, x: 0, y: 0, z: 0, age: 0, value: 1 }))
  );
  const nextPopupIdx = useRef(0);

  const spawnPopup = (x: number, y: number, value: number) => {
    const slot = popupsData.current[nextPopupIdx.current];
    const sprite = popupRefs.current[nextPopupIdx.current];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = 1.6;
    slot.age = 0;
    slot.value = value;
    if (sprite) {
      const texKey = value >= 5 ? 5 : value >= 3 ? 3 : value >= 2 ? 2 : 1;
      sprite.material.map = popupTextures[texKey];
      sprite.material.needsUpdate = true;
      sprite.visible = true;
    }
    nextPopupIdx.current = (nextPopupIdx.current + 1) % MAX_POPUPS;
  };

  // Ensure Z is always up for crisp level horizon in tilted 3/4 side view
  useEffect(() => {
    camera.up.set(0, 0, 1);
  }, [camera]);

  const localPlayerRef = useRef<{
    active: boolean;
    segments: { x: number; y: number }[];
    score: number;
    currentAngle: number;
    isBoosting: boolean;
    lastSendTime: number;
  }>({
    active: false,
    segments: [],
    score: 10,
    currentAngle: 0,
    isBoosting: false,
    lastSendTime: 0,
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if ((e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') && !inputs.current.left) {
        inputs.current.left = true;
      }
      if ((e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') && !inputs.current.right) {
        inputs.current.right = true;
      }
      if ((e.key === ' ' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') && !inputs.current.boost) {
        inputs.current.boost = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if ((e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') && inputs.current.left) {
        inputs.current.left = false;
      }
      if ((e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') && inputs.current.right) {
        inputs.current.right = false;
      }
      if ((e.key === ' ' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') && inputs.current.boost) {
        inputs.current.boost = false;
      }
    };

    const handleBlur = () => {
      inputs.current = { left: false, right: false, boost: false };
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const gs = globalGameState.current;

    // Advance floating score popups smoothly
    for (let i = 0; i < MAX_POPUPS; i++) {
      const p = popupsData.current[i];
      const sprite = popupRefs.current[i];
      if (!sprite) continue;
      if (!p.active) {
        sprite.visible = false;
        continue;
      }
      p.age += dt;
      if (p.age >= 0.78) {
        p.active = false;
        sprite.visible = false;
        continue;
      }
      const progress = p.age / 0.78;
      sprite.position.set(p.x, p.y, p.z + progress * 2.2);
      const popScale = progress < 0.2 ? 0.65 + (progress / 0.2) * 0.55 : 1.2 - (progress - 0.2) * 0.15;
      sprite.scale.set(2.0 * popScale, 1.0 * popScale, 1);
      sprite.material.opacity = progress < 0.55 ? 1 : Math.max(0, 1 - (progress - 0.55) / 0.45);
    }

    if (!gs) return;

    const serverPlayer = playerId ? gs.players[playerId] : undefined;
    if (playerId && serverPlayer && serverPlayer.state === 'alive') {
      if (!localPlayerRef.current.active && serverPlayer.segments.length > 0) {
        localPlayerRef.current.active = true;
        localPlayerRef.current.segments = [...serverPlayer.segments];
        localPlayerRef.current.score = serverPlayer.score;
        localPlayerRef.current.currentAngle = serverPlayer.currentAngle;
      }

      if (!localPlayerRef.current.active || localPlayerRef.current.segments.length === 0) return;

      // Local movement logic (keyboard + finger touch steering)
      if (inputs.current.left || inputs.current.right) {
        if (inputs.current.left) localPlayerRef.current.currentAngle += TURN_SPEED * dt;
        if (inputs.current.right) localPlayerRef.current.currentAngle -= TURN_SPEED * dt;
      } else if (mobileInput.targetAngle !== null) {
        let diff = mobileInput.targetAngle - localPlayerRef.current.currentAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = TURN_SPEED * dt;
        if (Math.abs(diff) <= maxTurn) {
          localPlayerRef.current.currentAngle = mobileInput.targetAngle;
        } else {
          localPlayerRef.current.currentAngle += Math.sign(diff) * maxTurn;
        }
      }

      localPlayerRef.current.isBoosting =
        (inputs.current.boost || mobileInput.boost) && localPlayerRef.current.score > 10;
      const speed = localPlayerRef.current.isBoosting ? BOOST_SPEED : BASE_SPEED;

      const head = { ...localPlayerRef.current.segments[0] };
      head.x += Math.cos(localPlayerRef.current.currentAngle) * speed * dt;
      head.y += Math.sin(localPlayerRef.current.currentAngle) * speed * dt;

      const boundary = WORLD_SIZE / 2 - 1.2;
      if (head.x < -boundary) head.x = -boundary;
      if (head.x > boundary) head.x = boundary;
      if (head.y < -boundary) head.y = -boundary;
      if (head.y > boundary) head.y = boundary;

      localPlayerRef.current.segments.unshift(head);

      if (localPlayerRef.current.isBoosting) {
        localPlayerRef.current.score -= 2 * dt;
        if (localPlayerRef.current.score <= 10) {
          localPlayerRef.current.isBoosting = false;
          localPlayerRef.current.score = 10;
        }
      }

      const targetLength = Math.floor(localPlayerRef.current.score);
      while (localPlayerRef.current.segments.length > targetLength) {
        localPlayerRef.current.segments.pop();
      }

      // Check food collisions & trigger floating +1/+2/+3/+5 popups
      for (const orbId in gs.orbs) {
        if (localCollectedOrbs.has(orbId)) continue;
        const orb = gs.orbs[orbId];
        const dx = head.x - orb.x;
        const dy = head.y - orb.y;
        const pickupSq = orb.kind === 'golden_egg' ? 5.4 : 4.3;
        if (dx * dx + dy * dy < pickupSq) {
          localPlayerRef.current.score += orb.value;
          spawnPopup(orb.x, orb.y, orb.value);
          localCollectedOrbs.add(orbId);
          delete gs.orbs[orbId];
          sendCollectOrb(orbId);
        }
      }

      if (Math.random() < 0.05) {
        for (const id of localCollectedOrbs) {
          if (!gs.orbs[id]) localCollectedOrbs.delete(id);
        }
      }

      // Collisions against other chicken flocks
      let collided = false;
      for (const otherId in gs.players) {
        if (otherId === playerId) continue;
        const other = gs.players[otherId];
        if (other.state !== 'alive') continue;
        for (const seg of other.segments) {
          const dx = head.x - seg.x;
          const dy = head.y - seg.y;
          if (dx * dx + dy * dy < 2.25) {
            collided = true;
            break;
          }
        }
        if (collided) break;
      }

      if (collided) {
        localPlayerRef.current.active = false;
        resetMobileInput();
        sendPlayerState({
          segments: localPlayerRef.current.segments,
          score: localPlayerRef.current.score,
          currentAngle: localPlayerRef.current.currentAngle,
          isBoosting: localPlayerRef.current.isBoosting,
          state: 'dead',
        });
        return;
      }

      gs.players[playerId].segments = [...localPlayerRef.current.segments];
      gs.players[playerId].score = localPlayerRef.current.score;
      gs.players[playerId].currentAngle = localPlayerRef.current.currentAngle;
      gs.players[playerId].isBoosting = localPlayerRef.current.isBoosting;

      const now = Date.now();
      if (now - localPlayerRef.current.lastSendTime > 50) {
        sendPlayerState({
          segments: localPlayerRef.current.segments,
          score: localPlayerRef.current.score,
          currentAngle: localPlayerRef.current.currentAngle,
          isBoosting: localPlayerRef.current.isBoosting,
          state: 'alive',
        });
        localPlayerRef.current.lastSendTime = now;
      }

      // Low 3/4 tilted side-front camera so players see chickens in 3D profile + fence/hills/sky horizon!
      const portraitScale =
        size.width < size.height
          ? Math.min(1.55, (size.height / Math.max(1, size.width)) * 0.78)
          : 1;
      const growth = Math.min(11, Math.max(0, (localPlayerRef.current.score - 10) * 0.14));
      const camBackY = (17.5 + growth * 1.15) * portraitScale;
      const camHeightZ = (8.8 + growth * 0.42) * portraitScale;

      const desiredX = head.x;
      const desiredY = head.y - camBackY;
      const desiredZ = camHeightZ;

      const followAlpha = 1 - Math.exp(-9 * dt);
      camera.position.x += (desiredX - camera.position.x) * followAlpha;
      camera.position.y += (desiredY - camera.position.y) * followAlpha;
      camera.position.z += (desiredZ - camera.position.z) * (1 - Math.exp(-4 * dt));

      _camTarget.set(camera.position.x, camera.position.y + camBackY + 3.2, 1.0);
      camera.up.set(0, 0, 1);
      camera.lookAt(_camTarget);

      if (lightRef.current) {
        lightRef.current.position.set(head.x - 14, head.y - 18, 30);
        lightTarget.position.set(head.x, head.y, 0);
      }
    } else {
      localPlayerRef.current.active = false;
      resetMobileInput();

      // Scenic low side-view meadow sweep behind the Welcome / Respawn screen
      const t = state.clock.elapsedTime;
      const focusX = Math.cos(t * 0.14) * 14;
      const focusY = 48 + Math.sin(t * 0.1) * 10;
      const desiredX = focusX;
      const desiredY = focusY - 19;
      const desiredZ = 8.4;

      const alpha = 1 - Math.exp(-1.5 * dt);
      camera.position.x += (desiredX - camera.position.x) * alpha;
      camera.position.y += (desiredY - camera.position.y) * alpha;
      camera.position.z += (desiredZ - camera.position.z) * alpha;

      _camTarget.set(camera.position.x, camera.position.y + 24, 1.6);
      camera.up.set(0, 0, 1);
      camera.lookAt(_camTarget);

      if (lightRef.current) {
        lightRef.current.position.set(focusX - 14, focusY - 18, 30);
        lightTarget.position.set(focusX, focusY, 0);
      }
    }
  });

  return (
    <>
      <EnvironmentRig />

      {/* Bright sunny outdoor lighting rig */}
      <hemisphereLight args={['#c8f0ff', '#4b8234', 1.05]} />
      <directionalLight
        ref={lightRef}
        target={lightTarget}
        castShadow
        color="#fff6dc"
        intensity={2.05}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-near={1}
        shadow-camera-far={100}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[22, 18, 18]} color="#d8f4ff" intensity={0.45} />
      <primitive object={lightTarget} />

      <FarmEnvironment />
      <FarmFoods shadowTex={shadowTex} />

      {/* Floating +1/+2/+3/+5 score popup pool */}
      {Array.from({ length: MAX_POPUPS }).map((_, idx) => (
        <sprite
          key={idx}
          ref={(el) => {
            popupRefs.current[idx] = el;
          }}
          visible={false}
          renderOrder={10}
        >
          <spriteMaterial transparent depthTest={false} />
        </sprite>
      ))}

      {gameState &&
        Object.values(gameState.players).map((player) => {
          if (player.state !== 'alive' || player.segments.length === 0) return null;
          return (
            <ChickenFlock
              key={player.id}
              playerId={player.id}
              color={player.color}
              isLocal={player.id === playerId}
              shadowTex={shadowTex}
            />
          );
        })}
    </>
  );
}
