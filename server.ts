/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import { createServer as createViteServer } from 'vite';
import { Server } from 'socket.io';
import { createServer } from 'http';
import { v4 as uuidv4 } from 'uuid';
import { GAME_CONFIG, getChickCount } from './src/shared/config.ts';
import {
  GameState,
  FoodKind,
  DeathReason,
  Player,
} from './src/shared/types.ts';

const app = express();
app.set('trust proxy', 2);
const httpServer = createServer(app);
const io = new Server(httpServer, {
  allowRequest: (req, cb) => {
    const ok = isAllowedWsOrigin(req);
    cb(ok ? null : 'Origin not allowed', ok);
  },
  cors: {
    origin: (origin, cb) => {
      if (!origin || typeof origin !== 'string') return cb(new Error('Origin required'));
      try {
        const parsed = new URL(origin);
        const h = parsed.hostname.toLowerCase();
        const appUrl = (process.env.APP_URL || '').trim();
        if (appUrl) {
          try {
            if (parsed.origin === new URL(appUrl).origin) return cb(null, true);
          } catch {}
        }
        const isCloudRun = Boolean(process.env.K_SERVICE || appUrl);
        if (!isCloudRun && (h === 'localhost' || h === '127.0.0.1')) return cb(null, true);
        if (h === 'ai.studio' || h.endsWith('.ai.studio') || h === 'aistudio.google.com') {
          return cb(null, true);
        }
      } catch {}
      return cb(new Error('Origin not allowed'));
    },
  },
  maxHttpBufferSize: 256 * 1024,
});

const PORT = Number(process.env.PORT) || 3000;
const { world, movement, flock, food, onboarding, bots, scarfColors, boost } = GAME_CONFIG;
const FENCE_BOUNDARY = world.size / 2 - world.fenceCollisionInset;

const isFiniteNum = (v: any): v is number => typeof v === 'number' && Number.isFinite(v);
const isValidSegment = (s: any) =>
  !!s && typeof s === 'object' && isFiniteNum(s.x) && isFiniteNum(s.y);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const FOOD_DEFS = food.defs;
const FOOD_KEYS = Object.keys(FOOD_DEFS) as FoodKind[];
const TOTAL_FOOD_WEIGHT = FOOD_KEYS.reduce((sum, key) => sum + FOOD_DEFS[key].weight, 0);

function pickRandomFoodKind(): FoodKind {
  let roll = Math.random() * TOTAL_FOOD_WEIGHT;
  for (const kind of FOOD_KEYS) {
    roll -= FOOD_DEFS[kind].weight;
    if (roll <= 0) return kind;
  }
  return 'corn';
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

const state: GameState = {
  players: {},
  orbs: {},
  leaderboard: [],
  serverTime: Date.now(),
};

const HARD_MAX_ORBS = food.maxOrbs + 80;

function spawnOrb(
  x?: number,
  y?: number,
  value?: number,
  color?: string,
  force = false,
  kind?: FoodKind
) {
  const orbIds = Object.keys(state.orbs);
  if (!force && orbIds.length >= food.maxOrbs) return;
  if (force && orbIds.length >= HARD_MAX_ORBS) {
    delete state.orbs[orbIds[0]];
  }
  const chosenKind = kind ?? pickRandomFoodKind();
  const def = FOOD_DEFS[chosenKind];
  const halfSafe = world.size / 2 - 4;
  const ox = x !== undefined ? clamp(x, -halfSafe, halfSafe) : (Math.random() - 0.5) * (world.size - 8);
  const oy = y !== undefined ? clamp(y, -halfSafe, halfSafe) : (Math.random() - 0.5) * (world.size - 8);
  const id = uuidv4();
  state.orbs[id] = {
    id,
    x: ox,
    y: oy,
    value: value ?? def.value,
    color: color ?? def.color,
    kind: chosenKind,
  };
}

function spawnWelcomeFoodCluster(centerX: number, centerY: number) {
  const pool = onboarding.spawnFoodKinds;
  const count = onboarding.spawnFoodClusterCount;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
    const dist =
      onboarding.spawnFoodMinRadius +
      Math.random() * (onboarding.spawnFoodMaxRadius - onboarding.spawnFoodMinRadius);
    const kind = pool[i % pool.length];
    const def = FOOD_DEFS[kind];
    spawnOrb(
      centerX + Math.cos(angle) * dist,
      centerY + Math.sin(angle) * dist,
      def.value,
      def.color,
      true,
      kind
    );
  }
}

function dropFlockAsFood(player: Player) {
  if (!player.segments.length) return;
  const chickCount = Math.max(flock.minDeathDrops, getChickCount(player.score));
  const totalSegs = player.segments.length;
  for (let i = 0; i < chickCount; i++) {
    const segIdx = Math.min(totalSegs - 1, Math.floor((i / chickCount) * totalSegs));
    const seg = player.segments[segIdx];
    const jitterAngle = Math.random() * Math.PI * 2;
    const jitterDist = Math.random() * flock.deathDropScatter;
    const dropKind: FoodKind = i > 0 && i % 4 === 0 ? 'berry' : 'corn';
    const def = FOOD_DEFS[dropKind];
    spawnOrb(
      seg.x + Math.cos(jitterAngle) * jitterDist,
      seg.y + Math.sin(jitterAngle) * jitterDist,
      def.value,
      def.color,
      true,
      dropKind
    );
  }
}

function findSafeSpawnPoint(): { x: number; y: number; angle: number } {
  const span = Math.max(10, world.size - world.spawnSafeEdgeMargin * 2);
  let best = {
    x: (Math.random() - 0.5) * span,
    y: (Math.random() - 0.5) * span,
  };
  let bestMinDistSq = -1;

  for (let attempt = 0; attempt < 10; attempt++) {
    const cx = (Math.random() - 0.5) * span;
    const cy = (Math.random() - 0.5) * span;
    let minDistSq = Infinity;
    for (const id in state.players) {
      const p = state.players[id];
      if (p.state !== 'alive' || p.segments.length === 0) continue;
      const dx = cx - p.segments[0].x;
      const dy = cy - p.segments[0].y;
      const dSq = dx * dx + dy * dy;
      if (dSq < minDistSq) minDistSq = dSq;
    }
    if (minDistSq > bestMinDistSq) {
      bestMinDistSq = minDistSq;
      best = { x: cx, y: cy };
    }
    if (minDistSq >= 18 * 18) break;
  }

  // Face gently toward the meadow center so first-timers never rush straight into a fence
  const toCenterAngle = Math.atan2(-best.y, -best.x);
  const angle = toCenterAngle + (Math.random() - 0.5) * 1.1;
  return { x: best.x, y: best.y, angle };
}

function isPlayerNewbie(player: Player, now: number): boolean {
  if (player.isBot) return false;
  return (
    player.score < onboarding.newbieScoreThreshold ||
    now - player.spawnedAt < onboarding.newbieGraceMs
  );
}

// Initial farm foods scattered across the meadow
for (let i = 0; i < food.initialOrbs; i++) {
  spawnOrb();
}

let chickenCounter = 1;
let scarfCounter = 0;
let botNameCounter = 0;
let botRespawnTimer = 0;
const lastBoostDropBySocket = new Map<string, number>();

interface BotBrain {
  wanderAngle: number;
  nextWanderAt: number;
}
const botBrains = new Map<string, BotBrain>();

function spawnBot(now: number) {
  const id = `bot-${uuidv4()}`;
  const name = bots.names[botNameCounter++ % bots.names.length];
  const color = scarfColors[scarfCounter++ % scarfColors.length];
  const { x: startX, y: startY, angle } = findSafeSpawnPoint();

  const segments = [];
  for (let i = 0; i < bots.initialScore; i++) {
    segments.push({
      x: startX - Math.cos(angle) * i * movement.segmentSpacing,
      y: startY - Math.sin(angle) * i * movement.segmentSpacing,
    });
  }

  state.players[id] = {
    id,
    name,
    color,
    segments,
    score: bots.initialScore,
    isBoosting: false,
    state: 'alive',
    currentAngle: angle,
    inputs: { left: false, right: false, boost: false },
    isBot: true,
    spawnedAt: now,
    invulnerableUntil: now + onboarding.invulnerableDurationMs,
  };

  botBrains.set(id, {
    wanderAngle: angle,
    nextWanderAt: now + bots.wanderIntervalMs * (0.6 + Math.random() * 0.8),
  });
}

function updateBots(dt: number, now: number) {
  let aliveTotal = 0;
  let aliveBots = 0;
  const newbieHeads: { x: number; y: number }[] = [];

  for (const id in state.players) {
    const p = state.players[id];
    if (p.state !== 'alive') continue;
    aliveTotal++;
    if (p.isBot) {
      aliveBots++;
    } else if (isPlayerNewbie(p, now) && p.segments.length > 0) {
      newbieHeads.push(p.segments[0]);
    }
  }

  // Keep the meadow lively by spawning friendly bots when fewer than minTotalAliveFlocks are active
  if (aliveTotal < bots.minTotalAliveFlocks && aliveBots < bots.maxBots) {
    botRespawnTimer -= dt * 1000;
    if (botRespawnTimer <= 0) {
      spawnBot(now);
      botRespawnTimer = bots.respawnDelayMs;
    }
  } else {
    botRespawnTimer = Math.min(botRespawnTimer, 600);
  }

  for (const id in state.players) {
    const bot = state.players[id];
    if (!bot.isBot || bot.state !== 'alive' || bot.segments.length === 0) continue;

    let brain = botBrains.get(id);
    if (!brain) {
      brain = { wanderAngle: bot.currentAngle, nextWanderAt: now + bots.wanderIntervalMs };
      botBrains.set(id, brain);
    }

    const head = bot.segments[0];
    const isShielded = now < bot.invulnerableUntil;

    // Detect if this bot is close to a new or low-score human player -> go slow & gentle!
    let nearestNewbie: { x: number; y: number; dist: number } | null = null;
    for (const nh of newbieHeads) {
      const dist = Math.hypot(nh.x - head.x, nh.y - head.y);
      if (dist < bots.nearNewbieRadius && (!nearestNewbie || dist < nearestNewbie.dist)) {
        nearestNewbie = { x: nh.x, y: nh.y, dist };
      }
    }

    const speed = nearestNewbie ? bots.nearNewbieSpeed : bots.baseSpeed;
    const turnRate = nearestNewbie ? bots.nearNewbieTurnSpeed : bots.turnSpeed;
    bot.isBoosting = false;

    // 1. Soft steering vector: start with wander / food goal
    let desiredX = Math.cos(brain.wanderAngle);
    let desiredY = Math.sin(brain.wanderAngle);

    if (now >= brain.nextWanderAt) {
      brain.wanderAngle = bot.currentAngle + (Math.random() - 0.5) * 1.6;
      brain.nextWanderAt = now + bots.wanderIntervalMs * (0.7 + Math.random() * 0.8);
    }

    // Look for nearest tasty orb
    let bestFoodDistSq = bots.foodSearchRadius * bots.foodSearchRadius;
    let bestFoodX = 0;
    let bestFoodY = 0;
    let foundFood = false;
    for (const orbId in state.orbs) {
      const orb = state.orbs[orbId];
      const dx = orb.x - head.x;
      const dy = orb.y - head.y;
      const dSq = dx * dx + dy * dy;
      const weightedSq = dSq / (1 + orb.value * 0.25);
      if (weightedSq < bestFoodDistSq) {
        bestFoodDistSq = weightedSq;
        bestFoodX = dx;
        bestFoodY = dy;
        foundFood = true;
      }
    }
    if (foundFood) {
      const len = Math.hypot(bestFoodX, bestFoodY) || 1;
      desiredX = (bestFoodX / len) * 1.35;
      desiredY = (bestFoodY / len) * 1.35;
    }

    // 2. Steer gently away from nearby newbies so bots never bully or cut off new players
    if (nearestNewbie && nearestNewbie.dist < bots.nearNewbieRadius * 0.62) {
      const awayX = head.x - nearestNewbie.x;
      const awayY = head.y - nearestNewbie.y;
      const awayLen = Math.hypot(awayX, awayY) || 1;
      const strength = 1.6 * (1 - nearestNewbie.dist / (bots.nearNewbieRadius * 0.62));
      desiredX += (awayX / awayLen) * strength;
      desiredY += (awayY / awayLen) * strength;
    }

    // 3. Avoid other flocks (sampled for fast server tick)
    const avoidRadSq = bots.flockAvoidRadius * bots.flockAvoidRadius;
    let avoidX = 0;
    let avoidY = 0;
    for (const otherId in state.players) {
      if (otherId === id) continue;
      const other = state.players[otherId];
      if (other.state !== 'alive') continue;
      for (let i = 0; i < other.segments.length; i += 2) {
        const seg = other.segments[i];
        const dx = head.x - seg.x;
        const dy = head.y - seg.y;
        const dSq = dx * dx + dy * dy;
        if (dSq > 0.01 && dSq < avoidRadSq) {
          const d = Math.sqrt(dSq);
          const push = (1 - d / bots.flockAvoidRadius) * 2.8;
          avoidX += (dx / d) * push;
          avoidY += (dy / d) * push;
        }
      }
    }
    desiredX += avoidX;
    desiredY += avoidY;

    // 4. Steer back inside the wooden fence
    const fenceLimit = FENCE_BOUNDARY - bots.fenceAvoidMargin;
    if (head.x > fenceLimit) desiredX -= 3.2 * ((head.x - fenceLimit) / bots.fenceAvoidMargin + 0.4);
    if (head.x < -fenceLimit) desiredX += 3.2 * ((-fenceLimit - head.x) / bots.fenceAvoidMargin + 0.4);
    if (head.y > fenceLimit) desiredY -= 3.2 * ((head.y - fenceLimit) / bots.fenceAvoidMargin + 0.4);
    if (head.y < -fenceLimit) desiredY += 3.2 * ((-fenceLimit - head.y) / bots.fenceAvoidMargin + 0.4);

    if (Math.abs(desiredX) > 0.001 || Math.abs(desiredY) > 0.001) {
      const targetAngle = Math.atan2(desiredY, desiredX);
      const diff = normalizeAngle(targetAngle - bot.currentAngle);
      const maxTurn = turnRate * dt;
      bot.currentAngle += Math.abs(diff) <= maxTurn ? diff : Math.sign(diff) * maxTurn;
    }

    const nextHead = {
      x: head.x + Math.cos(bot.currentAngle) * speed * dt,
      y: head.y + Math.sin(bot.currentAngle) * speed * dt,
    };

    // Check fence hit
    let botDead: DeathReason | null = null;
    if (
      Math.abs(nextHead.x) >= FENCE_BOUNDARY ||
      Math.abs(nextHead.y) >= FENCE_BOUNDARY
    ) {
      if (isShielded || !flock.fenceKillsPlayer) {
        nextHead.x = clamp(nextHead.x, -FENCE_BOUNDARY + 0.3, FENCE_BOUNDARY - 0.3);
        nextHead.y = clamp(nextHead.y, -FENCE_BOUNDARY + 0.3, FENCE_BOUNDARY - 0.3);
        bot.currentAngle = Math.atan2(-nextHead.y, -nextHead.x);
      } else {
        botDead = 'fence';
      }
    }

    // Check flock collision (skip if either bot or target is spawn-shielded)
    if (!botDead && !isShielded) {
      for (const otherId in state.players) {
        if (otherId === id) continue;
        const other = state.players[otherId];
        if (other.state !== 'alive' || now < other.invulnerableUntil) continue;
        for (const seg of other.segments) {
          const dx = nextHead.x - seg.x;
          const dy = nextHead.y - seg.y;
          if (dx * dx + dy * dy < flock.collisionDistanceSq) {
            botDead = 'flock';
            break;
          }
        }
        if (botDead) break;
      }
    }

    if (botDead) {
      bot.state = 'dead';
      bot.deathReason = botDead;
      dropFlockAsFood(bot);
      delete state.players[id];
      botBrains.delete(id);
      continue;
    }

    bot.segments.unshift(nextHead);

    // Bot collects nearby orbs
    for (const orbId in state.orbs) {
      const orb = state.orbs[orbId];
      const dx = nextHead.x - orb.x;
      const dy = nextHead.y - orb.y;
      const pickupSq = orb.kind === 'golden_egg' ? food.goldenEggPickupRadiusSq : food.pickupRadiusSq;
      if (dx * dx + dy * dy < pickupSq) {
        bot.score += orb.value;
        delete state.orbs[orbId];
      }
    }

    const targetLen = Math.max(1, Math.min(world.maxSegments, Math.floor(bot.score)));
    while (bot.segments.length > targetLen) {
      bot.segments.pop();
    }
  }
}

io.on('connection', (socket) => {
  console.log('Player connected:', socket.id);

  const safeOn = (event: string, handler: (...args: any[]) => void) => {
    socket.on(event, (...args: any[]) => {
      try {
        handler(...args);
      } catch (err) {
        console.error(`Error handling '${event}' from ${socket.id}:`, err);
      }
    });
  };

  safeOn('join', (rawName?: unknown) => {
    const cleaned =
      typeof rawName === 'string'
        ? rawName.replace(/[<>]/g, '').trim().slice(0, 16)
        : '';
    const name = cleaned || `Chicken-${chickenCounter++}`;
    const color = scarfColors[scarfCounter++ % scarfColors.length];
    const { x: startX, y: startY, angle } = findSafeSpawnPoint();
    const now = Date.now();

    const segments = [];
    for (let i = 0; i < flock.initialScore; i++) {
      segments.push({
        x: startX - Math.cos(angle) * i * movement.segmentSpacing,
        y: startY - Math.sin(angle) * i * movement.segmentSpacing,
      });
    }

    state.players[socket.id] = {
      id: socket.id,
      name,
      color,
      segments,
      score: flock.initialScore,
      isBoosting: false,
      state: 'alive',
      currentAngle: angle,
      inputs: { left: false, right: false, boost: false },
      isBot: false,
      spawnedAt: now,
      invulnerableUntil: now + onboarding.invulnerableDurationMs,
    };

    // Place plenty of yummy farm food near the player's starting point
    spawnWelcomeFoodCluster(startX, startY);

    socket.emit('init', socket.id);
  });

  safeOn(
    'update_state',
    (data: {
      segments: any[];
      score: number;
      currentAngle: number;
      isBoosting: boolean;
      state: string;
      deathReason?: DeathReason;
    }) => {
      if (!data || typeof data !== 'object') return;
      if (
        !Array.isArray(data.segments) ||
        data.segments.length > world.maxSegments ||
        !data.segments.every(isValidSegment)
      ) {
        return;
      }
      if (!isFiniteNum(data.score) || !isFiniteNum(data.currentAngle)) return;

      const player = Object.prototype.hasOwnProperty.call(state.players, socket.id)
        ? state.players[socket.id]
        : undefined;
      if (!player || player.state !== 'alive' || data.segments.length === 0) return;

      const now = Date.now();
      player.segments = data.segments.map((seg: any) => ({ x: seg.x, y: seg.y }));
      player.score = Math.max(flock.minScoreFloor, data.score);
      player.currentAngle = data.currentAngle;
      player.isBoosting = !!data.isBoosting && getChickCount(player.score) >= boost.minChicksToBoost;

      if (data.state === 'dead' && now >= player.invulnerableUntil) {
        player.state = 'dead';
        player.isBoosting = false;
        player.deathReason = data.deathReason === 'fence' ? 'fence' : 'flock';
        dropFlockAsFood(player);
      }
    }
  );

  // Drop a real food orb behind the player's tail when boosting costs a baby chick
  safeOn('drop_chick_food', (data?: { x?: number; y?: number }) => {
    const player = Object.prototype.hasOwnProperty.call(state.players, socket.id)
      ? state.players[socket.id]
      : undefined;
    if (!player || player.state !== 'alive') return;
    if (!data || !isFiniteNum(data.x) || !isFiniteNum(data.y)) return;

    const now = Date.now();
    const last = lastBoostDropBySocket.get(socket.id) ?? 0;
    if (now - last < 180) return; // gentle rate guard
    lastBoostDropBySocket.set(socket.id, now);

    const dropKind = boost.dropFoodKind;
    spawnOrb(data.x, data.y, boost.dropFoodValue, FOOD_DEFS[dropKind].color, true, dropKind);
  });

  safeOn('collect_orb', (orbId: string) => {
    if (typeof orbId !== 'string') return;
    if (Object.prototype.hasOwnProperty.call(state.orbs, orbId)) {
      delete state.orbs[orbId];
    }
  });

  safeOn('disconnect', () => {
    console.log('Player disconnected:', socket.id);
    lastBoostDropBySocket.delete(socket.id);
    const player = state.players[socket.id];
    if (player && player.state === 'alive') {
      dropFlockAsFood(player);
    }
    delete state.players[socket.id];
  });
});

// Authoritative game loop
let lastTickMs = Date.now();
setInterval(() => {
  try {
    const now = Date.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTickMs) / 1000));
    lastTickMs = now;
    state.serverTime = now;

    // Update AI bots (keep meadow populated, gentle & slow near new players)
    updateBots(dt, now);

    // Spawn random farm foods over time
    if (Math.random() < food.randomSpawnChancePerTick) {
      spawnOrb();
    }

    // Update leaderboard (humans + bots)
    state.leaderboard = Object.values(state.players)
      .filter((p) => p.state === 'alive')
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((p) => ({
        id: p.id,
        name: p.name,
        score: Math.floor(p.score),
        color: p.color,
        isBot: !!p.isBot,
      }));

    if (io.engine.clientsCount > 0) {
      io.emit('state', state);
    }
  } catch (err) {
    console.error('Game loop tick failed:', err);
  }
}, 1000 / world.tickRate);

// Seed a lively farm right at startup
const startupNow = Date.now();
for (let i = 0; i < Math.min(bots.maxBots, bots.minTotalAliveFlocks - 1); i++) {
  spawnBot(startupNow);
}

function isAllowedWsOrigin(req: any): boolean {
  const origin = req?.headers?.origin;
  if (!origin || typeof origin !== 'string') return false;
  try {
    const parsed = new URL(origin);
    const h = parsed.hostname.toLowerCase();
    const appUrl = (process.env.APP_URL || '').trim();
    if (appUrl) {
      try {
        if (parsed.origin === new URL(appUrl).origin) return true;
      } catch {}
    }
    const xfh = String(req?.headers?.['x-forwarded-host'] || '').split(',')[0].trim().toLowerCase();
    if (xfh && parsed.host.toLowerCase() === xfh) return true;
    const isCloudRun = Boolean(process.env.K_SERVICE || appUrl);
    if (!isCloudRun && (h === 'localhost' || h === '127.0.0.1')) return true;
    if (!isCloudRun) {
      const hostHeader = String(req?.headers?.host || '').split(',')[0].trim().toLowerCase();
      if (hostHeader && parsed.host.toLowerCase() === hostHeader) return true;
    }
    return h === 'ai.studio' || h.endsWith('.ai.studio') || h === 'aistudio.google.com';
  } catch {
    return false;
  }
}

async function startServer() {
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
