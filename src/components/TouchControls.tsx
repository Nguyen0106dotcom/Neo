/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';
import { mobileInput, resetMobileInput } from '../store/gameStore';

interface TouchControlsProps {
  color: string;
  canBoost: boolean;
}

const JOYSTICK_RADIUS = 52;
const KNOB_MAX_OFFSET = 36;
const DEAD_ZONE = 8;

export function TouchControls({ color, canBoost }: TouchControlsProps) {
  const steerPointerIdRef = useRef<number | null>(null);
  const boostPointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const [isSteering, setIsSteering] = useState(false);
  const [isBoosting, setIsBoosting] = useState(false);

  const hideJoystick = () => {
    if (baseRef.current) {
      baseRef.current.style.opacity = '0';
    }
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(-50%, -50%, 0)';
    }
    mobileInput.targetAngle = null;
    steerPointerIdRef.current = null;
    setIsSteering(false);
  };

  const releaseBoost = () => {
    mobileInput.boost = false;
    boostPointerIdRef.current = null;
    setIsBoosting(false);
  };

  useEffect(() => {
    const handleGlobalReset = () => {
      hideJoystick();
      releaseBoost();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) handleGlobalReset();
    };

    window.addEventListener('blur', handleGlobalReset);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('blur', handleGlobalReset);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resetMobileInput();
    };
  }, []);

  const handleSteerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only take primary mouse button or any touch/pen contact.
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (steerPointerIdRef.current !== null) return;

    steerPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);

    originRef.current = { x: e.clientX, y: e.clientY };

    if (baseRef.current) {
      baseRef.current.style.left = `${e.clientX}px`;
      baseRef.current.style.top = `${e.clientY}px`;
      baseRef.current.style.opacity = '1';
    }
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(-50%, -50%, 0)';
    }

    setIsSteering(true);
  };

  const handleSteerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== steerPointerIdRef.current) return;

    const dx = e.clientX - originRef.current.x;
    const dy = e.clientY - originRef.current.y;
    const dist = Math.hypot(dx, dy);

    if (dist >= DEAD_ZONE) {
      // Screen Y points down while the Three.js XY arena Y points up.
      mobileInput.targetAngle = Math.atan2(-dy, dx);
    }

    const clamped = Math.min(dist, KNOB_MAX_OFFSET);
    const angle = dist > 0 ? Math.atan2(dy, dx) : 0;
    const offsetX = Math.cos(angle) * clamped;
    const offsetY = Math.sin(angle) * clamped;

    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(calc(-50% + ${offsetX}px), calc(-50% + ${offsetY}px), 0)`;
    }
  };

  const handleSteerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== steerPointerIdRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Pointer may already be released by browser cancel.
    }
    hideJoystick();
  };

  const handleBoostDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (boostPointerIdRef.current !== null) return;

    boostPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    mobileInput.boost = true;
    setIsBoosting(true);
  };

  const handleBoostUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.pointerId !== boostPointerIdRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Pointer may already be released by browser cancel.
    }
    releaseBoost();
  };

  return (
    <>
      {/* Full-viewport touch steering surface */}
      <div
        className="fixed inset-0 z-0 pointer-events-auto touch-none select-none"
        onPointerDown={handleSteerDown}
        onPointerMove={handleSteerMove}
        onPointerUp={handleSteerUp}
        onPointerCancel={handleSteerUp}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Dynamic floating virtual joystick anchored where the finger lands */}
      <div
        ref={baseRef}
        className="fixed pointer-events-none z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-opacity duration-100"
        style={{
          width: JOYSTICK_RADIUS * 2,
          height: JOYSTICK_RADIUS * 2,
          opacity: 0,
          borderColor: `${color}99`,
          backgroundColor: 'rgba(10, 10, 18, 0.45)',
          boxShadow: `0 0 24px ${color}40, inset 0 0 16px ${color}20`,
        }}
      >
        <div
          ref={knobRef}
          className="absolute top-1/2 left-1/2 w-11 h-11 rounded-full border-2"
          style={{
            transform: 'translate3d(-50%, -50%, 0)',
            borderColor: '#ffffffcc',
            backgroundColor: `${color}cc`,
            boxShadow: `0 0 18px ${color}`,
          }}
        />
      </div>

      {/* Subtle idle touch hint (bottom-left) */}
      {!isSteering && (
        <div
          className="fixed pointer-events-none z-10 sm:hidden flex flex-col items-center gap-1.5 opacity-60"
          style={{
            bottom: 'max(1.5rem, env(safe-area-inset-bottom))',
            left: 'max(1.5rem, env(safe-area-inset-left))',
          }}
        >
          <div
            className="w-16 h-16 rounded-full border-2 border-dashed flex items-center justify-center"
            style={{ borderColor: `${color}88`, backgroundColor: 'rgba(5, 5, 10, 0.35)' }}
          >
            <div
              className="w-6 h-6 rounded-full"
              style={{ backgroundColor: `${color}99`, boxShadow: `0 0 10px ${color}80` }}
            />
          </div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-white/75">
            Drag
          </span>
        </div>
      )}

      {/* Multi-touch Boost thumb button (bottom-right) */}
      <div
        role="button"
        aria-label="Boost"
        onPointerDown={handleBoostDown}
        onPointerUp={handleBoostUp}
        onPointerCancel={handleBoostUp}
        onContextMenu={(e) => e.preventDefault()}
        className={`fixed z-20 pointer-events-auto touch-none select-none flex flex-col items-center justify-center rounded-full border-2 transition-transform duration-100 ${
          isBoosting && canBoost ? 'scale-90' : 'scale-100'
        } ${canBoost ? 'opacity-100' : 'opacity-40'}`}
        style={{
          width: 78,
          height: 78,
          bottom: 'max(1.5rem, env(safe-area-inset-bottom))',
          right: 'max(1.5rem, env(safe-area-inset-right))',
          borderColor: isBoosting && canBoost ? '#ffffff' : `${color}cc`,
          backgroundColor:
            isBoosting && canBoost ? `${color}dd` : 'rgba(10, 10, 18, 0.65)',
          boxShadow:
            isBoosting && canBoost
              ? `0 0 28px ${color}, inset 0 0 12px rgba(255,255,255,0.45)`
              : `0 0 16px ${color}40`,
        }}
      >
        <Zap
          size={26}
          className={isBoosting && canBoost ? 'text-black' : 'text-white'}
          fill={isBoosting && canBoost ? '#000000' : 'none'}
        />
        <span
          className={`text-[10px] font-bold tracking-wider mt-0.5 ${
            isBoosting && canBoost ? 'text-black' : 'text-white/85'
          }`}
        >
          BOOST
        </span>
      </div>
    </>
  );
}
