/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGameStore, globalGameState, mobileInput, resetMobileInput, tutorialSignals } from '../store/gameStore';
import { GAME_CONFIG, getChickCount, canFlockBoost } from '../shared/config';
import { WORLD_SIZE, TURN_SPEED, BOOST_SPEED, BASE_SPEED, type DeathReason } from '../shared/types';
import * as THREE from 'three';
import { EnvironmentRig, FarmEnvironment } from './FarmEnvironment';
import { createContactShadowTexture, createScarfTexture } from '../game/farmTextures';
import {
  createPlumpBodyGeometry,
  createWingGeometry,
  createStrawberryGeometry,
  createEggGeometry,
  createCornCobGeometry,
  createBeakHalfGeometry,
} from '../game/chickenGeometry';
import { farmAudio } from '../game/audio';

const localCollectedOrbs = new Set<string>();
const CHICK_SPACING = GAME_CONFIG.flock.chickVisualSpacing;
const MAX_CHICKS_PER_FLOCK = GAME_CONFIG.flock.maxRenderedChicks;
const MAX_FOOD_PER_TYPE = 500;
const MAX_POPUPS = 16;
const MAX_DUST_PUFFS = 28;

// Exact toy-box chicken palette from design spec
const HEN_GOLD = '#FFD23F';
const HEN_CHEST = '#FFE074';
const CHICK_YELLOW = '#FFEC8A';
const CHICK_YELLOW_ALT = '#FFE169';
const CHICK_PINK = '#FFC0D3';
const COMB_RED = '#E63946';
const BEAK_ORANGE = '#FF8C1A';
const CHEEK_PINK = '#FF8FAB';

const _dummy = new THREE.Object3D();
const _chickColor = new THREE.Color();
const _camTarget = new THREE.Vector3();

type ScorePopup = {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  value: number;
};

type DustPuff = {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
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
  ctx.strokeStyle = 'rgba(60, 36, 21, 0.9)';
  ctx.strokeText(label, 64, 34);
  ctx.fillStyle = fill;
  ctx.fillText(label, 64, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface SharedGeometries {
  henBody: THREE.LatheGeometry;
  chickBody: THREE.LatheGeometry;
  wing: THREE.ExtrudeGeometry;
  beakHalf: THREE.ConeGeometry;
  strawberry: THREE.LatheGeometry;
  egg: THREE.LatheGeometry;
  corn: THREE.LatheGeometry;
}

function ChickenFlock({
  playerId,
  color,
  isLocal,
  shadowTex,
  geos,
  peckTriggerRef,
}: {
  playerId: string;
  color: string;
  isLocal: boolean;
  shadowTex: THREE.CanvasTexture;
  geos: SharedGeometries;
  peckTriggerRef?: React.MutableRefObject<number>;
}) {
  const headGroupRef = useRef<THREE.Group>(null);
  const headRigRef = useRef<THREE.Group>(null);
  const beakLowerRef = useRef<THREE.Mesh>(null);
  const leftWingRef = useRef<THREE.Mesh>(null);
  const rightWingRef = useRef<THREE.Mesh>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const scarfTailARef = useRef<THREE.Mesh>(null);
  const scarfTailBRef = useRef<THREE.Mesh>(null);
  const shieldBubbleRef = useRef<THREE.Mesh>(null);
  const shieldRingRef = useRef<THREE.Mesh>(null);

  const chickBodyRef = useRef<THREE.InstancedMesh>(null);
  const chickBeakRef = useRef<THREE.InstancedMesh>(null);
  const chickTuftRef = useRef<THREE.InstancedMesh>(null);
  const chickEyeLRef = useRef<THREE.InstancedMesh>(null);
  const chickEyeRRef = useRef<THREE.InstancedMesh>(null);
  const chickShineLRef = useRef<THREE.InstancedMesh>(null);
  const chickShineRRef = useRef<THREE.InstancedMesh>(null);
  const chickWingLRef = useRef<THREE.InstancedMesh>(null);
  const chickWingRRef = useRef<THREE.InstancedMesh>(null);
  const chickFeetRef = useRef<THREE.InstancedMesh>(null);
  const chickCollarRef = useRef<THREE.InstancedMesh>(null);
  const chickShadowRef = useRef<THREE.InstancedMesh>(null);

  const currentPositions = useRef<{ x: number; y: number }[]>([]);
  const smoothedAngle = useRef<number>(0);

  // Player-colored checkered scarf texture (classic red+white for first player!)
  const scarfTex = useMemo(() => createScarfTexture(color || '#e63946'), [color]);
  useEffect(() => {
    return () => {
      scarfTex.dispose();
    };
  }, [scarfTex]);

  useFrame((state, delta) => {
    if (
      !headGroupRef.current ||
      !chickBodyRef.current ||
      !chickBeakRef.current ||
      !chickTuftRef.current ||
      !chickEyeLRef.current ||
      !chickEyeRRef.current ||
      !chickShineLRef.current ||
      !chickShineRRef.current ||
      !chickWingLRef.current ||
      !chickWingRRef.current ||
      !chickFeetRef.current ||
      !chickCollarRef.current ||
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
      chickShineLRef.current.count = 0;
      chickShineRRef.current.count = 0;
      chickWingLRef.current.count = 0;
      chickWingRRef.current.count = 0;
      chickFeetRef.current.count = 0;
      chickCollarRef.current.count = 0;
      chickShadowRef.current.count = 0;
      return;
    }

    headGroupRef.current.visible = true;
    const count = player.segments.length;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const boostFactor = player.isBoosting ? 1.9 : 1.0;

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

    const headPos = currentPositions.current[0];
    const targetAngle = player.currentAngle;
    let angleDiff = targetAngle - smoothedAngle.current;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    smoothedAngle.current += angleDiff * (isLocal ? 1 : Math.min(1, 18 * dt));

    // Cheerful waddle, vertical bounce, leg stride, wing flap & scarf flutter
    const walkPhase = t * 11.5 * boostFactor;
    const waddle = Math.sin(walkPhase) * (player.isBoosting ? 0.14 : 0.085);
    const hopZ = Math.abs(Math.sin(walkPhase)) * (player.isBoosting ? 0.28 : 0.14);

    headGroupRef.current.position.set(headPos.x, headPos.y, hopZ);
    headGroupRef.current.rotation.set(waddle, player.isBoosting ? 0.09 : 0, smoothedAngle.current);

    // Peck dip animation when eating food
    let peckPitch = 0;
    let beakOpen = 0;
    if (isLocal && peckTriggerRef && peckTriggerRef.current > 0) {
      peckTriggerRef.current = Math.max(0, peckTriggerRef.current - dt * 5.2);
      const pulse = Math.sin(peckTriggerRef.current * Math.PI);
      peckPitch = pulse * 0.34;
      beakOpen = pulse * 0.42;
    }
    if (headRigRef.current) {
      headRigRef.current.rotation.y = peckPitch;
    }
    if (beakLowerRef.current) {
      beakLowerRef.current.rotation.y = beakOpen + (player.isBoosting ? 0.12 : 0);
    }

    if (leftWingRef.current && rightWingRef.current) {
      const flap = Math.sin(t * (player.isBoosting ? 26 : 10)) * (player.isBoosting ? 0.65 : 0.18);
      leftWingRef.current.rotation.x = 0.28 + flap;
      rightWingRef.current.rotation.x = -0.28 - flap;
    }

    if (leftLegRef.current && rightLegRef.current) {
      const stride = Math.sin(walkPhase) * (player.isBoosting ? 0.68 : 0.44);
      leftLegRef.current.rotation.y = stride;
      rightLegRef.current.rotation.y = -stride;
    }

    if (scarfTailARef.current && scarfTailBRef.current) {
      const wave = Math.sin(t * (player.isBoosting ? 18 : 9));
      scarfTailARef.current.rotation.y = 0.42 + wave * (player.isBoosting ? 0.28 : 0.14);
      scarfTailARef.current.rotation.z = 0.2 + wave * 0.1;
      scarfTailBRef.current.rotation.y = 0.56 - wave * (player.isBoosting ? 0.24 : 0.12);
      scarfTailBRef.current.rotation.z = -0.22 - wave * 0.1;
    }

    // 5-second spawn invulnerability shield visual (soft pulse + faster blink in final 1.5s)
    const invulnRemainingMs = (player.invulnerableUntil || 0) - gs.serverTime;
    const isShielded = invulnRemainingMs > 0;
    if (shieldBubbleRef.current) {
      shieldBubbleRef.current.visible = isShielded;
      if (isShielded) {
        const isWarning = invulnRemainingMs < GAME_CONFIG.onboarding.invulnerableWarnMs;
        const pulseSpeed = isWarning ? 20 : 6;
        const pulse = Math.sin(t * pulseSpeed) * 0.5 + 0.5;
        const s = 1.0 + Math.sin(t * 5) * 0.05;
        shieldBubbleRef.current.scale.set(s, s, s);
        const mat = shieldBubbleRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = isWarning ? 0.14 + pulse * 0.34 : 0.22 + pulse * 0.14;
      }
    }
    if (shieldRingRef.current) {
      shieldRingRef.current.visible = isShielded;
      if (isShielded) {
        const isWarning = invulnRemainingMs < GAME_CONFIG.onboarding.invulnerableWarnMs;
        const pulse = Math.sin(t * (isWarning ? 20 : 6)) * 0.5 + 0.5;
        const rs = 1.0 + Math.sin(t * 4.5) * 0.08;
        shieldRingRef.current.scale.set(rs, rs, 1);
        const mat = shieldRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = isWarning ? 0.28 + pulse * 0.55 : 0.45 + pulse * 0.28;
      }
    }

    // Arc-length spaced detailed Baby Chicks (pastel yellow + interleaved pastel pink!)
    let chickCount = 0;
    const maxChicks = Math.min(MAX_CHICKS_PER_FLOCK, getChickCount(player.score));
    let nextTargetDist = 1.48;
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

        const phase = t * 10 * boostFactor - chickCount * 0.8;
        const cHop = Math.abs(Math.sin(phase)) * (player.isBoosting ? 0.34 : 0.19);
        const cRoll = Math.sin(phase) * 0.11;
        const cFlap = Math.sin(t * (player.isBoosting ? 24 : 11) - chickCount) * (player.isBoosting ? 0.55 : 0.18);
        const cScale = 0.94 + ((chickCount % 3) - 1) * 0.04;

        // Sculpted plump body
        _dummy.position.set(cx, cy, 0.56 * cScale + cHop);
        _dummy.rotation.set(cRoll, 0, yaw);
        _dummy.scale.set(cScale, cScale, cScale);
        _dummy.updateMatrix();
        chickBodyRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Player-colored ribbon collar around each chick so flocks read instantly in multiplayer
        _dummy.position.set(cx + cosY * 0.05 * cScale, cy + sinY * 0.05 * cScale, 0.38 * cScale + cHop);
        _dummy.rotation.set(0, 0, yaw);
        _dummy.scale.set(cScale, cScale, cScale * 0.72);
        _dummy.updateMatrix();
        chickCollarRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Orange 3D beak facing forward (+X)
        _dummy.position.set(cx + cosY * 0.49 * cScale, cy + sinY * 0.49 * cScale, 0.62 * cScale + cHop);
        _dummy.rotation.set(cRoll, 0, yaw);
        _dummy.scale.set(0.62 * cScale, 0.62 * cScale, 0.68 * cScale);
        _dummy.updateMatrix();
        chickBeakRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Cute small red-coral comb tuft
        _dummy.position.set(cx + cosY * 0.04 * cScale, cy + sinY * 0.04 * cScale, 1.04 * cScale + cHop);
        _dummy.rotation.set(cRoll, 0, yaw);
        _dummy.scale.set(0.18 * cScale, 0.12 * cScale, 0.19 * cScale);
        _dummy.updateMatrix();
        chickTuftRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Expressive glossy eyes + white catchlights
        const eyeF = 0.36 * cScale;
        const eyeS = 0.25 * cScale;
        const eyeZ = 0.74 * cScale + cHop;
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(cScale, cScale, cScale);

        _dummy.position.set(cx + cosY * eyeF - sinY * eyeS, cy + sinY * eyeF + cosY * eyeS, eyeZ);
        _dummy.updateMatrix();
        chickEyeLRef.current.setMatrixAt(chickCount, _dummy.matrix);

        _dummy.position.set(cx + cosY * eyeF + sinY * eyeS, cy + sinY * eyeF - cosY * eyeS, eyeZ);
        _dummy.updateMatrix();
        chickEyeRRef.current.setMatrixAt(chickCount, _dummy.matrix);

        const shF = 0.42 * cScale;
        const shS = 0.26 * cScale;
        const shZ = 0.77 * cScale + cHop;
        _dummy.position.set(cx + cosY * shF - sinY * shS, cy + sinY * shF + cosY * shS, shZ);
        _dummy.updateMatrix();
        chickShineLRef.current.setMatrixAt(chickCount, _dummy.matrix);

        _dummy.position.set(cx + cosY * shF + sinY * shS, cy + sinY * shF - cosY * shS, shZ);
        _dummy.updateMatrix();
        chickShineRRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Little flapping side wings
        const wSide = 0.43 * cScale;
        const wZ = 0.56 * cScale + cHop;
        _dummy.position.set(cx - sinY * wSide, cy + cosY * wSide, wZ);
        _dummy.rotation.set(0.32 + cFlap, 0, yaw);
        _dummy.scale.set(0.45 * cScale, 0.45 * cScale, 0.45 * cScale);
        _dummy.updateMatrix();
        chickWingLRef.current.setMatrixAt(chickCount, _dummy.matrix);

        _dummy.position.set(cx + sinY * wSide, cy - cosY * wSide, wZ);
        _dummy.rotation.set(-0.32 - cFlap, 0, yaw);
        _dummy.updateMatrix();
        chickWingRRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Tiny peeking orange feet
        _dummy.position.set(cx + cosY * 0.08 * cScale, cy + sinY * 0.08 * cScale, 0.14 * cScale + cHop * 0.4);
        _dummy.rotation.set(0, 0, yaw);
        _dummy.scale.set(0.95 * cScale, 1.0 * cScale, 0.85 * cScale);
        _dummy.updateMatrix();
        chickFeetRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Ground contact shadow
        const sScale = (1 - cHop * 0.48) * cScale;
        _dummy.position.set(cx, cy, 0.025);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1.2 * sScale, 1.15 * sScale, 1);
        _dummy.updateMatrix();
        chickShadowRef.current.setMatrixAt(chickCount, _dummy.matrix);

        // Pale butter-yellow chicks interleaved with adorable pastel pink chicks!
        if (chickCount % 4 === 2) {
          _chickColor.set(CHICK_PINK);
        } else {
          _chickColor.set(chickCount % 2 === 0 ? CHICK_YELLOW : CHICK_YELLOW_ALT);
        }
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
    chickShineLRef.current.count = chickCount;
    chickShineRRef.current.count = chickCount;
    chickWingLRef.current.count = chickCount;
    chickWingRRef.current.count = chickCount;
    chickFeetRef.current.count = chickCount;
    chickCollarRef.current.count = chickCount;
    chickShadowRef.current.count = chickCount;

    chickBodyRef.current.instanceMatrix.needsUpdate = true;
    chickBeakRef.current.instanceMatrix.needsUpdate = true;
    chickTuftRef.current.instanceMatrix.needsUpdate = true;
    chickEyeLRef.current.instanceMatrix.needsUpdate = true;
    chickEyeRRef.current.instanceMatrix.needsUpdate = true;
    chickShineLRef.current.instanceMatrix.needsUpdate = true;
    chickShineRRef.current.instanceMatrix.needsUpdate = true;
    chickWingLRef.current.instanceMatrix.needsUpdate = true;
    chickWingRRef.current.instanceMatrix.needsUpdate = true;
    chickFeetRef.current.instanceMatrix.needsUpdate = true;
    chickCollarRef.current.instanceMatrix.needsUpdate = true;
    chickShadowRef.current.instanceMatrix.needsUpdate = true;
    if (chickBodyRef.current.instanceColor) {
      chickBodyRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Detailed Toy-Box Mother Chicken (#FFD23F + Checkered Scarf + Articulated Legs/Wings/Beak) */}
      <group ref={headGroupRef}>
        <mesh position={[0, 0, 0.03]} renderOrder={1}>
          <planeGeometry args={[2.7, 2.3]} />
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.78} />
        </mesh>

        {/* 5-second spawn protection ring & golden bubble */}
        <mesh ref={shieldRingRef} position={[0, 0, 0.06]} visible={false} renderOrder={2}>
          <ringGeometry args={[1.38, 1.66, 32]} />
          <meshBasicMaterial color="#fef08a" transparent opacity={0.6} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={shieldBubbleRef} position={[0.08, 0, 1.08]} visible={false} renderOrder={6}>
          <sphereGeometry args={[1.55, 22, 16]} />
          <meshBasicMaterial color="#fef9c3" transparent opacity={0.28} depthWrite={false} />
        </mesh>

        {/* Articulated orange legs & 3-toed feet */}
        <group ref={leftLegRef} position={[0.04, 0.34, 0.34]}>
          <mesh position={[0, 0, -0.14]} castShadow>
            <cylinderGeometry args={[0.065, 0.065, 0.3, 8]} />
            <meshStandardMaterial color={BEAK_ORANGE} roughness={0.42} />
          </mesh>
          <mesh position={[0.11, 0, -0.26]} scale={[1.3, 0.65, 0.45]} castShadow>
            <sphereGeometry args={[0.13, 8, 8]} />
            <meshStandardMaterial color={BEAK_ORANGE} roughness={0.42} />
          </mesh>
          <mesh position={[0.09, 0.1, -0.26]} rotation={[0, 0, 0.45]} scale={[1.1, 0.55, 0.4]} castShadow>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshStandardMaterial color={BEAK_ORANGE} roughness={0.42} />
          </mesh>
          <mesh position={[0.09, -0.1, -0.26]} rotation={[0, 0, -0.45]} scale={[1.1, 0.55, 0.4]} castShadow>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshStandardMaterial color={BEAK_ORANGE} roughness={0.42} />
          </mesh>
        </group>

        <group ref={rightLegRef} position={[0.04, -0.34, 0.34]}>
          <mesh position={[0, 0, -0.14]} castShadow>
            <cylinderGeometry args={[0.065, 0.065, 0.3, 8]} />
            <meshStandardMaterial color={BEAK_ORANGE} roughness={0.42} />
          </mesh>
          <mesh position={[0.11, 0, -0.26]} scale={[1.3, 0.65, 0.45]} castShadow>
            <sphereGeometry args={[0.13, 8, 8]} />
            <meshStandardMaterial color={BEAK_ORANGE} roughness={0.42} />
          </mesh>
          <mesh position={[0.09, 0.1, -0.26]} rotation={[0, 0, 0.45]} scale={[1.1, 0.55, 0.4]} castShadow>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshStandardMaterial color={BEAK_ORANGE} roughness={0.42} />
          </mesh>
          <mesh position={[0.09, -0.1, -0.26]} rotation={[0, 0, -0.45]} scale={[1.1, 0.55, 0.4]} castShadow>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshStandardMaterial color={BEAK_ORANGE} roughness={0.42} />
          </mesh>
        </group>

        {/* Sculpted plump golden-yellow pear body */}
        <mesh geometry={geos.henBody} position={[-0.08, 0, 0.92]} castShadow receiveShadow scale={[1.12, 0.98, 1.0]}>
          <meshStandardMaterial color={HEN_GOLD} roughness={0.48} metalness={0.02} />
        </mesh>

        {/* Cozy lighter yellow breast tuft */}
        <mesh position={[0.42, 0, 0.86]} castShadow scale={[0.72, 0.78, 0.78]}>
          <sphereGeometry args={[0.52, 16, 12]} />
          <meshStandardMaterial color={HEN_CHEST} roughness={0.52} metalness={0.0} />
        </mesh>

        {/* Signature Checkered Scarf (player color + crisp white!) */}
        <group position={[0.24, 0, 1.24]}>
          <mesh rotation={[0, 0.18, 0]} castShadow>
            <torusGeometry args={[0.56, 0.15, 12, 24]} />
            <meshStandardMaterial map={scarfTex} roughness={0.78} metalness={0.0} />
          </mesh>
          {/* Fluttering scarf tails behind the neck */}
          <mesh
            ref={scarfTailARef}
            position={[-0.64, 0.2, -0.14]}
            rotation={[0.08, 0.42, 0.2]}
            castShadow
          >
            <boxGeometry args={[0.78, 0.26, 0.08]} />
            <meshStandardMaterial map={scarfTex} roughness={0.78} metalness={0.0} />
          </mesh>
          <mesh
            ref={scarfTailBRef}
            position={[-0.58, -0.2, -0.22]}
            rotation={[-0.08, 0.56, -0.22]}
            castShadow
          >
            <boxGeometry args={[0.66, 0.24, 0.08]} />
            <meshStandardMaterial map={scarfTex} roughness={0.78} metalness={0.0} />
          </mesh>
        </group>

        {/* Big adorable articulated head */}
        <group ref={headRigRef} position={[0.38, 0, 1.48]}>
          <mesh castShadow receiveShadow scale={[1.05, 1.0, 0.98]}>
            <sphereGeometry args={[0.62, 20, 16]} />
            <meshStandardMaterial color={HEN_GOLD} roughness={0.46} metalness={0.02} />
          </mesh>

          {/* Iconic glossy red 3-lobe comb */}
          <mesh position={[0.2, 0, 0.62]} castShadow scale={[0.92, 0.72, 1.1]}>
            <sphereGeometry args={[0.22, 12, 10]} />
            <meshStandardMaterial color={COMB_RED} roughness={0.38} metalness={0.02} />
          </mesh>
          <mesh position={[-0.04, 0, 0.68]} castShadow scale={[0.95, 0.74, 1.16]}>
            <sphereGeometry args={[0.24, 12, 10]} />
            <meshStandardMaterial color={COMB_RED} roughness={0.38} metalness={0.02} />
          </mesh>
          <mesh position={[-0.26, 0, 0.56]} castShadow scale={[0.88, 0.7, 1.0]}>
            <sphereGeometry args={[0.19, 10, 10]} />
            <meshStandardMaterial color={COMB_RED} roughness={0.38} metalness={0.02} />
          </mesh>

          {/* 3D Two-part orange beak (upper + articulated lower) */}
          <mesh geometry={geos.beakHalf} position={[0.66, 0, 0.02]} castShadow scale={[1.15, 1.08, 1.1]}>
            <meshStandardMaterial color={BEAK_ORANGE} roughness={0.32} metalness={0.05} />
          </mesh>
          <mesh
            ref={beakLowerRef}
            geometry={geos.beakHalf}
            position={[0.62, 0, -0.09]}
            castShadow
            scale={[0.98, 0.96, 0.95]}
          >
            <meshStandardMaterial color="#f97316" roughness={0.35} metalness={0.04} />
          </mesh>

          {/* Plump red wattle tucked under beak */}
          <mesh position={[0.52, 0, -0.27]} castShadow scale={[0.88, 0.75, 1.25]}>
            <sphereGeometry args={[0.16, 12, 10]} />
            <meshStandardMaterial color="#d62828" roughness={0.4} metalness={0.02} />
          </mesh>

          {/* Big expressive toy-like eyes with dual white sparkle highlights */}
          <mesh position={[0.42, 0.34, 0.16]}>
            <sphereGeometry args={[0.145, 14, 12]} />
            <meshStandardMaterial color="#18181b" roughness={0.08} metalness={0.12} />
          </mesh>
          <mesh position={[0.42, -0.34, 0.16]}>
            <sphereGeometry args={[0.145, 14, 12]} />
            <meshStandardMaterial color="#18181b" roughness={0.08} metalness={0.12} />
          </mesh>
          {/* Large sparkle catchlight */}
          <mesh position={[0.54, 0.38, 0.21]}>
            <sphereGeometry args={[0.056, 8, 8]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0.54, -0.38, 0.21]}>
            <sphereGeometry args={[0.056, 8, 8]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          {/* Tiny secondary sparkle dot */}
          <mesh position={[0.52, 0.32, 0.11]}>
            <sphereGeometry args={[0.028, 6, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0.52, -0.32, 0.11]}>
            <sphereGeometry args={[0.028, 6, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>

          {/* Sweet rosy cheeks */}
          <mesh position={[0.38, 0.48, -0.06]} scale={[0.78, 0.42, 0.56]}>
            <sphereGeometry args={[0.17, 10, 8]} />
            <meshStandardMaterial color={CHEEK_PINK} roughness={0.75} />
          </mesh>
          <mesh position={[0.38, -0.48, -0.06]} scale={[0.78, 0.42, 0.56]}>
            <sphereGeometry args={[0.17, 10, 8]} />
            <meshStandardMaterial color={CHEEK_PINK} roughness={0.75} />
          </mesh>
        </group>

        {/* Sculpted beveled wings that flap smoothly */}
        <mesh
          ref={leftWingRef}
          geometry={geos.wing}
          position={[-0.08, 0.84, 0.94]}
          rotation={[0.28, 0, -0.15]}
          scale={[1.05, 1.05, 0.95]}
          castShadow
        >
          <meshStandardMaterial color="#f5bd27" roughness={0.46} metalness={0.02} />
        </mesh>
        <mesh
          ref={rightWingRef}
          geometry={geos.wing}
          position={[-0.08, -0.84, 0.94]}
          rotation={[-0.28, 0, 0.15]}
          scale={[1.05, 1.05, 0.95]}
          castShadow
        >
          <meshStandardMaterial color="#f5bd27" roughness={0.46} metalness={0.02} />
        </mesh>

        {/* Sculpted fanning tail feathers */}
        <mesh
          geometry={geos.wing}
          position={[-0.92, 0, 1.24]}
          rotation={[Math.PI / 2, 0.55, Math.PI / 2]}
          scale={[0.85, 0.72, 0.72]}
          castShadow
        >
          <meshStandardMaterial color={HEN_GOLD} roughness={0.48} />
        </mesh>
        <mesh
          geometry={geos.wing}
          position={[-0.98, 0.24, 1.12]}
          rotation={[Math.PI / 2 + 0.35, 0.55, Math.PI / 2]}
          scale={[0.65, 0.58, 0.6]}
          castShadow
        >
          <meshStandardMaterial color="#f5bd27" roughness={0.5} />
        </mesh>
        <mesh
          geometry={geos.wing}
          position={[-0.98, -0.24, 1.12]}
          rotation={[Math.PI / 2 - 0.35, 0.55, Math.PI / 2]}
          scale={[0.65, 0.58, 0.6]}
          castShadow
        >
          <meshStandardMaterial color="#f5bd27" roughness={0.5} />
        </mesh>
      </group>

      {/* Detailed Baby Chicks Trail (pastel yellow + interleaved pastel pink!) */}
      <instancedMesh ref={chickBodyRef} args={[geos.chickBody, undefined, MAX_CHICKS_PER_FLOCK]} castShadow receiveShadow frustumCulled={false}>
        <meshStandardMaterial roughness={0.5} metalness={0.01} />
      </instancedMesh>
      <instancedMesh ref={chickCollarRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false}>
        <torusGeometry args={[0.38, 0.065, 8, 16]} />
        <meshStandardMaterial color={color} roughness={0.68} />
      </instancedMesh>
      <instancedMesh ref={chickBeakRef} args={[geos.beakHalf, undefined, MAX_CHICKS_PER_FLOCK]} castShadow frustumCulled={false}>
        <meshStandardMaterial color={BEAK_ORANGE} roughness={0.34} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={chickTuftRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false}>
        <sphereGeometry args={[0.68, 8, 8]} />
        <meshStandardMaterial color={COMB_RED} roughness={0.42} />
      </instancedMesh>
      <instancedMesh ref={chickEyeLRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false}>
        <sphereGeometry args={[0.088, 10, 8]} />
        <meshStandardMaterial color="#18181b" roughness={0.08} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={chickEyeRRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false}>
        <sphereGeometry args={[0.088, 10, 8]} />
        <meshStandardMaterial color="#18181b" roughness={0.08} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={chickShineLRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false}>
        <sphereGeometry args={[0.032, 6, 6]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      <instancedMesh ref={chickShineRRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false}>
        <sphereGeometry args={[0.032, 6, 6]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      <instancedMesh ref={chickWingLRef} args={[geos.wing, undefined, MAX_CHICKS_PER_FLOCK]} castShadow frustumCulled={false}>
        <meshStandardMaterial color="#ffe169" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={chickWingRRef} args={[geos.wing, undefined, MAX_CHICKS_PER_FLOCK]} castShadow frustumCulled={false}>
        <meshStandardMaterial color="#ffe169" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={chickFeetRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false}>
        <boxGeometry args={[0.26, 0.44, 0.14]} />
        <meshStandardMaterial color={BEAK_ORANGE} roughness={0.45} />
      </instancedMesh>
      <instancedMesh ref={chickShadowRef} args={[undefined, undefined, MAX_CHICKS_PER_FLOCK]} frustumCulled={false} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.56} />
      </instancedMesh>
    </group>
  );
}

function FarmFoods({ shadowTex, geos }: { shadowTex: THREE.CanvasTexture; geos: SharedGeometries }) {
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
        const sSize = kind === 'golden_egg' ? 1.4 : kind === 'berry' ? 1.18 : kind === 'worm' ? 1.28 : 0.92;
        _dummy.scale.set(sSize, sSize * 0.88, 1);
        _dummy.updateMatrix();
        foodShadowRef.current.setMatrixAt(shIdx++, _dummy.matrix);
      }

      if (kind === 'corn' && cIdx < MAX_FOOD_PER_TYPE) {
        _dummy.position.set(orb.x, orb.y, 0.44 + bob);
        _dummy.rotation.set(0.28, 0.16, t * 0.7 + phase);
        _dummy.scale.set(1.05, 1.05, 1.12);
        _dummy.updateMatrix();
        cornRef.current.setMatrixAt(cIdx, _dummy.matrix);

        _dummy.position.set(orb.x, orb.y, 0.22 + bob);
        _dummy.rotation.set(0, 0, t * 0.7 + phase);
        _dummy.scale.set(1.15, 1.15, 1.0);
        _dummy.updateMatrix();
        cornLeafRef.current.setMatrixAt(cIdx, _dummy.matrix);
        cIdx++;
      } else if (kind === 'seed' && sIdx < MAX_FOOD_PER_TYPE) {
        _dummy.position.set(orb.x, orb.y, 0.22 + bob * 0.4);
        _dummy.rotation.set(0, 0, phase + t * 0.25);
        _dummy.scale.set(1.42, 0.78, 0.56);
        _dummy.updateMatrix();
        seedRef.current.setMatrixAt(sIdx++, _dummy.matrix);
      } else if (kind === 'berry' && bIdx < MAX_FOOD_PER_TYPE) {
        _dummy.position.set(orb.x, orb.y, 0.56 + bob);
        _dummy.rotation.set(0, 0, t * 0.8 + phase);
        _dummy.scale.set(1.14, 1.14, 1.12);
        _dummy.updateMatrix();
        berryRef.current.setMatrixAt(bIdx, _dummy.matrix);

        _dummy.position.set(orb.x, orb.y, 1.06 + bob);
        _dummy.rotation.set(Math.PI / 2, t * 0.8 + phase, 0);
        _dummy.scale.set(1.22, 0.65, 1.22);
        _dummy.updateMatrix();
        berryLeafRef.current.setMatrixAt(bIdx, _dummy.matrix);
        bIdx++;
      } else if (kind === 'worm' && wIdx < MAX_FOOD_PER_TYPE) {
        const wiggle = Math.sin(t * 6 + phase) * 0.14;
        const heading = phase;
        const cosH = Math.cos(heading);
        const sinH = Math.sin(heading);

        _dummy.position.set(orb.x - cosH * 0.44, orb.y - sinH * 0.44, 0.24);
        _dummy.rotation.set(0, 0, heading);
        _dummy.scale.set(1.1, 0.85, 0.85);
        _dummy.updateMatrix();
        wormSegARef.current.setMatrixAt(wIdx, _dummy.matrix);

        _dummy.position.set(orb.x + sinH * wiggle * 0.5, orb.y - cosH * wiggle * 0.5, 0.42 + Math.abs(wiggle) * 0.2);
        _dummy.rotation.set(0, 0, heading);
        _dummy.scale.set(1.12, 0.88, 0.92);
        _dummy.updateMatrix();
        wormSegBRef.current.setMatrixAt(wIdx, _dummy.matrix);

        const hx = orb.x + cosH * 0.4;
        const hy = orb.y + sinH * 0.4;
        const hz = 0.66 + Math.sin(t * 5 + phase) * 0.06;
        _dummy.position.set(hx, hy, hz);
        _dummy.rotation.set(0, 0, heading);
        _dummy.scale.set(1.08, 1.02, 1.06);
        _dummy.updateMatrix();
        wormHeadRef.current.setMatrixAt(wIdx, _dummy.matrix);

        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.position.set(hx + cosH * 0.22 - sinH * 0.12, hy + sinH * 0.22 + cosH * 0.12, hz + 0.08);
        _dummy.updateMatrix();
        wormEyeLRef.current.setMatrixAt(wIdx, _dummy.matrix);
        _dummy.position.set(hx + cosH * 0.22 + sinH * 0.12, hy + sinH * 0.22 - cosH * 0.12, hz + 0.08);
        _dummy.updateMatrix();
        wormEyeRRef.current.setMatrixAt(wIdx, _dummy.matrix);
        wIdx++;
      } else if (kind === 'golden_egg' && eIdx < MAX_FOOD_PER_TYPE) {
        const ez = 0.82 + Math.sin(t * 3.4 + phase) * 0.2;
        _dummy.position.set(orb.x, orb.y, ez);
        _dummy.rotation.set(0.12 * Math.sin(t * 2 + phase), 0.12 * Math.cos(t * 2 + phase), t * 1.4 + phase);
        _dummy.scale.set(1.32, 1.32, 1.32);
        _dummy.updateMatrix();
        eggRef.current.setMatrixAt(eIdx, _dummy.matrix);

        const pulse = 1.0 + Math.sin(t * 4.2 + phase) * 0.12;
        _dummy.position.set(orb.x, orb.y, ez);
        _dummy.rotation.set(0, 0, t * 0.8);
        _dummy.scale.set(1.38 * pulse, 1.38 * pulse, 1.38 * pulse);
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
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.44} />
      </instancedMesh>

      {/* Vibrant sculpted Golden Corn (+1) */}
      <instancedMesh ref={cornRef} args={[geos.corn, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <meshStandardMaterial color="#FFD22B" roughness={0.38} metalness={0.04} />
      </instancedMesh>
      <instancedMesh ref={cornLeafRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} frustumCulled={false}>
        <coneGeometry args={[0.36, 0.34, 6]} />
        <meshStandardMaterial color="#45B035" roughness={0.72} metalness={0.0} />
      </instancedMesh>

      {/* Roasted Sunflower Seed (+1) */}
      <instancedMesh ref={seedRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.32, 10, 8]} />
        <meshStandardMaterial color="#4E3222" roughness={0.46} metalness={0.06} />
      </instancedMesh>

      {/* Juicy Glossy Strawberry (+2) */}
      <instancedMesh ref={berryRef} args={[geos.strawberry, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <meshStandardMaterial color="#E62E3D" roughness={0.28} metalness={0.04} />
      </instancedMesh>
      <instancedMesh ref={berryLeafRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} frustumCulled={false}>
        <coneGeometry args={[0.46, 0.28, 6]} />
        <meshStandardMaterial color="#2DB842" roughness={0.68} metalness={0.0} />
      </instancedMesh>

      {/* Wiggly Candy-Pink Worm (+3) with eyes */}
      <instancedMesh ref={wormSegARef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.27, 10, 8]} />
        <meshStandardMaterial color="#FF6FA3" roughness={0.3} metalness={0.04} />
      </instancedMesh>
      <instancedMesh ref={wormSegBRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.29, 10, 8]} />
        <meshStandardMaterial color="#FF85B3" roughness={0.3} metalness={0.04} />
      </instancedMesh>
      <instancedMesh ref={wormHeadRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.28, 12, 10]} />
        <meshStandardMaterial color="#FFA8C8" roughness={0.28} metalness={0.04} />
      </instancedMesh>
      <instancedMesh ref={wormEyeLRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} frustumCulled={false}>
        <sphereGeometry args={[0.058, 6, 6]} />
        <meshStandardMaterial color="#18181b" roughness={0.1} />
      </instancedMesh>
      <instancedMesh ref={wormEyeRRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} frustumCulled={false}>
        <sphereGeometry args={[0.058, 6, 6]} />
        <meshStandardMaterial color="#18181b" roughness={0.1} />
      </instancedMesh>

      {/* Gleaming Sculpted Golden Egg (+5) */}
      <instancedMesh ref={eggRef} args={[geos.egg, undefined, MAX_FOOD_PER_TYPE]} castShadow frustumCulled={false}>
        <meshStandardMaterial color="#FFC928" roughness={0.18} metalness={0.82} emissive="#D97706" emissiveIntensity={0.28} />
      </instancedMesh>
      <instancedMesh ref={eggHaloRef} args={[undefined, undefined, MAX_FOOD_PER_TYPE]} frustumCulled={false}>
        <sphereGeometry args={[0.62, 12, 10]} />
        <meshBasicMaterial color="#FFF3A8" transparent opacity={0.3} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}

export function GameScene() {
  const { gameState, playerId, sendPlayerState, sendCollectOrb, sendDropChickFood } = useGameStore();
  const { camera, size } = useThree();
  const inputs = useRef({ left: false, right: false, boost: false });
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const [lightTarget] = useState(() => new THREE.Object3D());
  const peckTriggerRef = useRef(0);

  const shadowTex = useMemo(() => createContactShadowTexture(), []);
  const geos = useMemo<SharedGeometries>(
    () => ({
      henBody: createPlumpBodyGeometry(1.0, 22),
      chickBody: createPlumpBodyGeometry(0.68, 16),
      wing: createWingGeometry(1.0),
      beakHalf: createBeakHalfGeometry(1.0),
      strawberry: createStrawberryGeometry(),
      egg: createEggGeometry(0.56),
      corn: createCornCobGeometry(),
    }),
    []
  );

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
      Object.values(geos).forEach((g) => g.dispose());
      Object.values(popupTextures).forEach((tex) => tex.dispose());
    };
  }, [shadowTex, geos, popupTextures]);

  // Pooled floating +1/+2/+3/+5 popups
  const popupRefs = useRef<(THREE.Sprite | null)[]>([]);
  const popupsData = useRef<ScorePopup[]>(
    Array.from({ length: MAX_POPUPS }, () => ({ active: false, x: 0, y: 0, z: 0, age: 0, value: 1 }))
  );
  const nextPopupIdx = useRef(0);

  // Pooled boost dust puff particles
  const dustRef = useRef<THREE.InstancedMesh>(null);
  const dustData = useRef<DustPuff[]>(
    Array.from({ length: MAX_DUST_PUFFS }, () => ({
      active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.45,
    }))
  );
  const nextDustIdx = useRef(0);
  const dustCooldown = useRef(0);

  const spawnPopup = (x: number, y: number, value: number) => {
    const slot = popupsData.current[nextPopupIdx.current];
    const sprite = popupRefs.current[nextPopupIdx.current];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = 2.0;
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

  const spawnDust = (x: number, y: number, angle: number) => {
    const p = dustData.current[nextDustIdx.current];
    p.active = true;
    p.x = x - Math.cos(angle) * 0.65 + (Math.random() - 0.5) * 0.4;
    p.y = y - Math.sin(angle) * 0.65 + (Math.random() - 0.5) * 0.4;
    p.z = 0.28;
    p.vx = -Math.cos(angle) * (1.2 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.8;
    p.vy = -Math.sin(angle) * (1.2 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.8;
    p.vz = 1.1 + Math.random() * 0.7;
    p.age = 0;
    p.life = 0.35 + Math.random() * 0.16;
    nextDustIdx.current = (nextDustIdx.current + 1) % MAX_DUST_PUFFS;
  };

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

    // Advance floating score popups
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

    // Advance boost dust puffs
    if (dustRef.current) {
      let activeDust = 0;
      for (let i = 0; i < MAX_DUST_PUFFS; i++) {
        const d = dustData.current[i];
        if (!d.active) continue;
        d.age += dt;
        if (d.age >= d.life) {
          d.active = false;
          continue;
        }
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        const frac = d.age / d.life;
        const sc = (0.35 + frac * 0.55) * (1 - frac * 0.85);
        _dummy.position.set(d.x, d.y, d.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(sc, sc, sc);
        _dummy.updateMatrix();
        dustRef.current.setMatrixAt(activeDust++, _dummy.matrix);
      }
      dustRef.current.count = activeDust;
      dustRef.current.instanceMatrix.needsUpdate = true;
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

      const isSteeringNow = inputs.current.left || inputs.current.right || mobileInput.targetAngle !== null;
      if (isSteeringNow) {
        tutorialSignals.steerSeconds += dt;
      }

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

      const wantsBoost = inputs.current.boost || mobileInput.boost;
      localPlayerRef.current.isBoosting = wantsBoost && canFlockBoost(localPlayerRef.current.score);
      const speed = localPlayerRef.current.isBoosting ? BOOST_SPEED : BASE_SPEED;

      const head = { ...localPlayerRef.current.segments[0] };
      head.x += Math.cos(localPlayerRef.current.currentAngle) * speed * dt;
      head.y += Math.sin(localPlayerRef.current.currentAngle) * speed * dt;

      if (localPlayerRef.current.isBoosting) {
        tutorialSignals.boostSeconds += dt;
        farmAudio.playBoostFlutter();
        dustCooldown.current -= dt;
        if (dustCooldown.current <= 0) {
          spawnDust(head.x, head.y, localPlayerRef.current.currentAngle);
          dustCooldown.current = GAME_CONFIG.boost.dustIntervalSec;
        }
      }

      const isShielded = (serverPlayer.invulnerableUntil || 0) > gs.serverTime;
      const boundary = WORLD_SIZE / 2 - GAME_CONFIG.world.fenceCollisionInset;
      let deathReason: DeathReason | null = null;

      if (Math.abs(head.x) >= boundary || Math.abs(head.y) >= boundary) {
        if (!isShielded && GAME_CONFIG.flock.fenceKillsPlayer) {
          head.x = Math.max(-boundary, Math.min(boundary, head.x));
          head.y = Math.max(-boundary, Math.min(boundary, head.y));
          deathReason = 'fence';
        } else {
          // Gentle slide/bounce during the 5-second spawn shield
          head.x = Math.max(-boundary + 0.1, Math.min(boundary - 0.1, head.x));
          head.y = Math.max(-boundary + 0.1, Math.min(boundary - 0.1, head.y));
          const toCenter = Math.atan2(-head.y, -head.x);
          let cDiff = toCenter - localPlayerRef.current.currentAngle;
          while (cDiff > Math.PI) cDiff -= Math.PI * 2;
          while (cDiff < -Math.PI) cDiff += Math.PI * 2;
          localPlayerRef.current.currentAngle += cDiff * Math.min(1, 6 * dt);
        }
      }

      localPlayerRef.current.segments.unshift(head);

      // Boosting gradually spends baby chicks, dropping real food right behind the tail!
      if (localPlayerRef.current.isBoosting && !deathReason) {
        const prevChicks = getChickCount(localPlayerRef.current.score);
        localPlayerRef.current.score -= GAME_CONFIG.boost.drainScorePerSec * dt;
        const newChicks = getChickCount(localPlayerRef.current.score);

        if (newChicks < prevChicks) {
          const tail = localPlayerRef.current.segments[localPlayerRef.current.segments.length - 1] ?? head;
          const backX = tail.x - Math.cos(localPlayerRef.current.currentAngle) * GAME_CONFIG.flock.dropBehindTailOffset;
          const backY = tail.y - Math.sin(localPlayerRef.current.currentAngle) * GAME_CONFIG.flock.dropBehindTailOffset;
          sendDropChickFood(backX, backY);
        }

        if (!canFlockBoost(localPlayerRef.current.score)) {
          localPlayerRef.current.isBoosting = false;
          localPlayerRef.current.score = Math.max(
            GAME_CONFIG.flock.minScoreFloor,
            GAME_CONFIG.flock.minScoreFloor + GAME_CONFIG.flock.scorePerChick - 1
          );
        }
      }

      const targetLength = Math.max(1, Math.floor(localPlayerRef.current.score));
      while (localPlayerRef.current.segments.length > targetLength) {
        localPlayerRef.current.segments.pop();
      }

      for (const orbId in gs.orbs) {
        if (localCollectedOrbs.has(orbId)) continue;
        const orb = gs.orbs[orbId];
        const dx = head.x - orb.x;
        const dy = head.y - orb.y;
        const pickupSq =
          orb.kind === 'golden_egg'
            ? GAME_CONFIG.food.goldenEggPickupRadiusSq
            : GAME_CONFIG.food.pickupRadiusSq;
        if (dx * dx + dy * dy < pickupSq) {
          localPlayerRef.current.score += orb.value;
          tutorialSignals.eatenCount += 1;
          peckTriggerRef.current = 1;
          spawnPopup(orb.x, orb.y, orb.value);
          farmAudio.playEat(orb.value);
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

      // Check collision against other flocks (ignored when either flock is spawn-shielded)
      if (!deathReason && !isShielded) {
        for (const otherId in gs.players) {
          if (otherId === playerId) continue;
          const other = gs.players[otherId];
          if (other.state !== 'alive') continue;
          if ((other.invulnerableUntil || 0) > gs.serverTime) continue;
          for (const seg of other.segments) {
            const dx = head.x - seg.x;
            const dy = head.y - seg.y;
            if (dx * dx + dy * dy < GAME_CONFIG.flock.collisionDistanceSq) {
              deathReason = 'flock';
              break;
            }
          }
          if (deathReason) break;
        }
      }

      if (deathReason) {
        localPlayerRef.current.active = false;
        resetMobileInput();
        farmAudio.playGameOver();
        sendPlayerState({
          segments: localPlayerRef.current.segments,
          score: localPlayerRef.current.score,
          currentAngle: localPlayerRef.current.currentAngle,
          isBoosting: false,
          state: 'dead',
          deathReason,
        });
        return;
      }

      gs.players[playerId].segments = [...localPlayerRef.current.segments];
      gs.players[playerId].score = localPlayerRef.current.score;
      gs.players[playerId].currentAngle = localPlayerRef.current.currentAngle;
      gs.players[playerId].isBoosting = localPlayerRef.current.isBoosting;

      const now = Date.now();
      if (now - localPlayerRef.current.lastSendTime > GAME_CONFIG.movement.stateSyncIntervalMs) {
        sendPlayerState({
          segments: localPlayerRef.current.segments,
          score: localPlayerRef.current.score,
          currentAngle: localPlayerRef.current.currentAngle,
          isBoosting: localPlayerRef.current.isBoosting,
          state: 'alive',
        });
        localPlayerRef.current.lastSendTime = now;
      }

      // 57.5-degree elevated top-angled camera following mother hen (zero horizon visible!)
      const portraitScale =
        size.width < size.height
          ? Math.min(1.55, (size.height / Math.max(1, size.width)) * 0.78)
          : 1;
      const growth = Math.min(10, Math.max(0, (localPlayerRef.current.score - 10) * 0.14));
      const camBackY = (12.8 + growth * 0.9) * portraitScale;
      const camHeightZ = (20.1 + growth * 1.41) * portraitScale; // tan(57.5°) ≈ 1.57

      const followAlpha = 1 - Math.exp(-9 * dt);
      camera.position.x += (head.x - camera.position.x) * followAlpha;
      camera.position.y += (head.y - camBackY - camera.position.y) * followAlpha;
      camera.position.z += (camHeightZ - camera.position.z) * (1 - Math.exp(-4 * dt));

      _camTarget.set(camera.position.x, camera.position.y + camBackY, 0.7);
      camera.up.set(0, 0, 1);
      camera.lookAt(_camTarget);

      if (lightRef.current) {
        lightRef.current.position.set(head.x - 14, head.y - 12, 28);
        lightTarget.position.set(head.x, head.y, 0);
      }
    } else {
      localPlayerRef.current.active = false;
      resetMobileInput();

      // Gentle 57.5-degree meadow overview behind Welcome / Respawn modal
      const t = state.clock.elapsedTime;
      const focusX = Math.cos(t * 0.12) * 14;
      const focusY = Math.sin(t * 0.09) * 12;
      const camBackY = 14.5;
      const camHeightZ = 22.8;

      const alpha = 1 - Math.exp(-1.5 * dt);
      camera.position.x += (focusX - camera.position.x) * alpha;
      camera.position.y += (focusY - camBackY - camera.position.y) * alpha;
      camera.position.z += (camHeightZ - camera.position.z) * alpha;

      _camTarget.set(camera.position.x, camera.position.y + camBackY, 0.7);
      camera.up.set(0, 0, 1);
      camera.lookAt(_camTarget);

      if (lightRef.current) {
        lightRef.current.position.set(focusX - 14, focusY - 12, 28);
        lightTarget.position.set(focusX, focusY, 0);
      }
    }
  });

  return (
    <>
      <EnvironmentRig />

      {/* Exactly 1 warm sun key light + 1 soft hemisphere fill light (crisp soft shadows, zero blowout!) */}
      <hemisphereLight args={['#e8f8ff', '#75b242', 0.82]} />
      <directionalLight
        ref={lightRef}
        target={lightTarget}
        castShadow
        color="#fff3d4"
        intensity={1.18}
        shadow-mapSize={[2048, 2048]}
        shadow-radius={4}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
        shadow-camera-near={1}
        shadow-camera-far={95}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      <primitive object={lightTarget} />

      <FarmEnvironment />
      <FarmFoods shadowTex={shadowTex} geos={geos} />

      {/* Soft boost dust puffs */}
      <instancedMesh ref={dustRef} args={[undefined, undefined, MAX_DUST_PUFFS]} frustumCulled={false}>
        <sphereGeometry args={[0.48, 8, 8]} />
        <meshBasicMaterial color="#fff9e6" transparent opacity={0.7} depthWrite={false} />
      </instancedMesh>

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
              geos={geos}
              peckTriggerRef={player.id === playerId ? peckTriggerRef : undefined}
            />
          );
        })}
    </>
  );
}
