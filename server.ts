/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import express from 'express';
import { createServer as createViteServer } from 'vite';
import { Server } from 'socket.io';
import { createServer } from 'http';
import { v4 as uuidv4 } from 'uuid';
import {
  GameState,
  FoodKind,
  WORLD_SIZE,
  TICK_RATE,
  MAX_ORBS,
  INITIAL_LENGTH,
  SEGMENT_SPACING,
} from './src/shared/types.ts';

const app = express();
  app.set("trust proxy", 2);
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
  // Long snakes send many segments per update; keep a bounded but roomy limit.
  maxHttpBufferSize: 256 * 1024,
});

const MAX_SEGMENTS = 4000;
const isFiniteNum = (v: any): v is number => typeof v === 'number' && Number.isFinite(v);
const isValidSegment = (s: any) => !!s && typeof s === 'object' && isFiniteNum(s.x) && isFiniteNum(s.y);

const PORT = 3000;

const SCARF_COLORS = [
  '#e63946', // classic red checkered scarf
  '#2563eb', // cobalt blue
  '#8b5cf6', // royal purple
  '#10b981', // emerald green
  '#f97316', // bright tangerine
  '#ec4899', // berry pink
  '#06b6d4', // vivid teal
  '#d97706', // harvest amber
];

const FOOD_DEFS: Record<FoodKind, { color: string; value: number; weight: number }> = {
  corn: { color: '#ffca28', value: 1, weight: 44 },
  seed: { color: '#5c4033', value: 1, weight: 26 },
  berry: { color: '#ef4444', value: 2, weight: 16 },
  worm: { color: '#f472b6', value: 3, weight: 11 },
  golden_egg: { color: '#fbbf24', value: 5, weight: 3 },
};

const TOTAL_FOOD_WEIGHT = Object.values(FOOD_DEFS).reduce((sum, f) => sum + f.weight, 0);

function pickRandomFoodKind(): FoodKind {
  let roll = Math.random() * TOTAL_FOOD_WEIGHT;
  for (const kind of Object.keys(FOOD_DEFS) as FoodKind[]) {
    roll -= FOOD_DEFS[kind].weight;
    if (roll <= 0) return kind;
  }
  return 'corn';
}

const state: GameState = {
  players: {},
  orbs: {},
  leaderboard: [],
};

function spawnOrb(
  x?: number,
  y?: number,
  value?: number,
  color?: string,
  force = false,
  kind?: FoodKind
) {
  if (!force && Object.keys(state.orbs).length >= MAX_ORBS) return;
  const chosenKind = kind ?? pickRandomFoodKind();
  const def = FOOD_DEFS[chosenKind];
  const id = uuidv4();
  state.orbs[id] = {
    id,
    x: x ?? (Math.random() - 0.5) * (WORLD_SIZE - 8),
    y: y ?? (Math.random() - 0.5) * (WORLD_SIZE - 8),
    value: value ?? def.value,
    color: color ?? def.color,
    kind: chosenKind,
  };
}

// Initial farm foods scattered across the meadow
for (let i = 0; i < 160; i++) {
  spawnOrb();
}

let chickenCounter = 1;
let scarfCounter = 0;

io.on('connection', (socket) => {
  console.log('Player connected:', socket.id);

  // Wrap every handler so a malformed client message can never throw out of
  // the socket.io event loop and crash the process.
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
    const color = SCARF_COLORS[scarfCounter++ % SCARF_COLORS.length];
    const startX = (Math.random() - 0.5) * (WORLD_SIZE - 24);
    const startY = (Math.random() - 0.5) * (WORLD_SIZE - 24);
    const angle = Math.random() * Math.PI * 2;

    const segments = [];
    for (let i = 0; i < INITIAL_LENGTH; i++) {
      segments.push({
        x: startX - Math.cos(angle) * i * SEGMENT_SPACING,
        y: startY - Math.sin(angle) * i * SEGMENT_SPACING,
      });
    }

    state.players[socket.id] = {
      id: socket.id,
      name,
      color,
      segments,
      score: INITIAL_LENGTH,
      isBoosting: false,
      state: 'alive',
      currentAngle: angle,
      inputs: { left: false, right: false, boost: false },
    };

    socket.emit('init', socket.id);
  });

  safeOn('update_state', (data: { segments: any[], score: number, currentAngle: number, isBoosting: boolean, state: string }) => {
    if (!data || typeof data !== 'object') return;
    if (!Array.isArray(data.segments) || data.segments.length > MAX_SEGMENTS || !data.segments.every(isValidSegment)) return;
    if (!isFiniteNum(data.score) || !isFiniteNum(data.currentAngle)) return;
    const player = Object.prototype.hasOwnProperty.call(state.players, socket.id) ? state.players[socket.id] : undefined;
    if (player && player.state === 'alive' && data.segments.length > 0) {
      player.segments = data.segments.map((seg: any) => ({ x: seg.x, y: seg.y }));
      player.score = data.score;
      player.currentAngle = data.currentAngle;
      player.isBoosting = !!data.isBoosting;
      
      if (data.state === 'dead') {
        player.state = 'dead';
        // Drop tasty golden corn and occasional strawberries when a flock scatters
        player.segments.forEach((seg, i) => {
          if (i % 3 === 0) {
            const dropKind: FoodKind = i % 9 === 0 ? 'berry' : 'corn';
            spawnOrb(seg.x, seg.y, FOOD_DEFS[dropKind].value, FOOD_DEFS[dropKind].color, true, dropKind);
          }
        });
      }
    }
  });

  safeOn('collect_orb', (orbId: string) => {
    if (typeof orbId !== 'string') return;
    if (Object.prototype.hasOwnProperty.call(state.orbs, orbId)) {
      delete state.orbs[orbId];
    }
  });

  safeOn('disconnect', () => {
    console.log('Player disconnected:', socket.id);
    const player = state.players[socket.id];
    if (player && player.state === 'alive') {
      player.segments.forEach((seg, i) => {
        if (i % 3 === 0) {
          spawnOrb(seg.x, seg.y, 1, FOOD_DEFS.corn.color, true, 'corn');
        }
      });
    }
    delete state.players[socket.id];
  });
});

// Game Loop
setInterval(() => {
  try {
  // Update players (occasionally drop sunflower seeds while boosting)
  for (const id in state.players) {
    const player = state.players[id];
    if (player.state === 'alive' && player.isBoosting) {
      if (Math.random() < 0.08 && player.segments.length > 0) {
        const tail = player.segments[player.segments.length - 1];
        spawnOrb(tail.x, tail.y, 1, FOOD_DEFS.seed.color, true, 'seed');
      }
    }
  }

  // Spawn random orbs
  if (Math.random() < 0.2) {
    spawnOrb();
  }

  // Update leaderboard
  state.leaderboard = Object.values(state.players)
    .filter(p => p.state === 'alive')
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map(p => ({ id: p.id, name: p.name, score: Math.floor(p.score), color: p.color }));

  // Broadcast state
  io.emit('state', state);
  } catch (err) {
    console.error('Game loop tick failed:', err);
  }

}, 1000 / TICK_RATE);

function isAllowedWsOrigin(req: any): boolean {
  const origin = req?.headers?.origin;
  if (!origin || typeof origin !== "string") return false;
  try {
    const parsed = new URL(origin);
    const h = parsed.hostname.toLowerCase();
    const appUrl = (process.env.APP_URL || "").trim();
    if (appUrl) {
      try {
        if (parsed.origin === new URL(appUrl).origin) return true;
      } catch {}
    }
    const xfh = String(req?.headers?.["x-forwarded-host"] || "").split(",")[0].trim().toLowerCase();
    if (xfh && parsed.host.toLowerCase() === xfh) return true;
    const isCloudRun = Boolean(process.env.K_SERVICE || appUrl);
    if (!isCloudRun && (h === "localhost" || h === "127.0.0.1")) return true;
    if (!isCloudRun) {
      const hostHeader = String(req?.headers?.host || "").split(",")[0].trim().toLowerCase();
      if (hostHeader && parsed.host.toLowerCase() === hostHeader) return true;
    }
    return h === "ai.studio" || h.endsWith(".ai.studio") || h === "aistudio.google.com";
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
