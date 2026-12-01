// craft.js — the nine recipes, what they cost, what they unlock, and the one rule the panel shows:
// a cooked meal needs a burning fire. Crafting is where gathered things become answers.

import { ITEM_BY_ID, ITEMS, PALETTE, RESOURCE_LABELS, SCORE, STATS } from './config.js';
import {
  addScore,
  clamp,
  litFires,
  spawnFloat,
  spawnParticles,
  toast,
} from './world.js';

const UNIQUE_TOOLS = new Set(['spear', 'lantern', 'rod', 'axe', 'cloak']);

export function isToolOwned(world, item) {
  if (!item || item.kind !== 'tool') return false;
  return item.id === 'spear' ? world.tools.spear : Boolean(world.tools[item.id]);
}

export function hasFire(world) {
  return litFires(world).length > 0;
}

export function missingResources(world, item) {
  const missing = [];
  for (const [resource, amount] of Object.entries(item.cost)) {
    const have = world.resources[resource] ?? 0;
    if (have < amount) missing.push({ resource, amount: amount - have });
  }
  return missing;
}

export function canCraft(world, itemOrId) {
  const item = typeof itemOrId === 'string' ? ITEM_BY_ID[itemOrId] : itemOrId;
  if (!item) return { ok: false, reason: 'Unknown recipe' };
  if (UNIQUE_TOOLS.has(item.id) && isToolOwned(world, item)) {
    return { ok: false, reason: 'Already crafted' };
  }
  if (item.needsFire && !hasFire(world)) {
    return { ok: false, reason: 'Needs a lit fire' };
  }
  const missing = missingResources(world, item);
  if (missing.length > 0) {
    return { ok: false, reason: `Need ${missing.map((entry) => `${entry.amount} ${RESOURCE_LABELS[entry.resource].toLowerCase()}`).join(', ')}` };
  }
  return { ok: true, reason: '' };
}

export function craftItem(world, itemOrId) {
  const item = typeof itemOrId === 'string' ? ITEM_BY_ID[itemOrId] : itemOrId;
  if (!item) return false;
  const check = canCraft(world, item);
  if (!check.ok) {
    toast(world, `${item.name}: ${check.reason}.`, PALETTE.textDim);
    world.events.push({ type: 'deny' });
    return false;
  }
  for (const [resource, amount] of Object.entries(item.cost)) {
    world.resources[resource] -= amount;
  }
  if (item.kind === 'tool') {
    world.tools[item.id] = true;
    if (item.id === 'spear') {
      world.selected = ITEMS.findIndex((entry) => entry.id === 'spear');
    }
  } else if (item.kind === 'instant') {
    // Refills are spent on the spot, so they need no slot and no key.
    if (item.id === 'lampoil') {
      world.lampFuel = clamp(world.lampFuel + 30, 0, STATS.fuelMax);
      spawnFloat(world, world.player.x, world.player.y - 46, 'LAMP +30', PALETTE.fuel);
    } else if (item.id === 'brew') {
      world.stats.warmth = clamp(world.stats.warmth + 24, 0, STATS.warmthMax);
      spawnFloat(world, world.player.x, world.player.y - 46, 'WARMTH +24', PALETTE.warmth);
    }
  } else {
    world.inventory[item.id] += 1;
  }
  world.crafted += 1;
  addScore(world, SCORE.craft, world.player.x, world.player.y - 52, `+${SCORE.craft}`);
  toast(world, `${item.name} crafted.`, PALETTE.gold);
  spawnParticles(world, world.player.x, world.player.y - 18, 12, {
    color: ['#ffd27a', '#ffe9b0', '#e2b35c'],
    speed: 55,
    life: 0.65,
    size: 2,
    gravity: -20,
  });
  world.events.push({ type: 'craft', item: item.id });
  return true;
}

/** The six hotbar items, with the count and availability the HUD paints. */
export function hotbarModel(world) {
  return ITEMS.slice(0, 6).map((item) => ({
    item,
    count: item.kind === 'tool' ? (isToolOwned(world, item) ? 1 : 0) : (world.inventory[item.id] ?? 0),
    ready: item.kind === 'tool' ? isToolOwned(world, item) : world.inventory[item.id] > 0,
    selected: ITEMS[world.selected]?.id === item.id,
  }));
}

/** Every recipe with its cost, availability and key, in panel order. */
export function recipeModel(world) {
  return ITEMS.map((item, index) => {
    const check = canCraft(world, item);
    const ownedTool = isToolOwned(world, item);
    return {
      item,
      index,
      key: item.key,
      cost: Object.entries(item.cost).map(([resource, amount]) => ({
        resource,
        amount,
        have: world.resources[resource] ?? 0,
        enough: (world.resources[resource] ?? 0) >= amount,
      })),
      canCraft: check.ok,
      reason: check.reason,
      ownedTool,
      count: item.kind === 'tool' ? (ownedTool ? 1 : 0) : (world.inventory[item.id] ?? 0),
      selected: world.selected === index,
    };
  });
}
