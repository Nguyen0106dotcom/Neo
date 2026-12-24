/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { GameScene } from './components/GameScene';
import { useGameStore } from './store/gameStore';
import { UI } from './components/UI';

export default function App() {
  const { connect } = useGameStore();

  useEffect(() => {
    connect();
  }, [connect]);

  return (
    <div className="w-screen h-[100dvh] bg-[#a8dfee] overflow-hidden relative touch-none select-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, -18, 9.5], fov: 46, up: [0, 0, 1], near: 0.5, far: 260 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <color attach="background" args={['#b8e8fa']} />
        <fog attach="fog" args={['#cdeefa', 42, 145]} />
        <GameScene />
      </Canvas>
      <UI />
    </div>
  );
}
