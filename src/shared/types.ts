/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GAME_CONFIG, type FoodKind } from './config.ts';

export type { FoodKind };

export type DeathReason = 'flock' | 'fence';

export type GameState = {
  players: Record<string, Player>;
  orbs: Record<string, Orb>;
  leaderboard: LeaderboardEntry[];
  serverTime: number;
};

export type PlayerState = 'alive' | 'dead' | 'spectating';

export type Player = {
  id: string;
  name: string;
  color: string;
  segments: { x: number; y: number }[];
  score: number;
  isBoosting: boolean;
  state: PlayerState;
  currentAngle: number;
  inputs: { left: boolean; right: boolean; boost: boolean };
  isBot?: boolean;
  spawnedAt: number;
  invulnerableUntil: number;
  deathReason?: DeathReason;
};

export type Orb = {
  id: string;
  x: number;
  y: number;
  value: number;
  color: string;
  kind: FoodKind;
};

export type LeaderboardEntry = {
  id: string;
  name: string;
  score: number;
  color: string;
  isBot?: boolean;
};

// Re-export commonly used constants from centralized config for backward compatibility
export const WORLD_SIZE = GAME_CONFIG.world.size;
export const BASE_SPEED = GAME_CONFIG.movement.baseSpeed;
export const BOOST_SPEED = GAME_CONFIG.movement.boostSpeed;
export const TICK_RATE = GAME_CONFIG.world.tickRate;
export const MAX_ORBS = GAME_CONFIG.food.maxOrbs;
export const INITIAL_LENGTH = GAME_CONFIG.flock.initialScore;
export const SEGMENT_SPACING = GAME_CONFIG.movement.segmentSpacing;
export const TURN_SPEED = GAME_CONFIG.movement.turnSpeed;
