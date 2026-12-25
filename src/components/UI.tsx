/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { useGameStore, tutorialSignals, resetTutorialSignals } from '../store/gameStore';
import { motion, AnimatePresence } from 'framer-motion';
import { ExternalLink, Trophy, ChevronDown, ChevronUp, RotateCcw, Volume2, VolumeX, Home, Shield } from 'lucide-react';
import { TouchControls } from './TouchControls';
import { MainMenu } from './MainMenu';
import { farmAudio } from '../game/audio';
import { GAME_CONFIG, getChickCount, canFlockBoost } from '../shared/config';

function ChickenEmblem({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <pattern id="emblemScarf" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#ffffff" />
          <rect width="4" height="4" fill="#e63946" />
          <rect x="4" y="4" width="4" height="4" fill="#e63946" />
        </pattern>
      </defs>
      {/* Red 3-lobe comb */}
      <circle cx="26" cy="14" r="6" fill="#e63946" />
      <circle cx="34" cy="12" r="7" fill="#e63946" />
      <circle cx="41" cy="16" r="5.5" fill="#e63946" />
      {/* Tail feather */}
      <ellipse cx="14" cy="34" rx="7" ry="11" transform="rotate(-24 14 34)" fill="#f5bd27" stroke="#8c5830" strokeWidth="2.2" />
      {/* Plump #FFD23F toy-box body */}
      <ellipse cx="32" cy="36" rx="18" ry="17" fill="#FFD23F" stroke="#8c5830" strokeWidth="2.4" />
      {/* Checkered red-and-white scarf */}
      <path d="M16 42 Q32 49 48 42 L47 48 Q32 54 17 48 Z" fill="url(#emblemScarf)" stroke="#8c5830" strokeWidth="1.6" />
      <rect x="13" y="44" width="9" height="12" rx="2" transform="rotate(14 13 44)" fill="url(#emblemScarf)" stroke="#8c5830" strokeWidth="1.5" />
      {/* Articulated wing */}
      <ellipse cx="26" cy="37" rx="8" ry="5.5" transform="rotate(-12 26 37)" fill="#f5bd27" stroke="#b45309" strokeWidth="1.8" />
      {/* Beak */}
      <path d="M48 29 L59 33.5 L48 38 Z" fill="#FF8C1A" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
      {/* Red wattle */}
      <ellipse cx="48" cy="40.5" rx="3.2" ry="4.4" fill="#d62828" />
      {/* Big glossy eye + dual catchlights */}
      <circle cx="40.5" cy="29" r="3.8" fill="#18181b" />
      <circle cx="42" cy="27.6" r="1.4" fill="#ffffff" />
      <circle cx="39.4" cy="30.2" r="0.7" fill="#ffffff" />
      {/* Rosy cheek */}
      <ellipse cx="40" cy="36" rx="3.4" ry="2" fill="#FF8FAB" opacity="0.85" />
    </svg>
  );
}

function FoodLegend() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[#5c3d24] font-medium">
      <div className="flex items-center gap-1.5">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="8" y="4" width="8" height="14" rx="4" fill="#ffca28" stroke="#b45309" strokeWidth="1.5" />
          <path d="M6 17 Q12 22 18 17 L15 13 L12 16 L9 13 Z" fill="#4f9d3a" />
        </svg>
        <span className="tabular-nums font-semibold">Ngô +1</span>
      </div>
      <div className="flex items-center gap-1.5">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <ellipse cx="12" cy="12" rx="5" ry="7.5" transform="rotate(-20 12 12)" fill="#4a3222" stroke="#2c1d13" strokeWidth="1.2" />
          <path d="M10 8 L14 16" stroke="#d9b382" strokeWidth="1.2" opacity="0.65" />
        </svg>
        <span className="tabular-nums font-semibold">Hạt +1</span>
      </div>
      <div className="flex items-center gap-1.5">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="14" r="6.5" fill="#e63946" stroke="#991b1b" strokeWidth="1.4" />
          <path d="M8 8 L12 10 L16 8 L12 5 Z" fill="#2f9e44" />
        </svg>
        <span className="tabular-nums font-semibold">Dâu +2</span>
      </div>
      <div className="flex items-center gap-1.5">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 15 Q9 8 12 13 T19 11" fill="none" stroke="#ec4899" strokeWidth="5" strokeLinecap="round" />
        </svg>
        <span className="tabular-nums font-semibold">Sâu +3</span>
      </div>
      <div className="flex items-center gap-1.5">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <ellipse cx="12" cy="12.5" rx="6" ry="7.5" fill="#ffd166" stroke="#b45309" strokeWidth="1.5" />
          <ellipse cx="9.8" cy="9.5" rx="1.5" ry="2.2" transform="rotate(-20 9.8 9.5)" fill="#fff8e1" opacity="0.9" />
        </svg>
        <span className="tabular-nums font-semibold">Trứng +5</span>
      </div>
    </div>
  );
}

const TUTORIAL_STEPS = [
  {
    title: 'Bước 1/3 · Di chuyển',
    desc: 'Kéo ngón tay trên màn hình (hoặc phím A / D) để dẫn đàn gà.',
  },
  {
    title: 'Bước 2/3 · Ăn mồi',
    desc: 'Ăn ngô, dâu, sâu và trứng vàng quanh đây để nở thêm gà con.',
  },
  {
    title: 'Bước 3/3 · Tăng tốc & Né',
    desc: 'Giữ nút BOOST để chạy nhanh (tốn gà con). Tránh đụng đàn khác và hàng rào!',
  },
];

function isTutorialCompleted(): boolean {
  try {
    return localStorage.getItem(GAME_CONFIG.onboarding.tutorialStorageKey) === '1';
  } catch {
    return false;
  }
}

function markTutorialCompleted() {
  try {
    localStorage.setItem(GAME_CONFIG.onboarding.tutorialStorageKey, '1');
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export function UI() {
  const { gameState, playerId, joinGame } = useGameStore();
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [showMenu, setShowMenu] = useState(true);
  const [muted, setMuted] = useState(() => farmAudio.isMuted());
  const [tutorialStep, setTutorialStep] = useState<number | null>(() =>
    isTutorialCompleted() ? null : 0
  );

  useEffect(() => {
    const handleVisibility = () => {
      farmAudio.pauseForHidden(document.hidden);
    };
    const handleFirstGesture = () => {
      if (!farmAudio.isMuted()) {
        farmAudio.unlockAndStart();
      }
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  const player = playerId && gameState ? gameState.players[playerId] : null;
  const isAlive = player?.state === 'alive';
  const isDead = player?.state === 'dead';
  const chickCount = isAlive && player ? getChickCount(player.score) : 0;
  const canBoost = isAlive && player ? canFlockBoost(player.score) : false;
  const shieldRemainingSec =
    isAlive && player && gameState
      ? Math.max(0, Math.ceil(((player.invulnerableUntil || 0) - gameState.serverTime) / 1000))
      : 0;

  // Poll lightweight tutorialSignals only while the player is alive in their first match
  useEffect(() => {
    if (!isAlive || tutorialStep === null) return;
    let step3Elapsed = 0;
    const interval = window.setInterval(() => {
      if (tutorialStep === 0 && tutorialSignals.steerSeconds >= GAME_CONFIG.onboarding.tutorialSteerRequiredSec) {
        setTutorialStep(1);
      } else if (tutorialStep === 1 && tutorialSignals.eatenCount >= GAME_CONFIG.onboarding.tutorialEatRequiredCount) {
        setTutorialStep(2);
      } else if (tutorialStep === 2) {
        step3Elapsed += 0.2;
        if (
          tutorialSignals.boostSeconds >= GAME_CONFIG.onboarding.tutorialBoostRequiredSec ||
          step3Elapsed >= GAME_CONFIG.onboarding.tutorialStep3AutoHideSec
        ) {
          markTutorialCompleted();
          setTutorialStep(null);
        }
      }
    }, 200);
    return () => window.clearInterval(interval);
  }, [isAlive, tutorialStep]);

  const handleDismissTutorial = () => {
    markTutorialCompleted();
    setTutorialStep(null);
  };

  const handleJoin = () => {
    setShowMenu(false);
    resetTutorialSignals();
    if (!isTutorialCompleted()) {
      setTutorialStep(0);
    }
    farmAudio.playStart();
    joinGame(playerName.trim() || undefined);
  };

  const handleToggleAudio = () => {
    const nextMuted = farmAudio.toggleMute();
    setMuted(nextMuted);
  };

  const handleOpenNewTab = () => {
    window.open(window.location.href, '_blank');
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between select-none">
      {/* Multi-touch floating joystick & boost button */}
      {isAlive && player && (
        <TouchControls color={player.color} canBoost={canBoost} />
      )}

      {/* Top Bar */}
      <div
        className="flex justify-between items-start relative z-20 px-3 sm:px-5"
        style={{
          paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex items-center gap-2 sm:gap-2.5 z-10 pointer-events-none">
          <div className="bg-[#fff9ea]/95 rounded-2xl p-1 sm:p-1.5 border border-[#8c5830]/25 shadow-md">
            <ChickenEmblem size={32} />
          </div>
          <div className="flex flex-col leading-tight">
            <h1
              className="text-lg sm:text-2xl font-extrabold text-[#fff9ea] tracking-tight whitespace-nowrap"
              style={{
                fontFamily: 'var(--font-display)',
                textShadow: '0 2px 0 #7c3f14, 0 4px 10px rgba(45, 70, 20, 0.45)',
              }}
            >
              Hungry Chicken
            </h1>
            {isAlive && (
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#fff9ea] tabular-nums"
                  style={{ textShadow: '0 1px 3px rgba(36, 58, 16, 0.7)' }}
                >
                  <span>Điểm: {Math.floor(player.score)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Gà con: {chickCount}</span>
                </div>
                {shieldRemainingSec > 0 && (
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#fef08a]/95 border border-[#b45309]/40 text-[#713f12] text-[11px] font-extrabold tabular-nums shadow-sm">
                    <Shield size={11} className="fill-[#facc15] text-[#b45309]" />
                    <span>Bất tử {shieldRemainingSec}s</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Desktop quiet control hint */}
        {isAlive && (
          <div
            className="hidden md:flex items-center gap-2 text-xs font-medium text-[#fff9ea]/95 mt-2 pointer-events-none"
            style={{ textShadow: '0 1px 3px rgba(36, 58, 16, 0.7)' }}
          >
            <span>A / D hoặc kéo chuột để di chuyển</span>
            <span aria-hidden="true">·</span>
            <span>Space để tăng tốc</span>
          </div>
        )}

        {/* Right Top Actions */}
        <div className="flex items-center gap-2 z-20 pointer-events-auto">
          <button
            onClick={handleToggleAudio}
            aria-label={muted ? 'Bật nhạc và âm thanh' : 'Tắt nhạc và âm thanh'}
            title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="flex items-center justify-center w-9 h-9 bg-[#fff9ea]/95 hover:bg-[#fef3c7] active:bg-[#fde68a] rounded-xl text-[#3c2415] border border-[#8c5830]/25 shadow-md touch-manipulation transition-colors"
          >
            {muted ? <VolumeX size={16} className="text-[#9ca3af]" /> : <Volume2 size={16} className="text-[#d97706]" />}
          </button>

          {gameState && gameState.leaderboard.length > 0 && (() => {
            const rankIdx = gameState.leaderboard.findIndex((e) => e.id === playerId);
            return (
              <button
                onClick={() => setShowLeaderboard((prev) => !prev)}
                className="sm:hidden flex items-center gap-1.5 px-3 py-1.5 h-9 bg-[#fff9ea]/95 active:bg-[#fde68a] rounded-xl text-[#3c2415] text-xs font-bold border border-[#8c5830]/25 shadow-md touch-manipulation whitespace-nowrap"
              >
                <Trophy size={14} className="text-[#d97706]" />
                <span className="tabular-nums">{rankIdx >= 0 ? `#${rankIdx + 1}` : 'Top'}</span>
                {showLeaderboard ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            );
          })()}

          <button
            onClick={handleOpenNewTab}
            className="hidden sm:flex items-center gap-1.5 px-3.5 h-9 bg-[#fff9ea]/95 hover:bg-[#fef3c7] rounded-xl text-[#3c2415] text-xs font-bold transition-colors border border-[#8c5830]/25 shadow-md whitespace-nowrap"
          >
            <ExternalLink size={14} />
            <span>Mở tab mới</span>
          </button>
        </div>
      </div>

      {/* Compact 3-Step First-Time Tutorial Card */}
      <AnimatePresence>
        {isAlive && tutorialStep !== null && TUTORIAL_STEPS[tutorialStep] && (
          <motion.div
            key={tutorialStep}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="fixed left-1/2 -translate-x-1/2 z-20 w-[calc(100%-1.5rem)] max-w-sm pointer-events-none"
            style={{ top: 'max(4.4rem, calc(env(safe-area-inset-top) + 3.8rem))' }}
          >
            <div className="bg-[#fff9ea]/95 border-2 border-[#d97706]/60 rounded-2xl px-4 py-2.5 shadow-lg flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span
                    className="text-xs font-extrabold text-[#b45309] uppercase tracking-wide"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {TUTORIAL_STEPS[tutorialStep].title}
                  </span>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {TUTORIAL_STEPS.map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-1.5 h-1.5 rounded-full ${
                          idx <= tutorialStep ? 'bg-[#f59e0b]' : 'bg-[#d6c2a1]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs font-semibold text-[#3c2415] leading-snug">
                  {TUTORIAL_STEPS[tutorialStep].desc}
                </p>
              </div>
              <button
                onClick={handleDismissTutorial}
                className="pointer-events-auto shrink-0 text-[11px] font-bold text-[#8c5830] hover:text-[#3c2415] px-2 py-1 rounded-lg bg-[#f5ebd1] hover:bg-[#fde68a] transition-colors touch-manipulation"
              >
                Bỏ qua
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Farm Leaderboard */}
      {gameState && gameState.leaderboard.length > 0 && (
        <div
          className={`fixed z-20 pointer-events-auto bg-[#fff9ea]/92 rounded-2xl border border-[#8c5830]/25 shadow-lg ${
            showLeaderboard ? 'block' : 'hidden sm:block'
          } w-48 sm:w-60 p-3 sm:p-4`}
          style={{
            top: 'max(4.2rem, calc(env(safe-area-inset-top) + 3.6rem))',
            right: 'max(0.75rem, env(safe-area-inset-right))',
          }}
        >
          <div className="flex items-center gap-2 mb-2.5 text-[#3c2415] font-bold text-xs sm:text-sm border-b border-[#8c5830]/15 pb-2">
            <Trophy size={15} className="text-[#d97706]" />
            <h2 style={{ fontFamily: 'var(--font-display)' }} className="text-sm sm:text-base leading-none">
              Bảng xếp hạng
            </h2>
          </div>
          <div className="flex flex-col gap-1.5 max-h-48 sm:max-h-72 overflow-y-auto">
            {gameState.leaderboard.map((entry, i) => (
              <div
                key={entry.id}
                className={`flex justify-between items-center text-xs sm:text-sm px-1.5 py-0.5 rounded-lg ${
                  entry.id === playerId ? 'bg-[#fde68a]/65 font-bold' : ''
                }`}
              >
                <div className="flex items-center gap-1.5 truncate">
                  <span className="text-[#8c5830]/75 w-4 tabular-nums font-semibold">
                    {i + 1}.
                  </span>
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#8c5830]/35"
                    style={{ backgroundColor: entry.color }}
                    aria-hidden="true"
                  />
                  <span className="text-[#3c2415] truncate max-w-[96px] sm:max-w-[125px]">
                    {entry.name}
                  </span>
                </div>
                <span className="font-semibold text-[#b45309] tabular-nums">{entry.score}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Illustrated Farm Main Menu */}
      <AnimatePresence>
        {(!player || showMenu) && !isAlive && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40"
          >
            <MainMenu
              playerName={playerName}
              onChangeName={setPlayerName}
              onPlay={handleJoin}
              muted={muted}
              onToggleAudio={handleToggleAudio}
              leaderboard={gameState?.leaderboard ?? []}
              playerId={playerId}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Over Overlay */}
      <AnimatePresence>
        {isDead && !showMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto bg-[#2a4a1c]/40"
          >
            <div className="bg-[#fff9ea]/96 p-6 sm:p-8 rounded-3xl border-[3px] border-[#7a3408]/80 shadow-2xl max-w-md w-full flex flex-col items-center gap-4 sm:gap-5">
              <ChickenEmblem size={68} />

              <div className="text-center space-y-1">
                <h2
                  className="text-3xl sm:text-4xl font-extrabold text-[#dc2626] leading-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {player.deathReason === 'fence' ? 'Đụng hàng rào rồi!' : 'Đụng phải đàn khác!'}
                </h2>
                <p className="text-[#5c3d24] text-sm sm:text-base font-medium tabular-nums">
                  Điểm cuối: <strong className="text-[#b45309]">{Math.floor(player.score)}</strong>
                  {' · '}
                  Gà con: <strong className="text-[#b45309]">{getChickCount(player.score)}</strong>
                </p>
              </div>

              <div className="w-full py-2.5 px-3 rounded-2xl bg-[#f5ebd1]/80 border border-[#8c5830]/15">
                <FoodLegend />
              </div>

              <div className="w-full flex flex-col gap-2.5">
                <button
                  onClick={handleJoin}
                  className="w-full py-3.5 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#4a2104] font-extrabold text-xl rounded-full border-2 border-[#7a3408] shadow-[0_5px_0_#9a4008] active:translate-y-1 transition-all flex items-center justify-center gap-2 touch-manipulation"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  <RotateCcw size={20} strokeWidth={2.6} />
                  <span>CHƠI LẠI</span>
                </button>
                <button
                  onClick={() => setShowMenu(true)}
                  className="w-full py-2.5 bg-[#f5ebd1] hover:bg-[#fde68a] text-[#4a2104] font-extrabold text-sm rounded-xl border border-[#8c5830]/25 transition-colors flex items-center justify-center gap-2 touch-manipulation"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  <Home size={16} />
                  <span>VỀ MENU</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
