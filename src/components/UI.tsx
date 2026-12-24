/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { motion, AnimatePresence } from 'framer-motion';
import { ExternalLink, Trophy, ChevronDown, ChevronUp } from 'lucide-react';
import { TouchControls } from './TouchControls';

export function UI() {
  const { gameState, playerId, joinGame } = useGameStore();
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  const player = playerId && gameState ? gameState.players[playerId] : null;
  const isAlive = player?.state === 'alive';
  const isDead = player?.state === 'dead';

  const handleOpenNewTab = () => {
    window.open(window.location.href, '_blank');
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between select-none">
      {/* Touch Joystick & Boost Button (active while playing) */}
      {isAlive && player && (
        <TouchControls color={player.color} canBoost={player.score > 10} />
      )}

      {/* Top Bar */}
      <div
        className="flex justify-between items-start relative z-20 px-3 sm:px-4"
        style={{
          paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex flex-col gap-0.5 sm:gap-1.5 z-10 pointer-events-none">
          <h1
            className="text-xl sm:text-3xl font-black text-white tracking-tighter leading-none"
            style={{ textShadow: '0 0 10px rgba(255,255,255,0.5)' }}
          >
            NEON.SNAKE
          </h1>
          {isAlive && (
            <div className="text-sm sm:text-xl font-mono text-white/85 font-bold">
              Length: {Math.floor(player.score)}
            </div>
          )}
        </div>
        
        {/* Desktop Controls Hint */}
        <div className="absolute left-1/2 -translate-x-1/2 top-3 gap-2 opacity-80 pointer-events-none hidden sm:flex">
          <div className="flex items-center gap-2 text-xs font-mono text-white bg-black/50 px-3 py-1.5 rounded-full border border-white/10">
            <span className="font-bold bg-white/20 px-1.5 py-0.5 rounded text-white">A</span>
            <span className="font-bold bg-white/20 px-1.5 py-0.5 rounded text-white">D</span>
            <span className="text-white/70 uppercase tracking-wider text-[10px]">Turn</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-white bg-black/50 px-3 py-1.5 rounded-full border border-white/10">
            <span className="font-bold bg-white/20 px-1.5 py-0.5 rounded text-white">SPACE</span>
            <span className="text-white/70 uppercase tracking-wider text-[10px]">Boost</span>
          </div>
        </div>

        {/* Right Top Actions */}
        <div className="flex items-center gap-2 z-20 pointer-events-auto">
          {/* Mobile Leaderboard Toggle */}
          {gameState && gameState.leaderboard.length > 0 && (() => {
            const rankIdx = gameState.leaderboard.findIndex((e) => e.id === playerId);
            return (
              <button
                onClick={() => setShowLeaderboard((prev) => !prev)}
                className="sm:hidden flex items-center gap-1.5 px-3 py-1.5 bg-black/60 active:bg-white/20 rounded-full text-white text-xs font-bold border border-white/15 touch-manipulation"
              >
                <Trophy size={14} className="text-yellow-400" />
                <span>{rankIdx >= 0 ? `#${rankIdx + 1}` : 'Top'}</span>
                {showLeaderboard ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            );
          })()}

          {/* Desktop New Tab */}
          <button
            onClick={handleOpenNewTab}
            className="hidden sm:flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-full text-white text-sm font-bold transition-colors border border-white/10"
          >
            <ExternalLink size={16} />
            <span>New Tab</span>
          </button>
        </div>
      </div>

      {/* Leaderboard (always visible on desktop, toggleable compact card on mobile) */}
      {gameState && gameState.leaderboard.length > 0 && (
        <div
          className={`fixed z-20 pointer-events-auto bg-black/70 rounded-2xl border border-white/10 transition-all ${
            showLeaderboard ? 'block' : 'hidden sm:block'
          } w-48 sm:w-64 p-3 sm:p-4`}
          style={{
            top: 'max(3.75rem, calc(env(safe-area-inset-top) + 3.25rem))',
            right: 'max(0.75rem, env(safe-area-inset-right))',
          }}
        >
          <div className="flex items-center gap-2 mb-2.5 sm:mb-3 text-white/85 font-semibold text-xs sm:text-sm">
            <Trophy size={16} className="text-yellow-400" />
            <h2>LEADERBOARD</h2>
          </div>
          <div className="flex flex-col gap-1.5 sm:gap-2 max-h-48 sm:max-h-72 overflow-y-auto">
            {gameState.leaderboard.map((entry, i) => (
              <div key={entry.id} className="flex justify-between items-center text-xs sm:text-sm">
                <div className="flex items-center gap-1.5 sm:gap-2 truncate">
                  <span className="text-white/40 w-4">{i + 1}.</span>
                  <span
                    style={{ color: entry.color }}
                    className={`font-medium truncate max-w-[100px] sm:max-w-[130px] ${
                      entry.id === playerId ? 'underline' : ''
                    }`}
                  >
                    {entry.name}
                  </span>
                </div>
                <span className="font-mono text-white/85">{entry.score}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Menus */}
      <AnimatePresence>
        {(!player || isDead) && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            className="absolute inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto bg-black/65"
          >
            <div className="bg-zinc-900/95 p-6 sm:p-8 rounded-3xl border border-white/10 shadow-2xl max-w-md w-full flex flex-col items-center gap-5 sm:gap-6">
              {isDead && (
                <div className="text-center">
                  <h2 className="text-3xl sm:text-4xl font-black text-red-500 mb-2">YOU DIED</h2>
                  <p className="text-white/65 text-sm sm:text-base">
                    Final Length: {Math.floor(player.score)}
                  </p>
                </div>
              )}
              
              {!isDead && (
                <div className="text-center space-y-2">
                  <h2 className="text-2xl sm:text-3xl font-black text-white">JOIN ARENA</h2>
                  <p className="text-white/65 text-xs sm:text-sm sm:hidden">
                    Chạm và kéo ngón tay để điều khiển. Nhấn giữ nút BOOST để tăng tốc.
                  </p>
                  <p className="text-white/65 text-sm hidden sm:block">
                    Steer with A/D, Left/Right, or drag anywhere. Space or BOOST to speed up.
                  </p>
                </div>
              )}
              
              <button
                onClick={joinGame}
                className="w-full py-3.5 sm:py-4 bg-white text-black font-bold text-base sm:text-lg rounded-xl hover:bg-gray-200 transition-colors active:scale-95 touch-manipulation"
              >
                {isDead ? 'RESPAWN' : 'PLAY'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
