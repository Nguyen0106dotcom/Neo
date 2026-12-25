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
      // Screen Y points down while the Three.js XY meadow Y points up.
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
      // Pointer may already be released on cancel.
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
      // Pointer may already be released on cancel.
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

      {/* Dynamic warm-farm floating virtual joystick */}
      <div
        ref={baseRef}
        className="fixed pointer-events-none z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-opacity duration-100"
        style={{
          width: JOYSTICK_RADIUS * 2,
          height: JOYSTICK_RADIUS * 2,
          opacity: 0,
          borderColor: 'rgba(255, 249, 234, 0.9)',
          backgroundColor: 'rgba(60, 36, 21, 0.28)',
          boxShadow: '0 6px 20px rgba(36, 62, 18, 0.28)',
        }}
      >
        <div
          ref={knobRef}
          className="absolute top-1/2 left-1/2 w-11 h-11 rounded-full border-2"
          style={{
            transform: 'translate3d(-50%, -50%, 0)',
            borderColor: '#ffffff',
            backgroundColor: color,
            boxShadow: '0 4px 12px rgba(60, 36, 21, 0.35)',
          }}
        />
      </div>

      {/* Subtle idle touch guide on mobile */}
      {!isSteering && (
        <div
          className="fixed pointer-events-none z-10 sm:hidden flex flex-col items-center gap-1 opacity-80"
          style={{
            bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
            left: 'max(1.25rem, env(safe-area-inset-left))',
          }}
        >
          <div className="w-16 h-16 rounded-full border-2 border-dashed border-[#fff9ea]/90 bg-[#3c2415]/25 flex items-center justify-center">
            <div
              className="w-6 h-6 rounded-full border border-white/90"
              style={{ backgroundColor: color }}
            />
          </div>
          <span
            className="text-[11px] font-semibold tracking-wide text-[#fff9ea]"
            style={{ textShadow: '0 1px 3px rgba(30, 50, 15, 0.8)' }}
          >
            Kéo để đi
          </span>
        </div>
      )}

      {/* Tactile harvest-amber Boost thumb button */}
      <div
        role="button"
        aria-label="Boost"
        onPointerDown={handleBoostDown}
        onPointerUp={handleBoostUp}
        onPointerCancel={handleBoostUp}
        onContextMenu={(e) => e.preventDefault()}
        className={`fixed z-20 pointer-events-auto touch-none select-none flex flex-col items-center justify-center rounded-full border-2 transition-transform duration-100 ${
          isBoosting && canBoost ? 'scale-90' : 'scale-100'
        } ${canBoost ? 'opacity-100' : 'opacity-50'}`}
        style={{
          width: 82,
          height: 82,
          bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
          right: 'max(1.25rem, env(safe-area-inset-right))',
          borderColor: isBoosting && canBoost ? '#fff9ea' : '#ffe58f',
          backgroundColor: isBoosting && canBoost ? '#f97316' : '#facc15',
          boxShadow:
            isBoosting && canBoost
              ? '0 0 0 5px rgba(251, 146, 60, 0.38), 0 0 28px rgba(249, 115, 22, 0.7), 0 4px 0 #c2410c'
              : '0 0 0 5px rgba(250, 204, 21, 0.32), 0 0 24px rgba(250, 204, 21, 0.55), 0 5px 0 #b45309',
        }}
      >
        <Zap
          size={28}
          className={isBoosting && canBoost ? 'text-white' : 'text-[#3c2415]'}
          fill={isBoosting && canBoost ? '#ffffff' : '#3c2415'}
        />
        <span
          className={`text-[10px] font-extrabold tracking-wider mt-0.5 ${
            isBoosting && canBoost ? 'text-white' : 'text-[#3c2415]'
          }`}
        >
          {canBoost ? 'BOOST' : 'HẾT GÀ'}
        </span>
      </div>
    </>
  );
}
