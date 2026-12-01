// player.js — the keeper: walking the island, hunger and warmth, gathering with a click, the spear
// swing, eating, stoking the lamp and fires, placing what was crafted, and fishing from the shore.

import {
  ITEM_BY_ID,
  LIGHTHOUSE,
  PALETTE,
  STATS,
} from './config.js';
import {
  addScore,
  beamContains,
  clamp,
  clampToIsland,
  dist,
  fireRadiusOf,
  isDusk,
  isNight,
  isOnIsland,
  islandNorm,
  nearestFire,
  shake,
  spawnParticles,
  spawnFloat,
  toast,
} from './world.js';
import { hurtCreature } from './creatures.js';

const WALK_SPEED = 152;
const RESOURCE_OF = { tree: 'wood', rock: 'stone', bush: 'berries', reeds: 'fiber' };
const REGROW = { tree: 30, rock: 38, bush: 20, reeds: 15 };

export function updatePlayer(world, dt, move, aim) {
  const player = world.player;
  const length = Math.hypot(move.x, move.y);
  let speed = WALK_SPEED;
  if (world.stats.warmth < 20) speed *= 0.84;
  player.moving = length > 0.01;
  if (player.moving) {
    const step = speed * dt;
    const next = clampToIsland(player.x + (move.x / length) * step, player.y + (move.y / length) * step, 0.9);
    player.x = next.x;
    player.y = next.y;
    player.step += dt * 9;
    if (Math.random() < dt * 7) {
      spawnParticles(world, player.x + (Math.random() - 0.5) * 12, player.y + 9, 1, {
        color: ['#b9a880', '#9b8b66', '#c8b993'],
        speed: 14,
        life: 0.45,
        size: 1.7,
        kind: 'dust',
      });
    }
  }
  if (aim) player.facing = Math.atan2(aim.y - player.y, aim.x - player.x);

  updateVitals(world, dt);
}

function updateVitals(world, dt) {
  const stats = world.stats;
  const player = world.player;
  const night = isNight(world);
  const dusk = isDusk(world);
  const rain = world.weather.rain;
  const fire = nearestFire(world, player.x, player.y);
  let nearHeat = false;
  if (fire && fire.distance < fireRadiusOf(world, fire.fire) * 0.92) nearHeat = true;
  const inBeam = beamContains(world, player.x, player.y);
  const lantern = world.tools.lantern;

  stats.hunger = clamp(stats.hunger - STATS.hungerDrain * dt, 0, STATS.hungerMax);

  let warmthDelta = 0;
  if (night) warmthDelta -= STATS.warmthNightDrain;
  if (dusk) warmthDelta -= STATS.warmthNightDrain * 0.45;
  // The storm cloak is the one craft that changes the weather itself: wet air costs half the warmth.
  warmthDelta -= STATS.warmthRainDrain * rain * (night ? 1.15 : 0.7) * (world.tools.cloak ? 0.5 : 1);
  if (world.tools.cloak && night) warmthDelta += 0.25;
  if (nearHeat) warmthDelta += 7.5;
  if (inBeam) warmthDelta += 2.6;
  if (lantern) warmthDelta += 0.5;
  if (!night && !dusk && rain < 0.2) warmthDelta += STATS.warmthDayRecover * 0.7;
  stats.warmth = clamp(stats.warmth + warmthDelta * dt, 0, STATS.warmthMax);

  let damage = 0;
  if (stats.hunger <= 0) damage += STATS.hungerStarveDamage;
  if (stats.warmth <= 0) damage += STATS.warmthStarveDamage;
  if (damage > 0) {
    stats.health = clamp(stats.health - damage * dt, 0, STATS.healthMax);
    if (Math.random() < dt * 3) {
      player.hurt = 0.35;
      world.events.push({ type: 'hurt' });
    }
  } else if (!night && stats.hunger > 40 && stats.warmth > 35 && stats.health < STATS.healthMax) {
    stats.health = clamp(stats.health + 0.5 * dt, 0, STATS.healthMax);
  }
}

/** The resource node a world click is meant for, if it is close to the keeper and close to the cursor. */
export function targetNodeAt(world, x, y) {
  const player = world.player;
  let best = null;
  let bestDistance = Infinity;
  for (const node of world.nodes) {
    if (node.charges <= 0) continue;
    if (dist(player.x, player.y, node.x, node.y) > STATS.interactRange) continue;
    const clickDistance = dist(x, y, node.x, node.y);
    if (clickDistance > 46) continue;
    if (clickDistance < bestDistance) {
      best = node;
      bestDistance = clickDistance;
    }
  }
  return best;
}

export function gatherNode(world, node) {
  const player = world.player;
  if (player.gather > 0) return false;
  player.gather = STATS.gatherCooldown * (world.tools.axe ? 0.55 : 1);
  player.swing = 0.24;
  player.action = 'gather';
  const resource = RESOURCE_OF[node.kind];
  const yieldCount = Math.min(node.charges, world.tools.axe ? 2 : 1);
  node.charges -= yieldCount;
  if (node.kind === 'bush') node.berries = node.charges;
  world.resources[resource] += yieldCount;
  world.gathered += yieldCount;
  addScore(world, 5 * yieldCount, node.x, node.y - 14, `+${5 * yieldCount}`);
  node.shake = 1;
  node.harvest = 0.4;
  const colors = {
    wood: ['#8a6a44', '#b08a58', '#5f4a30'],
    stone: ['#9aa3ae', '#c8cdd4', '#6d7680'],
    berries: ['#b8434f', '#e07a83', '#6f8a4e'],
    fiber: ['#8fa36a', '#b7c88f', '#5f7a45'],
  };
  // Chips tumble, leaves flutter down slower, berries pop with sparks and stone throws dust.
  spawnParticles(world, node.x, node.y - 8, 9, { color: colors[resource], speed: 80, life: 0.6, size: 2.1, gravity: 120, kind: 'chip' });
  if (node.kind === 'tree') {
    spawnParticles(world, node.x, node.y - 28, 8, { color: ['#7f9a52', '#a9bf82', '#5f7a45', '#8fae5f'], speed: 40, life: 1.3, size: 2.6, gravity: 26, kind: 'leaf', spin: 4 });
    spawnParticles(world, node.x, node.y - 20, 4, { color: ['#c8b993', '#a5865a'], speed: 30, life: 0.9, size: 1.3, kind: 'dust', gravity: -4 });
  } else if (node.kind === 'reeds') {
    spawnParticles(world, node.x, node.y - 22, 5, { color: ['#8fa36a', '#b7c88f'], speed: 34, life: 1, size: 2.2, gravity: 22, kind: 'leaf', spin: 5 });
  } else if (node.kind === 'bush') {
    spawnParticles(world, node.x, node.y - 16, 8, { color: ['#ffe9b0', '#ffd27a', '#fff6d8'], speed: 46, life: 0.6, size: 1.9, kind: 'sparkle', gravity: -14, spin: 3 });
    spawnParticles(world, node.x, node.y - 14, 4, { color: ['#b8434f', '#e07a83'], speed: 55, life: 0.5, size: 1.5, gravity: 90 });
  } else if (node.kind === 'rock') {
    spawnParticles(world, node.x, node.y - 6, 5, { color: ['#e6e9ee', '#b8c0c8', '#8f99a2'], speed: 100, life: 0.35, size: 1.2, gravity: 120 });
  }
  world.events.push({ type: 'gather', resource });
  const label = { wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berries: 'Berries' }[resource];
  toast(world, `${label} +${yieldCount}`, PALETTE.text);
  if (node.charges <= 0) {
    const wet = world.weather.rain > 0.3 ? 0.65 : 1;
    node.regrow = REGROW[node.kind] * wet;
  }
  return true;
}

export function attackAt(world, x, y) {
  const player = world.player;
  if (player.swing > 0) return false;
  player.swing = STATS.attackCooldown;
  player.action = 'attack';
  const aim = Math.atan2(y - player.y, x - player.x);
  player.facing = aim;
  if (!world.tools.spear) {
    world.events.push({ type: 'miss' });
    toast(world, 'Craft a spear first (2 wood, 1 stone).', PALETTE.textDim);
    return false;
  }
  let target = null;
  let targetDistance = Infinity;
  for (const creature of world.creatures) {
    const d = dist(player.x, player.y, creature.x, creature.y);
    if (d > STATS.attackRange + creature.radius) continue;
    let delta = Math.atan2(creature.y - player.y, creature.x - player.x) - aim;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    if (Math.abs(delta) > STATS.attackArc) continue;
    if (d < targetDistance) {
      target = creature;
      targetDistance = d;
    }
  }
  if (!target) {
    world.events.push({ type: 'swing' });
    spawnParticles(world, player.x + Math.cos(aim) * 42, player.y + Math.sin(aim) * 42 - 10, 3, {
      color: '#cfe0e8',
      speed: 40,
      life: 0.22,
      size: 1.4,
    });
    return false;
  }
  world.events.push({ type: 'hit' });
  hurtCreature(world, target, 1, aim);
  shake(world, 4);
  spawnParticles(world, target.x, target.y - 8, 9, { color: ['#e7d6b0', '#b24b5a', '#8f3a46'], speed: 110, life: 0.5, size: 2.2 });
  return true;
}

export function eat(world) {
  const stats = world.stats;
  const resources = world.resources;
  if (resources.berries > 0) {
    resources.berries -= 1;
    stats.hunger = clamp(stats.hunger + STATS.berryHunger, 0, STATS.hungerMax);
    toast(world, `Berries eaten. Hunger +${STATS.berryHunger}`, PALETTE.text);
  } else if (resources.fish > 0) {
    resources.fish -= 1;
    stats.hunger = clamp(stats.hunger + STATS.fishHunger, 0, STATS.hungerMax);
    toast(world, `Raw fish eaten. Hunger +${STATS.fishHunger}`, PALETTE.text);
  } else {
    toast(world, 'Nothing to eat. Gather berries or fish the shallows.', PALETTE.textDim);
    return false;
  }
  spawnParticles(world, world.player.x, world.player.y - 16, 5, { color: ['#e2b35c', '#f0d79a'], speed: 26, life: 0.5, kind: 'poof' });
  world.events.push({ type: 'eat' });
  return true;
}

export function stoke(world) {
  const player = world.player;
  if (world.resources.wood < STATS.woodPerStoke) {
    toast(world, 'No wood to feed the flame.', PALETTE.textDim);
    return false;
  }
  const lampDistance = dist(player.x, player.y, LIGHTHOUSE.x, LIGHTHOUSE.y);
  const fire = nearestFire(world, player.x, player.y);
  if (lampDistance < 150 && (!fire || fire.distance > lampDistance)) {
    world.resources.wood -= 1;
    world.lampFuel = clamp(world.lampFuel + 16, 0, STATS.fuelMax);
    spawnFloat(world, LIGHTHOUSE.beamX, LIGHTHOUSE.beamY - 12, '+16% LAMP', PALETTE.fuel);
    toast(world, 'Lamp fed. The beam steadies.', PALETTE.fuel);
    world.events.push({ type: 'stoke' });
    return true;
  }
  if (fire && fire.distance < 175) {
    world.resources.wood -= 1;
    fire.fire.fuel = clamp(fire.fire.fuel + 22, 0, 100);
    fire.fire.lit = true;
    spawnFloat(world, fire.fire.x, fire.fire.y - 24, '+22 FIRE', PALETTE.fire);
    toast(world, 'The campfire roars back.', PALETTE.fire);
    world.events.push({ type: 'stoke' });
    return true;
  }
  toast(world, 'Stand by the lamp or a fire to stoke it (F).', PALETTE.textDim);
  return false;
}

export function placeSelected(world, x, y) {
  const item = ITEM_BY_ID[world.selected];
  if (!item || item.kind !== 'place') return false;
  const player = world.player;
  if (dist(player.x, player.y, x, y) > 175) {
    toast(world, 'Too far away. Place it closer.', PALETTE.textDim);
    return false;
  }
  if (!isOnIsland(x, y, 0.94)) {
    toast(world, 'The sea will take it. Build on the island.', PALETTE.textDim);
    return false;
  }
  if (world.inventory[item.id] <= 0) {
    toast(world, `No ${item.name} ready. Craft one first.`, PALETTE.textDim);
    return false;
  }
  if (item.id === 'campfire') {
    const near = world.fires.some((fire) => dist(fire.x, fire.y, x, y) < 70);
    if (near) {
      toast(world, 'A fire already burns here.', PALETTE.textDim);
      return false;
    }
    world.inventory.campfire -= 1;
    world.fires.push({ x, y, fuel: 60, lit: true, hearth: false, phase: Math.random() * 6 });
    toast(world, 'Campfire lit.', PALETTE.fire);
  } else if (item.id === 'torch') {
    world.inventory.torch -= 1;
    world.torches.push({ x, y, life: STATS.torchLife, max: STATS.torchLife });
    toast(world, 'Torch planted. It will not last the night.', PALETTE.fire);
  } else if (item.id === 'palisade') {
    world.inventory.palisade -= 1;
    const angle = Math.atan2(y - LIGHTHOUSE.y, x - LIGHTHOUSE.x) + Math.PI / 2;
    world.palisades.push({ x, y, angle, health: 3 });
    toast(world, 'Palisade raised.', PALETTE.woodLight);
  }
  spawnParticles(world, x, y, 12, { color: ['#c8b993', '#9b8b66'], speed: 60, life: 0.55, gravity: 80 });
  world.events.push({ type: 'place' });
  return true;
}

export function useSelected(world) {
  const item = ITEM_BY_ID[world.selected];
  if (!item) return false;
  if (item.kind === 'consume') {
    if (world.inventory[item.id] <= 0) {
      toast(world, `No ${item.name} in the pack.`, PALETTE.textDim);
      return false;
    }
    if (item.id === 'bandage') {
      world.inventory.bandage -= 1;
      world.stats.health = clamp(world.stats.health + 30, 0, STATS.healthMax);
      toast(world, 'Bandaged. Health +30', PALETTE.health);
      spawnParticles(world, world.player.x, world.player.y - 14, 8, { color: ['#e8dcc0', '#f3ead4'], speed: 32, life: 0.6, kind: 'poof' });
    } else {
      world.inventory.meal -= 1;
      world.stats.hunger = clamp(world.stats.hunger + 50, 0, STATS.hungerMax);
      toast(world, 'Warm meal eaten. Hunger +50', PALETTE.hunger);
      spawnParticles(world, world.player.x, world.player.y - 14, 10, { color: ['#e2b35c', '#f0d79a', '#c98a3e'], speed: 30, life: 0.7, kind: 'poof' });
    }
    world.events.push({ type: 'eat' });
    return true;
  }
  if (item.kind === 'tool') {
    const owned = item.id === 'spear' ? world.tools.spear : world.tools[item.id];
    toast(world, owned ? `${item.name} is ready.` : `${item.name} is not crafted yet.`, PALETTE.textDim);
  }
  return false;
}

export function castFishing(world, x, y) {
  if (!world.tools.rod) {
    toast(world, 'Craft a fishing rod (2 wood, 1 fiber) to fish.', PALETTE.textDim);
    return false;
  }
  if (world.fishing) return false;
  const player = world.player;
  const d = dist(player.x, player.y, x, y);
  if (d > 205) {
    toast(world, 'Cast closer to the keeper.', PALETTE.textDim);
    return false;
  }
  if (islandNorm(x, y) < 1.0) {
    toast(world, 'Fish live in the sea. Cast past the tideline.', PALETTE.textDim);
    return false;
  }
  if (islandNorm(player.x, player.y) < 0.72) {
    toast(world, 'Move down to the shore to fish.', PALETTE.textDim);
    return false;
  }
  world.fishing = { x, y, timer: 1.35, bob: 0, cast: world.time.elapsed };
  player.cast = 0.4;
  player.facing = Math.atan2(y - player.y, x - player.x);
  spawnParticles(world, x, y, 4, { color: ['#b8e2ec', '#e6f7ff'], speed: 45, life: 0.45, kind: 'splash', gravity: 90 });
  spawnParticles(world, x, y, 1, { color: 'rgba(206, 236, 244, 0.9)', speed: 0, life: 0.55, size: 3.4, kind: 'ripple' });
  world.events.push({ type: 'cast' });
  return true;
}

/** A short prompt for the HUD: what the cursor is over, or what the keeper can do here. */
export function contextHint(world, cursor) {
  if (world.fishing) return 'Waiting for a bite...';
  const item = ITEM_BY_ID[world.selected];
  if (item && item.kind === 'place' && world.inventory[item.id] > 0) {
    return `Click to place ${item.name}`;
  }
  const node = targetNodeAt(world, cursor.x, cursor.y);
  if (node) {
    const label = { tree: 'tree', rock: 'rock', bush: 'berry bush', reeds: 'shore reeds' }[node.kind];
    return `Click to gather from the ${label}`;
  }
  if (world.tools.rod && islandNorm(world.player.x, world.player.y) > 0.78 && islandNorm(cursor.x, cursor.y) > 1) {
    return 'Click the water to cast';
  }
  if (dist(world.player.x, world.player.y, LIGHTHOUSE.x, LIGHTHOUSE.y) < 150) return 'F stokes the lighthouse lamp';
  const fire = nearestFire(world, world.player.x, world.player.y);
  if (fire && fire.distance < 175) return 'F stokes the campfire';
  return null;
}

/** Debug-free helper used by the staged screenshots to face the keeper toward a point. */
export function faceToward(world, x, y) {
  world.player.facing = Math.atan2(y - world.player.y, x - world.player.x);
  return world.player.facing;
}

