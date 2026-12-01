// creatures.js — what comes out of the dark. Three families with their own silhouettes, movement
// and fears: gloombats that swarm, shade wolves that press in, fog wisps that drift through
// palisades but dread the beam. Light repels, the spear kills, and every stand is scored.

import {
  CREATURE_FAMILIES,
  LIGHTHOUSE,
  NIGHT_PLAN,
  PALETTE,
  SCORE,
  STATS,
  VIEW,
} from './config.js';
import {
  addScore,
  angleDelta,
  beamContains,
  clamp,
  clampToIsland,
  coastPoint,
  creatureVariant,
  dist,
  fireRadiusOf,
  isNight,
  islandNorm,
  litFires,
  playerLightRadius,
  shake,
  spawnParticles,
  spawnFloat,
  toast,
} from './world.js';

const SPAWN_SCALE = { bat: 1.16, wolf: 1.07, wisp: 1.12 };
const FLEE_SPEED = 1.45;

export function spawnCreature(world, familyId, x, y, variantId = null) {
  const family = CREATURE_FAMILIES[familyId];
  const night = Math.max(1, world.time.day);
  const variant = variantId
    ? family.variants.find((entry) => entry.id === variantId) ?? family.variants[0]
    : creatureVariant(familyId, night);
  const creature = {
    id: `${familyId}-${world.creatures.length}-${Math.floor(world.rng() * 1e6)}`,
    family: familyId,
    variant: variant.id,
    name: variant.name,
    x,
    y,
    homeAngle: Math.atan2(y - 438, x - 548),
    hp: variant.hp,
    maxHp: variant.hp,
    speed: variant.speed,
    damage: variant.damage,
    radius: family.radius * variant.scale,
    scale: variant.scale,
    fear: family.fear,
    ghost: Boolean(family.ghost),
    wings: Boolean(family.wings),
    facing: 0,
    wingPhase: world.rng() * 6,
    bobPhase: world.rng() * 6,
    wander: world.rng() * 6,
    fearTimer: 0,
    fleeX: 0,
    fleeY: 0,
    repelTimer: 0,
    attackCooldown: 0,
    hurt: 0,
    showBar: 0,
    entered: 0,
  };
  world.creatures.push(creature);
  return creature;
}

function chooseFamily(world) {
  const plan = NIGHT_PLAN[clamp(world.time.day, 1, 5)];
  const roll = world.rng();
  let cursor = 0;
  for (const [family, weight] of Object.entries(plan.weights)) {
    cursor += weight;
    if (roll <= cursor) return family;
  }
  return 'bat';
}

export function spawnNightCreature(world) {
  const family = chooseFamily(world);
  const angle = world.rng() * Math.PI * 2;
  const point = coastPoint(angle, SPAWN_SCALE[family]);
  const spread = 34;
  const creature = spawnCreature(
    world,
    family,
    point.x + (world.rng() - 0.5) * spread,
    point.y + (world.rng() - 0.5) * spread,
  );
  creature.entered = 1;
  return creature;
}

/** Called on the first frame of every night: the dark does not wait to be invited. */
export function beginNight(world) {
  const burst = world.stormNight ? 3 : 2;
  for (let i = 0; i < burst; i += 1) spawnNightCreature(world);
  world.spawnAccumulator = 0;
}

function updateSpawner(world, dt) {
  if (!isNight(world)) return;
  const plan = NIGHT_PLAN[clamp(world.time.day, 1, 5)];
  const stormBonus = world.stormNight ? 3 : 0;
  const maxAlive = plan.max + stormBonus;
  world.spawnAccumulator += dt;
  const interval = plan.interval * (world.stormNight ? 0.72 : 1);
  if (world.spawnAccumulator >= interval && world.creatures.length < maxAlive) {
    world.spawnAccumulator = 0;
    spawnNightCreature(world);
  }
}

function nearestPalisade(world, creature) {
  if (creature.ghost) return null;
  let best = null;
  let bestDistance = Infinity;
  for (const wall of world.palisades) {
    const d = dist(creature.x, creature.y, wall.x, wall.y);
    if (d < 52 && d < bestDistance) {
      best = wall;
      bestDistance = d;
    }
  }
  return best;
}

function blockAtPalisade(world, creature, wall) {
  if (!wall || creature.ghost) return false;
  const halfLength = 26;
  const dx = Math.cos(wall.angle) * halfLength;
  const dy = Math.sin(wall.angle) * halfLength;
  const ax = wall.x - dx;
  const ay = wall.y - dy;
  const bx = wall.x + dx;
  const by = wall.y + dy;
  const abx = bx - ax;
  const aby = by - ay;
  const lengthSq = abx * abx + aby * aby;
  const t = clamp(((creature.x - ax) * abx + (creature.y - ay) * aby) / lengthSq, 0, 1);
  const px = ax + abx * t;
  const py = ay + aby * t;
  const nx = creature.x - px;
  const ny = creature.y - py;
  const distance = Math.hypot(nx, ny);
  const minDistance = creature.radius + 5;
  if (distance >= minDistance || distance === 0) return false;
  const push = (minDistance - distance) / distance;
  creature.x += nx * push;
  creature.y += ny * push;
  // The wall takes the blow, not the keeper.
  if (world.rng() < 0.25) {
    wall.health -= 1;
    spawnParticles(world, px, py, 4, { color: ['#a57c4d', '#6b4d30'], speed: 50, life: 0.4, size: 2 });
    if (wall.health <= 0) {
      world.palisades.splice(world.palisades.indexOf(wall), 1);
      spawnParticles(world, wall.x, wall.y, 14, { color: ['#a57c4d', '#6b4d30', '#c8b993'], speed: 85, life: 0.7, size: 2.4 });
      toast(world, 'A palisade stake gives way.', PALETTE.danger);
    }
  }
  return true;
}

function fearFromLight(world, creature) {
  const fires = litFires(world);
  for (const fire of fires) {
    const radius = fireRadiusOf(world, fire) + 10;
    if (dist(creature.x, creature.y, fire.x, fire.y) < radius) {
      return { x: fire.x, y: fire.y, name: 'fire' };
    }
  }
  for (const torch of world.torches) {
    if (dist(creature.x, creature.y, torch.x, torch.y) < STATS.torchRadius) {
      return { x: torch.x, y: torch.y, name: 'torch' };
    }
  }
  if (world.tools.lantern) {
    const player = world.player;
    if (dist(creature.x, creature.y, player.x, player.y) < playerLightRadius(world) * 0.92) {
      return { x: player.x, y: player.y, name: 'lantern' };
    }
  }
  if (beamContains(world, creature.x, creature.y)) {
    return { x: LIGHTHOUSE.beamX, y: LIGHTHOUSE.beamY, name: 'beam' };
  }
  return null;
}

/** A creature that turns tail is a creature repelled: score it, keep a combo, let a popup fly. */
export function registerRepel(world, creature, reason) {
  if (creature.repelTimer > 0) return 0;
  creature.repelTimer = 5.5;
  world.repelled += 1;
  if (world.repelledBy) world.repelledBy[creature.family] = (world.repelledBy[creature.family] ?? 0) + 1;
  world.combo = Math.min(20, world.combo + 1);
  world.comboTimer = 5;
  const multiplier = 1 + Math.min(10, world.combo - 1) * 0.2;
  const storm = world.stormNight ? 2 : 1;
  const points = Math.round(SCORE.repel * multiplier * storm);
  addScore(world, points, creature.x, creature.y - 26, `+${points}`);
  spawnFloat(world, creature.x + 16, creature.y - 44, reason === 'kill' ? 'SLAIN' : 'REPELLED', reason === 'kill' ? PALETTE.danger : PALETTE.gold);
  if (reason !== 'kill') {
    // A puff of motes, a shock ring and a few sparks where the light caught it, so a repel reads
    // instantly even at the far edge of the cone. The combo itself lives in the HUD only.
    spawnParticles(world, creature.x, creature.y - 6, 10, {
      color: ['#ffe9b0', '#ffd27a', '#c8b78f'],
      speed: 52,
      life: 0.65,
      size: 2,
      kind: 'poof',
    });
    spawnParticles(world, creature.x, creature.y - 6, 1, { color: 'rgba(255, 232, 170, 0.9)', speed: 0, life: 0.5, size: 6, kind: 'ripple' });
    spawnParticles(world, creature.x, creature.y - 8, 5, { color: ['#fff6d8', '#ffe9b0'], speed: 34, life: 0.55, size: 1.8, kind: 'sparkle', gravity: -24 });
  }
  return points;
}

export function hurtCreature(world, creature, damage, angle = 0) {
  creature.hp -= damage;
  creature.hurt = 0.32;
  creature.showBar = 2.6;
  creature.fearTimer = Math.max(creature.fearTimer, 0.45);
  creature.fleeX = creature.x - Math.cos(angle);
  creature.fleeY = creature.y - Math.sin(angle);
  if (creature.hp <= 0) {
    killCreature(world, creature);
    return true;
  }
  return false;
}

function killCreature(world, creature) {
  const index = world.creatures.indexOf(creature);
  if (index >= 0) world.creatures.splice(index, 1);
  registerRepel(world, creature, 'kill');
  const colors = creature.family === 'bat'
    ? ['#8a5cc4', '#c4a4e8', '#5c3a8a']
    : creature.family === 'wolf'
      ? ['#22242e', '#4a4d5c', '#8f3a46']
      : ['#79c7e8', '#c8f0ff', '#3f7f9a'];
  spawnParticles(world, creature.x, creature.y, 22, { color: colors, speed: 120, life: 0.8, size: 2.6, gravity: 40 });
  spawnParticles(world, creature.x, creature.y, 10, { color: colors[2], speed: 40, life: 1.5, size: 8, kind: 'poof' });
  spawnParticles(world, creature.x, creature.y, 2, { color: 'rgba(255, 240, 210, 0.85)', speed: 0, life: 0.6, size: 7, kind: 'ripple' });
  spawnParticles(world, creature.x, creature.y - 4, 6, { color: ['#ffe9b0', '#fff6d8'], speed: 60, life: 0.6, size: 1.9, kind: 'sparkle', gravity: -30 });
  shake(world, 7);
  world.events.push({ type: 'death', family: creature.family });
  toast(world, `${creature.name} breaks into the dark.`, PALETTE.text);
}

function hurtPlayer(world, creature) {
  const stats = world.stats;
  stats.health = clamp(stats.health - creature.damage, 0, STATS.healthMax);
  world.player.hurt = 0.6;
  world.events.push({ type: 'hurt' });
  shake(world, 8);
  const angle = Math.atan2(world.player.y - creature.y, world.player.x - creature.x);
  const knockback = clampToIsland(
    world.player.x + Math.cos(angle) * 18,
    world.player.y + Math.sin(angle) * 18,
    0.9,
  );
  world.player.x = knockback.x;
  world.player.y = knockback.y;
  spawnParticles(world, world.player.x, world.player.y - 10, 8, { color: ['#d9574f', '#f0b0a0'], speed: 90, life: 0.5, size: 2.2 });
  spawnFloat(world, world.player.x, world.player.y - 40, `-${creature.damage}`, PALETTE.danger);
  creature.attackCooldown = 1.35;
}

function moveCreature(world, creature, dt) {
  const player = world.player;
  const angleToPlayer = Math.atan2(player.y - creature.y, player.x - creature.x);
  let desiredX;
  let desiredY;
  if (creature.fearTimer > 0) {
    const away = Math.atan2(creature.y - creature.fleeY, creature.x - creature.fleeX);
    desiredX = Math.cos(away);
    desiredY = Math.sin(away);
  } else {
    const wander = Math.sin(world.time.elapsed * 1.4 + creature.wander) * 0.28;
    desiredX = Math.cos(angleToPlayer + wander);
    desiredY = Math.sin(angleToPlayer + wander);
  }
  const speed = creature.speed * (creature.fearTimer > 0 ? FLEE_SPEED : 1);
  creature.x += desiredX * speed * dt;
  creature.y += desiredY * speed * dt;
  creature.facing = creature.fearTimer > 0 ? Math.atan2(desiredY, desiredX) : angleToPlayer;
  creature.wingPhase += dt * (creature.wings ? 15 : 5);
  creature.bobPhase += dt * 3;
}

export function updateCreatures(world, dt) {
  updateSpawner(world, dt);
  const player = world.player;
  for (let i = world.creatures.length - 1; i >= 0; i -= 1) {
    const creature = world.creatures[i];
    creature.hurt = Math.max(0, creature.hurt - dt);
    creature.showBar = Math.max(0, creature.showBar - dt);
    creature.repelTimer = Math.max(0, creature.repelTimer - dt);
    creature.attackCooldown = Math.max(0, creature.attackCooldown - dt);
    creature.fearTimer = Math.max(0, creature.fearTimer - dt);
    creature.entered = Math.max(0, creature.entered - dt);

    const light = fearFromLight(world, creature);
    if (light) {
      if (creature.fearTimer <= 0) {
        creature.fearTimer = creature.fear;
        creature.fleeX = light.x;
        creature.fleeY = light.y;
        registerRepel(world, creature, light.name);
        if (light.name === 'beam') {
          spawnParticles(world, creature.x, creature.y, 6, { color: ['#ffe9b0', '#ffd27a'], speed: 45, life: 0.5, size: 1.8 });
        }
      }
    }

    moveCreature(world, creature, dt);
    blockAtPalisade(world, creature, nearestPalisade(world, creature));

    const playerDistance = dist(creature.x, creature.y, player.x, player.y);
    if (playerDistance < creature.radius + 16 && creature.attackCooldown <= 0 && creature.fearTimer <= 0.2) {
      hurtPlayer(world, creature);
    }

    const norm = islandNorm(creature.x, creature.y);
    const far = creature.fearTimer > 0 && norm > 1.42;
    if (far || norm > 2.4) {
      world.creatures.splice(i, 1);
      continue;
    }
  }
}

/** How many of each family are on the island, for the pause screen and the staged frames. */
export function creatureCountByFamily(world) {
  const counts = { bat: 0, wolf: 0, wisp: 0 };
  for (const creature of world.creatures) counts[creature.family] += 1;
  return counts;
}

export function creatureAt(world, x, y) {
  for (const creature of world.creatures) {
    if (dist(creature.x, creature.y, x, y) < creature.radius + 8) return creature;
  }
  return null;
}
