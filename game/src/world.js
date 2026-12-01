// world.js — the island itself: its shape and dense scenery, the clock and weather, the resource
// nodes that regrow, lamp and fire fuel, particles, score popups, toasts and the banner. It holds
// state and the rules of the environment; drawing lives in render.js.

import {
  CREATURE_FAMILIES,
  HEARTH,
  HORIZON_Y,
  ISLAND,
  LIGHTHOUSE,
  PALETTE,
  PHASES,
  PLAYER_SPAWN,
  SCORE,
  STATS,
  VIEW,
  WEATHER,
} from './config.js';

export const TAU = Math.PI * 2;

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function range(rng, low, high) {
  return low + (high - low) * rng();
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

/** The coast is an ellipse with three slow wobbles, so no two beaches look alike. */
export function coastWobble(angle) {
  return 1 + 0.055 * Math.sin(angle * 3 + 1.3) + 0.036 * Math.sin(angle * 5 + 0.4) + 0.018 * Math.sin(angle * 9 + 2.1);
}

export function coastPoint(angle, scale = 1) {
  const wobble = coastWobble(angle) * scale;
  return {
    x: ISLAND.cx + Math.cos(angle) * ISLAND.rx * wobble,
    y: ISLAND.cy + Math.sin(angle) * ISLAND.ry * wobble,
  };
}

/** 0 at the island's middle, 1 at the tideline, above 1 in the sea. */
export function islandNorm(x, y) {
  const u = (x - ISLAND.cx) / ISLAND.rx;
  const v = (y - ISLAND.cy) / ISLAND.ry;
  const angle = Math.atan2(v, u);
  return Math.hypot(u, v) / coastWobble(angle);
}

export function isOnIsland(x, y, margin = 0.97) {
  return islandNorm(x, y) <= margin;
}

export function clampToIsland(x, y, margin = 0.9) {
  if (isOnIsland(x, y, margin)) return { x, y };
  const u = (x - ISLAND.cx) / ISLAND.rx;
  const v = (y - ISLAND.cy) / ISLAND.ry;
  const angle = Math.atan2(v, u);
  const limit = margin * coastWobble(angle);
  const length = Math.hypot(u, v) || 1;
  return { x: ISLAND.cx + (u / length) * limit * ISLAND.rx, y: ISLAND.cy + (v / length) * limit * ISLAND.ry };
}

export function phaseOf(world) {
  return PHASES[world.time.phase];
}

export function isNight(world) {
  return phaseOf(world).id === 'night';
}

export function isDusk(world) {
  return phaseOf(world).id === 'dusk';
}

export function darknessOf(world) {
  const phase = phaseOf(world).id;
  if (phase === 'night') return 1;
  if (phase === 'dusk') return 0.62;
  if (phase === 'morning') return 0.12;
  return 0;
}

export function isBeamOn(world) {
  return world.lampFuel > 0 && (isNight(world) || isDusk(world));
}

export function beamPower(world) {
  if (!isBeamOn(world)) return 0;
  const fuel = world.lampFuel / STATS.fuelMax;
  return 0.45 + 0.55 * clamp(fuel * 1.6, 0, 1);
}

export function beamContains(world, x, y, padding = 0) {
  if (!isBeamOn(world)) return false;
  const dx = x - LIGHTHOUSE.beamX;
  const dy = y - LIGHTHOUSE.beamY;
  const distance = Math.hypot(dx, dy);
  if (distance > STATS.beamRadius + padding || distance < 20) return false;
  const spread = STATS.beamHalfAngle * (1 + padding / 260);
  return Math.abs(angleDelta(world.beam.angle, Math.atan2(dy, dx))) <= spread;
}

export function litFires(world) {
  return world.fires.filter((fire) => fire.lit && fire.fuel > 0);
}

export function nearestFire(world, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const fire of litFires(world)) {
    const d = dist(x, y, fire.x, fire.y);
    if (d < bestDistance) {
      best = fire;
      bestDistance = d;
    }
  }
  return best ? { fire: best, distance: bestDistance } : null;
}

export function fireRadiusOf(world, fire) {
  return (fire.hearth ? STATS.hearthRadius : STATS.fireRadius) + 22 * (fire.fuel / 100);
}

export function playerLightRadius(world) {
  if (!world.tools.lantern) return 74;
  return STATS.lanternRadius;
}

export function addScore(world, amount, x = null, y = null, label = null) {
  const value = Math.round(amount);
  world.score += value;
  if (x !== null && y !== null) {
    world.popups.push({
      text: label ?? `+${value}`,
      x,
      y,
      life: 1.15,
      max: 1.15,
      color: label ? PALETTE.gold : PALETTE.text,
    });
  }
  if (value > 0) world.scoreFlash = 0.35;
  return value;
}

export function spawnFloat(world, x, y, text, color = PALETTE.gold) {
  world.popups.push({ text, x, y, life: 1.1, max: 1.1, color });
}

export function spawnParticles(world, x, y, count, options = {}) {
  const {
    color = PALETTE.ember,
    speed = 60,
    life = 0.6,
    size = 2.4,
    kind = 'chip',
    gravity = 0,
    spread = Math.PI * 2,
    direction = 0,
    spin = 5,
  } = options;
  for (let i = 0; i < count; i += 1) {
    const angle = direction + (world.rng() - 0.5) * spread;
    const velocity = speed * (0.35 + world.rng() * 0.9);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: life * (0.6 + world.rng() * 0.7),
      max: life,
      size: size * (0.6 + world.rng() * 0.8),
      color: Array.isArray(color) ? pick(world.rng, color) : color,
      kind,
      gravity,
      // Rotation and spin let wood chips tumble and leaves flutter instead of reading as dots.
      rot: world.rng() * TAU,
      spin: (world.rng() - 0.5) * spin * 3,
    });
  }
}

export function toast(world, text, color = PALETTE.text) {
  world.toasts.push({ text, color, life: 2.6, max: 2.6 });
  if (world.toasts.length > 5) world.toasts.shift();
}

export function shake(world, amount) {
  world.shake = Math.max(world.shake, amount);
}

export function showBanner(world, title, sub, color = PALETTE.gold) {
  world.banner = { title, sub, color, life: 4.2, max: 4.2 };
}

/** A small deterministic helper for the generated scenery. */
function placeOnIsland(rng, lowNorm, highNorm, avoid = []) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const angle = rng() * TAU;
    const norm = range(rng, lowNorm, highNorm);
    const point = coastPoint(angle, norm);
    let clear = true;
    for (const spot of avoid) {
      if (dist(point.x, point.y, spot.x, spot.y) < spot.r) {
        clear = false;
        break;
      }
    }
    if (clear) return point;
  }
  const fallback = coastPoint(rng() * TAU, (lowNorm + highNorm) / 2);
  return fallback;
}

function makeNodes(rng) {
  const nodes = [];
  const reserved = [
    { x: LIGHTHOUSE.x, y: LIGHTHOUSE.y + 20, r: 106 },
    { x: HEARTH.x, y: HEARTH.y, r: 84 },
    { x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y, r: 66 },
  ];
  const add = (kind, count, low, high, minSpacing) => {
    for (let i = 0; i < count; i += 1) {
      let point = placeOnIsland(rng, low, high, reserved);
      for (let attempt = 0; attempt < 24; attempt += 1) {
        let crowded = false;
        for (const node of nodes) {
          if (dist(point.x, point.y, node.x, node.y) < minSpacing) {
            crowded = true;
            break;
          }
        }
        if (!crowded) break;
        point = placeOnIsland(rng, low, high, reserved);
      }
      nodes.push({
        id: `${kind}-${i}`,
        kind,
        x: point.x,
        y: point.y,
        scale: kind === 'tree' ? range(rng, 0.78, 1.34) : range(rng, 0.8, 1.25),
        sway: rng() * TAU,
        charges: kind === 'tree' ? 3 : kind === 'rock' ? 3 : kind === 'reeds' ? 2 : 2,
        max: kind === 'tree' ? 3 : kind === 'rock' ? 3 : kind === 'reeds' ? 2 : 2,
        regrow: 0,
        shake: 0,
        harvest: 0,
        berries: kind === 'bush' ? 3 : 0,
      });
    }
  };
  add('tree', 62, 0.58, 0.94, 23);
  add('rock', 30, 0.22, 0.9, 26);
  add('bush', 38, 0.28, 0.86, 20);
  add('reeds', 34, 0.8, 1.0, 16);
  return nodes;
}

function makeDecor(rng) {
  const decor = [];
  const add = (kind, count, nearShore, colorList) => {
    for (let i = 0; i < count; i += 1) {
      const angle = rng() * TAU;
      const norm = nearShore ? range(rng, 0.72, 1.02) : range(rng, 0.12, 0.95);
      const point = coastPoint(angle, norm);
      decor.push({
        kind,
        x: point.x,
        y: point.y,
        scale: range(rng, 0.6, 1.35),
        rot: rng() * TAU,
        color: colorList ? pick(rng, colorList) : null,
        phase: rng() * TAU,
      });
    }
  };
  add('tuft', 220, false, null);
  add('flower', 105, false, ['#e8c8a0', '#d98f9c', '#b8d6e2', '#e5d47a', '#c9a7db']);
  add('shell', 52, true, ['#e6cdbb', '#d8b3a8', '#f0dcc8']);
  add('driftwood', 24, true, null);
  add('pebble', 76, true, null);
  add('mushroom', 32, false, ['#c5705a', '#d9b47a']);
  return decor;
}

function makePatches(rng) {
  const patches = [];
  const colors = ['#4a6339', '#6b7f45', '#37492f', '#7d8a52', '#2f4030', '#566b3d'];
  for (let i = 0; i < 86; i += 1) {
    const angle = rng() * TAU;
    const norm = Math.sqrt(rng()) * 0.9;
    const point = coastPoint(angle, norm);
    patches.push({
      x: point.x,
      y: point.y,
      rx: range(rng, 14, 54),
      ry: range(rng, 8, 26),
      rot: rng() * TAU,
      color: pick(rng, colors),
      alpha: range(rng, 0.1, 0.32),
    });
  }
  return patches;
}

function makeSky(rng) {
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({
      x: rng() * VIEW.width,
      y: 6 + rng() * (HORIZON_Y - 18),
      r: range(rng, 0.6, 1.7),
      phase: rng() * TAU,
    });
  }
  const clouds = [];
  for (let i = 0; i < 9; i += 1) {
    clouds.push({
      x: rng() * VIEW.width,
      y: 10 + rng() * 68,
      scale: range(rng, 0.7, 1.7),
      speed: range(rng, 2, 7),
      alpha: range(rng, 0.1, 0.28),
    });
  }
  const gulls = [];
  for (let i = 0; i < 10; i += 1) {
    gulls.push({
      x: rng() * VIEW.width,
      y: 118 + rng() * 110,
      phase: rng() * TAU,
      speed: range(rng, 8, 18),
      scale: range(rng, 0.6, 1.2),
    });
  }
  return { stars, clouds, gulls };
}

export function createWorld(seed = 7) {
  const world = {
    seed,
    rng: mulberry32(seed),
    time: { phase: 0, t: 0, day: 1, elapsed: 0, clock: 6 },
    weather: { kind: 'clear', rain: 0, fog: 0.05, next: 26, lightning: 0, flash: 0, bolt: null, thunderIn: 0 },
    stormNight: false,
    stats: { health: STATS.healthMax, hunger: STATS.hungerMax, warmth: STATS.warmthMax },
    resources: { wood: 0, stone: 0, fiber: 0, berries: 0, fish: 0 },
    inventory: { campfire: 0, torch: 0, spear: 0, palisade: 0, bandage: 0, meal: 0 },
    tools: { spear: false, lantern: false, rod: false, axe: false, cloak: false },
    selected: 0,
    player: { x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y, facing: 0, moving: false, step: 0, swing: 0, gather: 0, hurt: 0, cast: 0, action: 'idle' },
    beam: { angle: 0.7 },
    lampFuel: 100,
    fires: [],
    torches: [],
    palisades: [],
    creatures: [],
    nodes: [],
    decor: [],
    sky: { stars: [], clouds: [], gulls: [] },
    fireflies: [],
    waves: [],
    raindrops: [],
    fogBanks: [],
    seaSparkles: [],
    particles: [],
    popups: [],
    toasts: [],
    banner: null,
    score: 0,
    best: 0,
    scoreFlash: 0,
    shake: 0,
    combo: 0,
    comboTimer: 0,
    repelled: 0,
    repelledBy: { bat: 0, wolf: 0, wisp: 0 },
    nightsSurvived: 0,
    gathered: 0,
    crafted: 0,
    nightSpawnTimer: 0,
    nightIndex: 0,
    frozen: false,
    events: [],
    spawnAccumulator: 0,
    fishing: null,
    timeOfDayFlash: 0,
  };
  resetWorld(world, seed);
  return world;
}

export function resetWorld(world, seed = world.seed) {
  world.seed = seed;
  world.rng = mulberry32(seed);
  const rng = world.rng;
  world.time = { phase: 0, t: 0, day: 1, elapsed: 0, clock: 6 };
  world.weather = { kind: 'clear', rain: 0, fog: 0.05, next: 26 + rng() * 10, lightning: 0, flash: 0, bolt: null, thunderIn: 0 };
  world.stormNight = false;
  world.stats = { health: STATS.healthMax, hunger: STATS.hungerMax, warmth: STATS.warmthMax };
  world.resources = { wood: 0, stone: 0, fiber: 0, berries: 0, fish: 0 };
  world.inventory = { campfire: 0, torch: 0, spear: 0, palisade: 0, bandage: 0, meal: 0 };
  world.tools = { spear: false, lantern: false, rod: false, axe: false, cloak: false };
  world.selected = 0;
  world.player = {
    x: PLAYER_SPAWN.x,
    y: PLAYER_SPAWN.y,
    facing: 0,
    moving: false,
    step: 0,
    swing: 0,
    gather: 0,
    hurt: 0,
    cast: 0,
    action: 'idle',
  };
  world.beam = { angle: 0.7 };
  world.lampFuel = 100;
  world.fires = [{ x: HEARTH.x, y: HEARTH.y, fuel: 64, lit: true, hearth: true, phase: rng() * TAU }];
  world.torches = [];
  world.palisades = [];
  world.creatures = [];
  world.nodes = makeNodes(rng);
  world.decor = makeDecor(rng);
  world.patches = makePatches(rng);
  world.sky = makeSky(rng);
  world.seaSparkles = [];
  for (let i = 0; i < 130; i += 1) {
    world.seaSparkles.push({ x: rng() * VIEW.width, y: HORIZON_Y + rng() * (VIEW.height - HORIZON_Y), phase: rng() * TAU, scale: range(rng, 0.4, 1.2) });
  }
  // Sea life: rocks breaking the surface, bobbing buoys, one rowboat and fish that jump. All of it
  // is data here and time-animated in render.js, so nothing in the update loop has to carry it.
  world.seaRocks = [];
  for (const [cx, cy, rx, ry, rot] of [
    [318, 214, 22, 9, -0.2], [214, 262, 16, 7, 0.3], [880, 636, 26, 10, 0.15],
    [252, 602, 18, 8, -0.35], [742, 176, 14, 6, 0.4], [146, 452, 12, 6, 0.1],
    [960, 262, 17, 7, -0.1], [420, 690, 20, 8, 0.25],
  ]) {
    world.seaRocks.push({ x: cx, y: cy, rx, ry, rot, phase: rng() * TAU });
  }
  world.buoys = [
    { x: 286, y: 372, phase: rng() * TAU, color: '#c4574f' },
    { x: 816, y: 640, phase: rng() * TAU, color: '#d9a441' },
    { x: 372, y: 650, phase: rng() * TAU, color: '#5f9aa8' },
  ];
  world.boat = { x: 300, y: 634, angle: -0.34, phase: rng() * TAU };
  world.fishJumps = [];
  for (let i = 0; i < 7; i += 1) {
    world.fishJumps.push({
      x: 130 + rng() * 1020,
      y: 180 + rng() * 480,
      cycle: rng() * 9,
      speed: range(rng, 0.5, 0.9),
      scale: range(rng, 0.8, 1.3),
    });
  }
  world.fireflies = [];
  for (let i = 0; i < 110; i += 1) {
    const angle = rng() * TAU;
    const norm = range(rng, 0.2, 1.0);
    const point = coastPoint(angle, norm);
    world.fireflies.push({ x: point.x, y: point.y, phase: rng() * TAU, speed: range(rng, 0.4, 1.5), drift: rng() * TAU });
  }
  world.waves = [];
  for (let i = 0; i < 72; i += 1) {
    world.waves.push({ angle: (i / 72) * TAU, offset: rng() * TAU, amp: range(rng, 2, 9), speed: range(rng, 0.3, 0.9) });
  }
  // A storm should read as a downpour, so there are enough drops for two visible depths.
  world.raindrops = [];
  for (let i = 0; i < 400; i += 1) {
    world.raindrops.push({ x: rng() * VIEW.width, y: rng() * VIEW.height, speed: range(rng, 460, 880), length: range(rng, 9, 22), alpha: range(rng, 0.1, 0.42) });
  }
  // Impact rings that keep the rain from reading as a flat overlay: each one lands on the island
  // and swells on its own cycle, driven only by the clock.
  world.rainSplashes = [];
  for (let i = 0; i < 44; i += 1) {
    const point = coastPoint(rng() * TAU, Math.sqrt(rng()) * 0.93);
    world.rainSplashes.push({
      x: point.x,
      y: point.y,
      phase: rng() * TAU,
      speed: range(rng, 0.55, 1.25),
      scale: range(rng, 0.6, 1.2),
    });
  }
  world.fogBanks = [];
  for (let i = 0; i < 12; i += 1) {
    world.fogBanks.push({ x: rng() * VIEW.width, y: HORIZON_Y + rng() * 560, scale: range(rng, 1.4, 3.4), speed: range(rng, 3, 12), phase: rng() * TAU });
  }
  world.particles = [];
  world.popups = [];
  world.toasts = [];
  world.banner = null;
  world.hideMoon = false;
  world.score = 0;
  world.scoreFlash = 0;
  world.shake = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.repelled = 0;
  world.repelledBy = { bat: 0, wolf: 0, wisp: 0 };
  world.nightsSurvived = 0;
  world.gathered = 0;
  world.crafted = 0;
  world.nightSpawnTimer = 0;
  world.nightIndex = 0;
  world.frozen = false;
  world.events = [];
  world.spawnAccumulator = 0;
  world.fishing = null;
  world.timeOfDayFlash = 0;
  world.time.clock = 6;
}

export function gameClock(world) {
  const phase = PHASES[world.time.phase];
  const t = clamp(world.time.t / phase.seconds, 0, 0.999);
  const hour = phase.fromHour + t * (phase.toHour - phase.fromHour);
  const wrapped = hour % 24;
  const h = Math.floor(wrapped);
  const m = Math.floor((wrapped - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function pickWeather(world) {
  const rng = world.rng;
  const roll = rng();
  if (roll < 0.3) return 'clear';
  if (roll < 0.55) return 'drizzle';
  if (roll < 0.77) return 'rain';
  if (roll < 0.9) return 'fog';
  return 'storm';
}

export function updateWeather(world, dt) {
  const weather = world.weather;
  if (isNight(world) && world.stormNight) {
    weather.kind = 'storm';
  } else {
    weather.next -= dt;
    if (weather.next <= 0) {
      weather.kind = pickWeather(world);
      weather.next = 22 + world.rng() * 26;
      if (weather.kind === 'rain' || weather.kind === 'storm') {
        toast(world, weather.kind === 'storm' ? 'A squall breaks over the island.' : 'Rain sweeps in from the sea.', PALETTE.moonlight);
      }
      if (weather.kind === 'fog') toast(world, 'Sea fog crawls up the rocks.', PALETTE.moonlight);
    }
  }
  const target = WEATHER[weather.kind] ?? WEATHER.clear;
  weather.rain = lerp(weather.rain, target.rain, Math.min(1, dt * 0.5));
  weather.fog = lerp(weather.fog, target.fog, Math.min(1, dt * 0.4));
  weather.lightning = Math.max(0, weather.lightning - dt);
  weather.flash = Math.max(0, weather.flash - dt * 1.9);
  if (weather.bolt) {
    weather.bolt.life -= dt;
    if (weather.bolt.life <= 0) weather.bolt = null;
  }
  if (weather.thunderIn > 0) {
    weather.thunderIn -= dt;
    if (weather.thunderIn <= 0) world.events.push({ type: 'thunder' });
  }
  if (weather.kind === 'storm' && !world.frozen && world.rng() < dt * 0.16) {
    // A distant strike: the flash and the bolt land now, the rumble rolls in a moment later.
    weather.flash = 1;
    weather.thunderIn = 0.7 + world.rng() * 1.2;
    const farLeft = world.rng() < 0.45;
    weather.bolt = {
      x: farLeft ? 150 + world.rng() * 210 : 900 + world.rng() * 190,
      life: 1.5,
      max: 1.5,
      seed: world.rng() * 100,
    };
  }
}

/** Regrow every node a little; rain and fog hurry the berries along. */
function updateNodes(world, dt) {
  const wet = world.weather.rain > 0.3 ? 1.7 : 1;
  for (const node of world.nodes) {
    node.shake = Math.max(0, node.shake - dt * 4);
    node.harvest = Math.max(0, node.harvest - dt);
    if (node.charges <= 0 && node.regrow > 0) {
      node.regrow -= dt * wet;
      if (node.regrow <= 0) {
        node.charges = node.max;
        node.berries = node.kind === 'bush' ? 3 : 0;
        node.regrow = 0;
      }
    }
  }
}

function updateParticles(world, dt) {
  const particles = world.particles;
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    if (p.spin) p.rot = (p.rot ?? 0) + p.spin * dt;
    if (p.kind === 'ripple') {
      // Impact rings grow outward and fade; they are drawn from size, not from a sprite.
      p.size += dt * 58;
    } else if (p.kind !== 'poof' && p.kind !== 'ember' && p.kind !== 'sparkle' && p.kind !== 'leaf') {
      p.vx *= 1 - dt * 1.6;
      p.vy *= 1 - dt * 1.6;
    } else if (p.kind === 'leaf') {
      // Leaves hang in the air: heavy drag, a slow flutter from the spin.
      p.vx *= 1 - dt * 0.5;
      p.vy *= 1 - dt * 0.35;
    }
  }
  for (let i = world.popups.length - 1; i >= 0; i -= 1) {
    const p = world.popups[i];
    p.life -= dt;
    p.y -= dt * 26;
    if (p.life <= 0) world.popups.splice(i, 1);
  }
  for (let i = world.toasts.length - 1; i >= 0; i -= 1) {
    world.toasts[i].life -= dt;
    if (world.toasts[i].life <= 0) world.toasts.splice(i, 1);
  }
  if (world.banner) {
    world.banner.life -= dt;
    if (world.banner.life <= 0) world.banner = null;
  }
}

function updateAmbient(world, dt) {
  const elapsed = world.time.elapsed;
  for (const cloud of world.sky.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > VIEW.width + 120) cloud.x = -120;
  }
  for (const gull of world.sky.gulls) {
    gull.x += gull.speed * dt;
    if (gull.x > VIEW.width + 40) {
      gull.x = -40;
      gull.y = 112 + world.rng() * 120;
    }
    gull.phase = elapsed * 3 + gull.speed;
  }
  for (const firefly of world.fireflies) {
    firefly.drift += dt * firefly.speed * 0.7;
  }
  for (const drop of world.raindrops) {
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.18 * dt;
    if (drop.y > VIEW.height + 20) {
      drop.y = -20;
      drop.x = world.rng() * (VIEW.width + 200) - 100;
    }
    if (drop.x < -30) drop.x = VIEW.width + 20;
  }
  for (const bank of world.fogBanks) {
    bank.x += bank.speed * dt;
    if (bank.x > VIEW.width + 260) bank.x = -260;
  }
  for (const sparkle of world.seaSparkles) {
    sparkle.phase += dt * 1.4;
  }
  for (const fire of world.fires) fire.phase += dt * (2 + world.weather.rain);
}

function setWeatherForNight(world) {
  const stormy = world.stormNight;
  world.weather.kind = stormy ? 'storm' : world.weather.rain > 0.5 ? 'rain' : 'clear';
  world.weather.next = 24 + world.rng() * 20;
}

function enterPhase(world, phaseId) {
  world.events.push({ type: 'phase', phase: phaseId });
  world.timeOfDayFlash = 1;
  if (phaseId === 'night') {
    world.nightIndex = world.time.day;
    world.stormNight = world.nightIndex === 3 || world.nightIndex === 5 || world.rng() < 0.16;
    setWeatherForNight(world);
    if (world.stormNight) {
      world.weather.kind = 'storm';
      showBanner(world, `STORM NIGHT ${world.nightIndex}`, 'The dark comes in on a gale. Every stand is worth double.', PALETTE.moonlight);
      toast(world, 'STORM NIGHT: score doubled until dawn.', PALETTE.gold);
    } else {
      showBanner(world, `NIGHT ${world.nightIndex}`, 'The beam turns. Keep the lamp fed.', PALETTE.beamSoft);
    }
  }
  if (phaseId === 'dusk') {
    showBanner(world, 'DUSK', 'Stoke the fire. The dark is coming.', PALETTE.warmth);
  }
  if (phaseId === 'morning') {
    const survived = world.time.day - 1;
    if (survived > world.nightsSurvived) {
      world.nightsSurvived = survived;
      const bonus = SCORE.night * (world.stormNight ? 2 : 1);
      addScore(world, bonus, VIEW.width / 2, 240, `NIGHT ${survived} SURVIVED +${bonus}`);
      world.events.push({ type: 'dawn', night: survived, bonus });
      showBanner(world, `DAWN OF DAY ${world.time.day}`, `Night ${survived} is behind you. The light held.`, PALETTE.beamSoft);
      toast(world, `Night ${survived} survived. +${bonus}`, PALETTE.gold);
      world.stormNight = false;
    }
  }
}

export function advanceTime(world, dt) {
  const time = world.time;
  time.elapsed += dt;
  time.t += dt;
  let phase = PHASES[time.phase];
  while (time.t >= phase.seconds) {
    time.t -= phase.seconds;
    time.phase += 1;
    if (time.phase >= PHASES.length) {
      time.phase = 0;
      time.day += 1;
    }
    phase = PHASES[time.phase];
    enterPhase(world, phase.id);
  }
  time.clock = (() => {
    const p = PHASES[time.phase];
    const ratio = Math.min(0.999, time.t / p.seconds);
    return (p.fromHour + ratio * (p.toHour - p.fromHour)) % 24;
  })();
}

export function updateEnvironment(world, dt) {
  advanceTime(world, dt);
  updateWeather(world, dt);
  updateNodes(world, dt);
  updateAmbient(world, dt);
  updateParticles(world, dt);

  const dark = isNight(world) || isDusk(world);
  const fuelDrain = isNight(world) ? STATS.lampNightDrain : isDusk(world) ? STATS.lampDuskDrain : STATS.lampDayDrain;
  world.lampFuel = clamp(world.lampFuel - fuelDrain * dt, 0, STATS.fuelMax);
  world.beam.angle += STATS.beamTurnRate * dt * (isBeamOn(world) ? 0.55 + 0.45 * beamPower(world) : 0.3);

  for (const fire of world.fires) {
    const drain = dark ? STATS.fireNightDrain : STATS.fireDayDrain;
    fire.fuel = clamp(fire.fuel - drain * dt * (world.weather.rain > 0.5 ? 1.25 : 1), 0, 100);
    fire.lit = fire.fuel > 0;
  }
  for (let i = world.torches.length - 1; i >= 0; i -= 1) {
    world.torches[i].life -= dt * (world.weather.rain > 0.5 ? 1.3 : 1);
    if (world.torches[i].life <= 0) {
      spawnParticles(world, world.torches[i].x, world.torches[i].y, 6, { color: '#6b5a44', speed: 22, kind: 'poof', life: 0.5 });
      world.torches.splice(i, 1);
    }
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 20);
  if (world.scoreFlash > 0) world.scoreFlash = Math.max(0, world.scoreFlash - dt * 3);
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }
  if (world.player.hurt > 0) world.player.hurt = Math.max(0, world.player.hurt - dt);
  if (world.player.swing > 0) world.player.swing = Math.max(0, world.player.swing - dt);
  if (world.player.gather > 0) world.player.gather = Math.max(0, world.player.gather - dt);

  if (!world.frozen) {
    for (const fire of world.fires) {
      if (fire.lit && world.rng() < dt * (fire.hearth ? 9 : 6)) {
        spawnParticles(world, fire.x + (world.rng() - 0.5) * 18, fire.y - 4, 1, {
          color: [PALETTE.fire, PALETTE.ember, PALETTE.fireHot],
          speed: 26,
          kind: 'ember',
          life: 0.9,
          size: 1.7,
          gravity: -22,
        });
      }
    }
  }
}

export function updateFishing(world, dt) {
  if (!world.fishing) return null;
  world.fishing.timer -= dt;
  world.fishing.bob = Math.sin(world.time.elapsed * 8) * 2;
  if (world.fishing.timer <= 0) {
    const fish = world.fishing;
    world.fishing = null;
    world.resources.fish += 1;
    addScore(world, SCORE.fish, fish.x, fish.y, `+${SCORE.fish}`);
    spawnParticles(world, fish.x, fish.y, 12, { color: ['#9fd7e6', '#dbeeff'], speed: 70, kind: 'splash', life: 0.6, gravity: 60 });
    spawnParticles(world, fish.x, fish.y, 2, { color: 'rgba(210, 240, 250, 0.9)', speed: 0, life: 0.7, size: 4, kind: 'ripple' });
    spawnParticles(world, fish.x, fish.y - 4, 4, { color: ['#ffffff', '#dbeeff'], speed: 40, life: 0.5, size: 1.6, kind: 'sparkle', gravity: -20 });
    toast(world, 'A silver fish. E to eat it.', PALETTE.text);
    world.events.push({ type: 'fish' });
    return fish;
  }
  return null;
}

export function creatureVariant(familyId, night) {
  const family = CREATURE_FAMILIES[familyId];
  const variants = family.variants;
  if (variants.length === 1) return variants[0];
  if (familyId === 'wolf') return night >= 4 ? variants[1] : variants[0];
  return worldVariantRoll(night) ? variants[1] : variants[0];
}

// A stable coin-flip per family and night: the big variants appear as the keeper's nights add up.
function worldVariantRoll(night) {
  return night >= 3 && (night * 7) % 3 !== 0;
}
