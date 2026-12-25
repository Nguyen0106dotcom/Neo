/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type FoodKind = 'corn' | 'seed' | 'berry' | 'worm' | 'golden_egg';

export interface FoodDef {
  color: string;
  value: number;
  weight: number;
}

/**
 * Centralized balance & gameplay configuration for Hungry Chicken.
 * Tune all numbers for core rules, onboarding, and bots from this single file.
 */
export const GAME_CONFIG = {
  world: {
    size: 150,
    tickRate: 60,
    /** Distance from visual fence line inside which the hen triggers fence hit */
    fenceCollisionInset: 1.2,
    /** Max safe spawn offset inside the fence so players never spawn on the border */
    spawnSafeEdgeMargin: 18,
    /** Hard cap on segments sent per player update */
    maxSegments: 4000,
  },

  movement: {
    baseSpeed: 15,
    boostSpeed: 30,
    turnSpeed: Math.PI * 3, // Radians per second
    segmentSpacing: 0.5,
    /** Client-to-server player state sync throttle (ms) */
    stateSyncIntervalMs: 50,
  },

  flock: {
    /** Starting score when joining (12 -> 3 chicks with a 2-point boost buffer) */
    initialScore: 12,
    /** Minimum score floor for the mother hen alone (0 chicks) */
    minScoreFloor: 1,
    /** Score points represented by 1 baby chick */
    scorePerChick: 3,
    /** Visual spacing between rendered baby chicks along the trail */
    chickVisualSpacing: 1.12,
    /** Max instanced baby chicks rendered per flock */
    maxRenderedChicks: 350,
    /** Head-to-body collision distance squared (radius = 1.5) */
    collisionDistanceSq: 2.25,
    /** Whether hitting the perimeter wooden fence kills the hen (after spawn shield) */
    fenceKillsPlayer: true,
    /** Distance behind the tail where a dropped chick food orb appears */
    dropBehindTailOffset: 0.85,
    /** Random scatter radius when a flock dies and drops food */
    deathDropScatter: 1.1,
    /** Minimum death drop food count so even small flocks reward attackers */
    minDeathDrops: 2,
  },

  boost: {
    /** Player needs at least this many chicks to start or continue boosting */
    minChicksToBoost: 1,
    /** Score drained per second while boosting (1 chick every ~1.25s) */
    drainScorePerSec: 2.4,
    /** Food kind dropped behind the flock whenever a chick is spent boosting */
    dropFoodKind: 'corn' as FoodKind,
    /** Point value of the food orb dropped by boosting (lower than chick cost to prevent infinite loops) */
    dropFoodValue: 1,
    /** Dust puff spawn interval while boosting (seconds) */
    dustIntervalSec: 0.055,
  },

  food: {
    maxOrbs: 320,
    initialOrbs: 160,
    randomSpawnChancePerTick: 0.2,
    pickupRadiusSq: 4.3,
    goldenEggPickupRadiusSq: 5.4,
    defs: {
      corn: { color: '#ffca28', value: 1, weight: 44 },
      seed: { color: '#5c4033', value: 1, weight: 26 },
      berry: { color: '#ef4444', value: 2, weight: 16 },
      worm: { color: '#f472b6', value: 3, weight: 11 },
      golden_egg: { color: '#fbbf24', value: 5, weight: 3 },
    } as Record<FoodKind, FoodDef>,
  },

  onboarding: {
    /** 5 seconds of spawn invulnerability when entering a match */
    invulnerableDurationMs: 5000,
    /** Final window of invulnerability during which the shield blinks faster */
    invulnerableWarnMs: 1500,
    /** Generous cluster of tasty food spawned around the player's starting point */
    spawnFoodClusterCount: 16,
    spawnFoodMinRadius: 4.5,
    spawnFoodMaxRadius: 15.5,
    spawnFoodKinds: ['corn', 'corn', 'corn', 'berry', 'seed', 'worm'] as FoodKind[],
    /** How long a newly joined player counts as a "newbie" to nearby bots */
    newbieGraceMs: 18000,
    /** Players below this score also receive gentler bot behavior nearby */
    newbieScoreThreshold: 22,
    /** localStorage key tracking completion of the 3-step first-time tutorial */
    tutorialStorageKey: 'hungry_chicken_tutorial_done_v1',
    /** Minimum steering duration (sec) to complete Tutorial Step 1 */
    tutorialSteerRequiredSec: 0.8,
    /** Minimum food items eaten to complete Tutorial Step 2 */
    tutorialEatRequiredCount: 1,
    /** Boost duration (sec) OR auto-complete timeout (sec) for Tutorial Step 3 */
    tutorialBoostRequiredSec: 0.35,
    tutorialStep3AutoHideSec: 7,
  },

  bots: {
    /** Target minimum alive flocks (humans + bots) in the meadow */
    minTotalAliveFlocks: 6,
    /** Hard cap on simultaneous AI bots */
    maxBots: 5,
    /** Delay before replacing a defeated bot (ms) */
    respawnDelayMs: 2500,
    /** Starting score for bots */
    initialScore: 10,
    /** Normal bot cruise speed */
    baseSpeed: 12.2,
    /** Slower, friendlier bot speed when near a new/low-score player */
    nearNewbieSpeed: 8.2,
    /** Normal bot turn speed (rad/sec) */
    turnSpeed: Math.PI * 1.9,
    /** Gentler turn speed near a new player (rad/sec) */
    nearNewbieTurnSpeed: Math.PI * 1.25,
    /** Distance inside which a bot switches to gentle behavior near a newbie */
    nearNewbieRadius: 26,
    /** Distance inside which bots look for nearby food */
    foodSearchRadius: 26,
    /** Distance from fence where bots steer back inward */
    fenceAvoidMargin: 10,
    /** Distance from other flocks where bots start steering away */
    flockAvoidRadius: 6.5,
    /** Interval for slight random wandering when no food is close (ms) */
    wanderIntervalMs: 1800,
    names: [
      'Gà Mơ',
      'Bông Cúc',
      'Mào Đỏ',
      'Lông Vàng',
      'Chíp Chíp',
      'Mía Ngọt',
      'Đậu Đỏ',
      'Bắp Rang',
      'Tí Tẹo',
      'Hạt Tiêu',
    ],
  },

  scarfColors: [
    '#e63946', // classic red checkered scarf
    '#2563eb', // cobalt blue
    '#8b5cf6', // royal purple
    '#10b981', // emerald green
    '#f97316', // bright tangerine
    '#ec4899', // berry pink
    '#06b6d4', // vivid teal
    '#d97706', // harvest amber
  ],
} as const;

export function getChickCount(score: number): number {
  return Math.max(0, Math.floor((score - GAME_CONFIG.flock.minScoreFloor) / GAME_CONFIG.flock.scorePerChick));
}

export function canFlockBoost(score: number): boolean {
  return getChickCount(score) >= GAME_CONFIG.boost.minChicksToBoost;
}
