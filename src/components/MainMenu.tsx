/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Trophy,
  Store,
  Users,
  Volume2,
  VolumeX,
  X,
  UserRound,
  Sparkles,
} from 'lucide-react';
import { LeaderboardEntry } from '../shared/types';

interface MainMenuProps {
  playerName: string;
  onChangeName: (name: string) => void;
  onPlay: () => void;
  muted: boolean;
  onToggleAudio: () => void;
  leaderboard: LeaderboardEntry[];
  playerId: string | null;
}

type ModalKind = 'flock' | 'leaderboard' | 'shop' | 'name' | null;

/**
 * Full-bleed illustrated sunny farm backdrop featuring a classic red wooden barn,
 * white silo, split-rail wooden fence, rolling green hills, golden hay bales,
 * sunflowers, and soft sunbeams. Scales cleanly across mobile & desktop screens.
 */
function RedBarnFarmBackdrop() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
      {/* Sunny sky gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, #5ec8f8 0%, #99e2ff 42%, #dcf6ff 62%, #8ccb4f 62%, #6fb33b 100%)',
        }}
      />

      {/* Warm rotating sunbeams behind the barn */}
      <div
        className="absolute -top-24 left-1/2 -translate-x-1/2 w-[150vmax] h-[150vmax] opacity-25"
        style={{
          background:
            'repeating-conic-gradient(from 0deg, rgba(255,248,186,0.9) 0deg 10deg, transparent 10deg 24deg)',
        }}
      />

      {/* Main layered farm illustration */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        {/* Fluffy clouds */}
        <g fill="#ffffff" opacity="0.95">
          <ellipse cx="210" cy="150" rx="74" ry="30" />
          <ellipse cx="165" cy="162" rx="48" ry="24" />
          <ellipse cx="260" cy="162" rx="52" ry="22" />

          <ellipse cx="1180" cy="135" rx="86" ry="34" />
          <ellipse cx="1125" cy="150" rx="54" ry="26" />
          <ellipse cx="1240" cy="150" rx="58" ry="24" />

          <ellipse cx="480" cy="215" rx="48" ry="20" opacity="0.8" />
          <ellipse cx="960" cy="195" rx="56" ry="22" opacity="0.82" />
        </g>

        {/* Distant rolling hills */}
        <path
          d="M0 540 Q260 390 560 500 T1180 470 Q1330 430 1440 490 L1440 900 L0 900 Z"
          fill="#6ec452"
        />
        <path
          d="M0 570 Q340 455 720 535 T1440 500 L1440 900 L0 900 Z"
          fill="#7ed155"
        />

        {/* Classic Red Barn + White Silo (placed cleanly off-center on the left-back horizon) */}
        <g transform="translate(150, 295)">
          {/* Silo */}
          <rect x="208" y="60" width="66" height="190" fill="#f3efe6" stroke="#8a7968" strokeWidth="4" />
          <path d="M204 64 Q241 6 278 64 Z" fill="#c7cbd1" stroke="#6b7280" strokeWidth="4" />
          <line x1="208" y1="108" x2="274" y2="108" stroke="#9ca3af" strokeWidth="3" />
          <line x1="208" y1="156" x2="274" y2="156" stroke="#9ca3af" strokeWidth="3" />
          <line x1="208" y1="204" x2="274" y2="204" stroke="#9ca3af" strokeWidth="3" />

          {/* Barn shadow */}
          <ellipse cx="122" cy="252" rx="145" ry="20" fill="rgba(48,96,24,0.3)" />

          {/* Barn main body */}
          <path
            d="M12 124 L44 58 L112 24 L180 58 L212 124 L212 250 L12 250 Z"
            fill="#d93829"
            stroke="#7a1c14"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          {/* Subtle vertical barn plank lines */}
          <g stroke="#b92a1e" strokeWidth="3" opacity="0.7">
            <line x1="45" y1="74" x2="45" y2="248" />
            <line x1="78" y1="48" x2="78" y2="248" />
            <line x1="112" y1="30" x2="112" y2="248" />
            <line x1="146" y1="48" x2="146" y2="248" />
            <line x1="179" y1="74" x2="179" y2="248" />
          </g>

          {/* Gambrel roof with crisp white trim */}
          <path
            d="M-6 130 L40 52 L112 16 L184 52 L230 130"
            fill="none"
            stroke="#fffaf0"
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M-6 130 L40 52 L112 16 L184 52 L230 130"
            fill="none"
            stroke="#6e2319"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Loft window */}
          <rect x="86" y="78" width="52" height="44" rx="4" fill="#5c2118" stroke="#fffaf0" strokeWidth="5" />
          <line x1="86" y1="78" x2="138" y2="122" stroke="#fffaf0" strokeWidth="4" />
          <line x1="138" y1="78" x2="86" y2="122" stroke="#fffaf0" strokeWidth="4" />

          {/* Iconic white double barn doors with X crossbeams */}
          <rect x="52" y="148" width="120" height="102" rx="4" fill="#c0281b" stroke="#fffaf0" strokeWidth="7" />
          <line x1="112" y1="148" x2="112" y2="250" stroke="#fffaf0" strokeWidth="6" />
          <line x1="54" y1="150" x2="110" y2="248" stroke="#fffaf0" strokeWidth="5" />
          <line x1="110" y1="150" x2="54" y2="248" stroke="#fffaf0" strokeWidth="5" />
          <line x1="114" y1="150" x2="170" y2="248" stroke="#fffaf0" strokeWidth="5" />
          <line x1="170" y1="150" x2="114" y2="248" stroke="#fffaf0" strokeWidth="5" />

          {/* Small cupola vent on top */}
          <rect x="96" y="0" width="32" height="22" fill="#d93829" stroke="#7a1c14" strokeWidth="3" />
          <path d="M90 2 L112 -14 L134 2 Z" fill="#fffaf0" stroke="#6e2319" strokeWidth="3" />
        </g>

        {/* Rounded cheerful trees on the right */}
        <g>
          <rect x="1225" y="425" width="30" height="90" rx="8" fill="#7c4a26" />
          <circle cx="1240" cy="390" r="62" fill="#3da63c" />
          <circle cx="1198" cy="410" r="44" fill="#4fbf46" />
          <circle cx="1282" cy="412" r="42" fill="#369635" />

          <rect x="1080" y="445" width="24" height="72" rx="7" fill="#7c4a26" />
          <circle cx="1092" cy="418" r="46" fill="#4eb844" />
          <circle cx="1062" cy="432" r="32" fill="#63cf54" />
        </g>

        {/* Midground sunlit checkered meadow */}
        <path
          d="M0 600 Q480 560 960 600 T1440 580 L1440 900 L0 900 Z"
          fill="#8CCB4F"
        />
        <g opacity="0.5">
          <path d="M0 650 L1440 650 L1440 725 L0 725 Z" fill="#9DD65C" />
          <path d="M0 800 L1440 800 L1440 900 L0 900 Z" fill="#9DD65C" />
        </g>

        {/* Warm wooden split-rail fence across the pasture */}
        <g stroke="#6b3d1e" strokeWidth="3">
          <rect x="0" y="592" width="1440" height="14" fill="#b3713b" stroke="none" />
          <rect x="0" y="624" width="1440" height="14" fill="#a06130" stroke="none" />
          {[60, 220, 380, 540, 700, 860, 1020, 1180, 1340].map((px) => (
            <rect key={px} x={px} y="568" width="20" height="84" rx="5" fill="#965629" />
          ))}
        </g>

        {/* Golden hay bales on the right & left corners */}
        <g transform="translate(1150, 680)">
          <ellipse cx="44" cy="96" rx="68" ry="18" fill="rgba(42,82,22,0.28)" />
          <rect x="0" y="10" width="90" height="82" rx="34" fill="#f5c43d" stroke="#b47a14" strokeWidth="4" />
          <ellipse cx="18" cy="51" rx="20" ry="38" fill="#ffe17d" stroke="#b47a14" strokeWidth="3" />
          <circle cx="18" cy="51" r="10" fill="none" stroke="#c98e1e" strokeWidth="2.5" />
        </g>

        {/* Sunflowers framing bottom-left */}
        <g transform="translate(75, 760)">
          <line x1="20" y1="0" x2="10" y2="140" stroke="#368c32" strokeWidth="9" strokeLinecap="round" />
          <circle cx="20" cy="0" r="34" fill="#facc15" stroke="#b45309" strokeWidth="3" />
          <circle cx="20" cy="0" r="16" fill="#6b3d1e" />

          <line x1="88" y1="36" x2="82" y2="140" stroke="#368c32" strokeWidth="8" strokeLinecap="round" />
          <circle cx="88" cy="36" r="26" fill="#ffd23f" stroke="#b45309" strokeWidth="3" />
          <circle cx="88" cy="36" r="12" fill="#6b3d1e" />
        </g>

        {/* Cute wooden meadow daisies */}
        {[
          [320, 740],
          [520, 815],
          [940, 785],
          [1040, 725],
          [1330, 810],
          [240, 835],
        ].map(([fx, fy], idx) => (
          <g key={idx} transform={`translate(${fx}, ${fy})`}>
            <circle cx="0" cy="-9" r="7" fill="#ffffff" />
            <circle cx="9" cy="0" r="7" fill="#ffffff" />
            <circle cx="0" cy="9" r="7" fill="#ffffff" />
            <circle cx="-9" cy="0" r="7" fill="#ffffff" />
            <circle cx="0" cy="0" r="6" fill="#ffbe0b" />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function MainMenu({
  playerName,
  onChangeName,
  onPlay,
  muted,
  onToggleAudio,
  leaderboard,
  playerId,
}: MainMenuProps) {
  const [modal, setModal] = useState<ModalKind>(null);

  const modalTitle =
    modal === 'flock'
      ? 'Đàn gà'
      : modal === 'shop'
        ? 'Cửa hàng'
        : modal === 'leaderboard'
          ? 'Bảng xếp hạng'
          : 'Đặt tên gà';

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto flex flex-col justify-between overflow-hidden">
      <RedBarnFarmBackdrop />

      {/* Top utility controls */}
      <div
        className="relative z-10 flex items-center justify-between px-4 sm:px-6"
        style={{
          paddingTop: 'max(0.9rem, env(safe-area-inset-top))',
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <button
          onClick={() => setModal('name')}
          className="flex items-center gap-2 px-3.5 h-10 bg-[#fff9ea]/95 hover:bg-[#fef3c7] active:scale-95 rounded-2xl border-2 border-[#8c5830]/35 text-[#3c2415] text-xs sm:text-sm font-bold shadow-md transition-transform touch-manipulation whitespace-nowrap"
        >
          <UserRound size={16} className="text-[#d97706]" />
          <span className="max-w-[130px] truncate">{playerName || 'Đặt tên gà'}</span>
        </button>

        <button
          onClick={onToggleAudio}
          aria-label={muted ? 'Bật nhạc và âm thanh' : 'Tắt nhạc và âm thanh'}
          className="flex items-center justify-center w-10 h-10 bg-[#fff9ea]/95 hover:bg-[#fef3c7] active:scale-95 rounded-2xl border-2 border-[#8c5830]/35 text-[#3c2415] shadow-md transition-transform touch-manipulation"
        >
          {muted ? (
            <VolumeX size={18} className="text-[#9ca3af]" />
          ) : (
            <Volume2 size={18} className="text-[#d97706]" />
          )}
        </button>
      </div>

      {/* Center Menu Stack */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 pb-8 sm:pb-12 gap-5 sm:gap-7">
        {/* Title / Logo slot (kept clean without redrawing a custom mascot logo) */}
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="text-center flex flex-col items-center gap-1.5"
        >
          <h1
            className="text-[clamp(2.8rem,9vw,5.25rem)] font-extrabold leading-[0.94] tracking-tight text-[#FFD23F]"
            style={{
              fontFamily: 'var(--font-display)',
              WebkitTextStroke: '3px #6b2e0c',
              paintOrder: 'stroke fill',
              textShadow: '0 6px 0 #7a3408, 0 14px 28px rgba(45, 70, 18, 0.38)',
            }}
          >
            Hungry Chicken
          </h1>
        </motion.div>

        {/* Primary 3D Golden Play Button */}
        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96, y: 4 }}
          onClick={onPlay}
          className="group relative flex items-center justify-center gap-3 px-10 sm:px-14 py-4 sm:py-5 rounded-full text-[#4a2104] font-extrabold text-2xl sm:text-3xl tracking-wide border-[3px] border-[#7a3408] touch-manipulation cursor-pointer"
          style={{
            fontFamily: 'var(--font-display)',
            background: 'linear-gradient(180deg, #fff07c 0%, #ffd23f 35%, #f59e0b 100%)',
            boxShadow:
              'inset 0 4px 0 rgba(255,255,255,0.75), inset 0 -4px 0 rgba(194,95,0,0.45), 0 8px 0 #9a4008, 0 16px 32px rgba(45, 70, 18, 0.42)',
          }}
        >
          <Play size={28} fill="#4a2104" stroke="#4a2104" strokeWidth={2} />
          <span className="whitespace-nowrap">CHƠI NGAY</span>
        </motion.button>

        {/* 3 Secondary Tactile Menu Buttons */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 w-full max-w-md sm:max-w-lg px-1">
          <button
            onClick={() => setModal('flock')}
            className="flex flex-col items-center justify-center gap-1.5 py-3 sm:py-3.5 px-2 rounded-2xl bg-[#fff9ea] hover:bg-[#fef3c7] active:translate-y-1 transition-transform border-2 border-[#7a3408]/80 text-[#4a2104] touch-manipulation cursor-pointer"
            style={{
              fontFamily: 'var(--font-display)',
              boxShadow: 'inset 0 2px 0 #ffffff, 0 5px 0 #8c5830, 0 10px 18px rgba(45,70,18,0.28)',
            }}
          >
            <Users size={22} className="text-[#e63946]" />
            <span className="text-xs sm:text-sm font-extrabold whitespace-nowrap">ĐÀN GÀ</span>
          </button>

          <button
            onClick={() => setModal('leaderboard')}
            className="flex flex-col items-center justify-center gap-1.5 py-3 sm:py-3.5 px-2 rounded-2xl bg-[#fff9ea] hover:bg-[#fef3c7] active:translate-y-1 transition-transform border-2 border-[#7a3408]/80 text-[#4a2104] touch-manipulation cursor-pointer"
            style={{
              fontFamily: 'var(--font-display)',
              boxShadow: 'inset 0 2px 0 #ffffff, 0 5px 0 #8c5830, 0 10px 18px rgba(45,70,18,0.28)',
            }}
          >
            <Trophy size={22} className="text-[#d97706]" />
            <span className="text-xs sm:text-sm font-extrabold whitespace-nowrap">XẾP HẠNG</span>
          </button>

          <button
            onClick={() => setModal('shop')}
            className="flex flex-col items-center justify-center gap-1.5 py-3 sm:py-3.5 px-2 rounded-2xl bg-[#fff9ea] hover:bg-[#fef3c7] active:translate-y-1 transition-transform border-2 border-[#7a3408]/80 text-[#4a2104] touch-manipulation cursor-pointer"
            style={{
              fontFamily: 'var(--font-display)',
              boxShadow: 'inset 0 2px 0 #ffffff, 0 5px 0 #8c5830, 0 10px 18px rgba(45,70,18,0.28)',
            }}
          >
            <Store size={22} className="text-[#16a34a]" />
            <span className="text-xs sm:text-sm font-extrabold whitespace-nowrap">CỬA HÀNG</span>
          </button>
        </div>
      </div>

      {/* Subtle bottom control tip */}
      <div
        className="relative z-10 text-center px-4 pb-3"
        style={{ paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))' }}
      >
        <p
          className="text-xs sm:text-sm font-semibold text-[#fff9ea]"
          style={{ textShadow: '0 1px 3px rgba(40, 72, 18, 0.78)' }}
        >
          <span className="sm:hidden">Chạm kéo để đi · Giữ BOOST để chạy nhanh</span>
          <span className="hidden sm:inline">A / D, mũi tên hoặc kéo chuột để đi · Space / BOOST tăng tốc</span>
        </p>
      </div>

      {/* Sub-menus (Coming Soon / Live Leaderboard / Name Input) */}
      <AnimatePresence>
        {modal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2a4a1c]/50"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#fff9ea] rounded-3xl border-[3px] border-[#7a3408]/85 shadow-2xl max-w-sm w-full p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between border-b border-[#8c5830]/20 pb-3">
                <h2
                  className="text-2xl font-extrabold text-[#4a2104]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {modalTitle}
                </h2>
                <button
                  onClick={() => setModal(null)}
                  aria-label="Đóng"
                  className="w-8 h-8 rounded-full bg-[#f5ebd1] hover:bg-[#fde68a] flex items-center justify-center text-[#4a2104] touch-manipulation"
                >
                  <X size={18} />
                </button>
              </div>

              {(modal === 'flock' || modal === 'shop') && (
                <div className="py-5 text-center flex flex-col items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#fde68a] border-2 border-[#d97706]/40 flex items-center justify-center">
                    <Sparkles size={28} className="text-[#b45309]" />
                  </div>
                  <p
                    className="text-2xl font-extrabold text-[#b45309]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Sắp ra mắt
                  </p>
                  <p className="text-sm text-[#5c3d24]">
                    {modal === 'flock'
                      ? 'Tính năng tuỳ chỉnh đàn gà và bộ sưu tập gà con đang được hoàn thiện.'
                      : 'Cửa hàng khăn caro và trang phục cho gà mẹ sẽ sớm mở cửa.'}
                  </p>
                </div>
              )}

              {modal === 'leaderboard' && (
                <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                  {leaderboard.length === 0 ? (
                    <p className="py-6 text-center text-sm text-[#5c3d24]">
                      Chưa có người chơi nào trong sân. Hãy là người đầu tiên!
                    </p>
                  ) : (
                    leaderboard.map((entry, i) => (
                      <div
                        key={entry.id}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl text-sm ${
                          entry.id === playerId ? 'bg-[#fde68a]/80 font-bold' : 'bg-[#f5ebd1]/65'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="text-[#8c5830] font-bold w-5 tabular-nums">
                            {i + 1}.
                          </span>
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-[#7a3408]/40"
                            style={{ backgroundColor: entry.color }}
                            aria-hidden="true"
                          />
                          <span className="text-[#3c2415] truncate">{entry.name}</span>
                        </div>
                        <span className="font-bold text-[#b45309] tabular-nums">{entry.score}</span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {modal === 'name' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setModal(null);
                  }}
                  className="flex flex-col gap-3"
                >
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => onChangeName(e.target.value)}
                    maxLength={16}
                    autoFocus
                    placeholder="Tên chú gà của bạn"
                    className="w-full px-4 py-3 rounded-xl bg-white border-2 border-[#8c5830]/30 text-[#3c2415] placeholder:text-[#8c5830]/55 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#f59e0b]"
                  />
                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#f59e0b] hover:bg-[#fbbf24] text-[#4a2104] font-extrabold text-base border-b-4 border-[#b45309] active:border-b-0 active:translate-y-1 transition-all touch-manipulation"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Lưu tên
                  </button>
                </form>
              )}

              {modal !== 'name' && (
                <button
                  onClick={() => setModal(null)}
                  className="w-full py-2.5 rounded-xl bg-[#f5ebd1] hover:bg-[#fde68a] text-[#4a2104] font-extrabold text-sm border border-[#8c5830]/25 touch-manipulation"
                >
                  Đóng
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
