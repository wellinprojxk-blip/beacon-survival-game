// shots.js — the four staged frames behind ?shot=night|day|title|win&seed=7. Each one builds a real
// world from the seed, then sets the clock, builds, crew and action a player would have reached by
// that moment, so the screenshot is a true render of the game rather than a painted mock-up.

import { HEARTH, PHASES } from './config.js';
import { dist, spawnParticles, spawnFloat, toast } from './world.js';
import { spawnCreature } from './creatures.js';

function setTime(world, day, phaseIndex, seconds) {
  world.time.day = day;
  world.time.phase = phaseIndex;
  world.time.t = seconds;
  const phase = PHASES[phaseIndex];
  world.time.clock = phase.fromHour + (seconds / phase.seconds) * (phase.toHour - phase.fromHour);
}

function setWeather(world, kind, rain, fog) {
  world.weather.kind = kind;
  world.weather.rain = rain;
  world.weather.fog = fog;
  world.weather.next = 24;
  world.weather.lightning = 0;
  world.weather.flash = 0;
}

function clearCreatures(world) {
  world.creatures.length = 0;
}

/** Frozen frames never run the update loop, so nudge the staged particles along once by hand. */
function settle(world, seconds = 0.18) {
  for (const particle of world.particles) {
    particle.x += particle.vx * seconds;
    particle.y += particle.vy * seconds;
    particle.vy += particle.gravity * seconds;
    particle.rot = (particle.rot ?? 0) + (particle.spin ?? 0) * seconds;
    particle.life = Math.max(0.12, particle.life - seconds);
  }
  for (const popup of world.popups) popup.y -= 26 * seconds;
}

function nearestNode(world, kind, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const node of world.nodes) {
    if (node.kind !== kind) continue;
    const distance = dist(node.x, node.y, x, y);
    if (distance < bestDistance) {
      best = node;
      bestDistance = distance;
    }
  }
  return best;
}

function stageTitle(world) {
  setTime(world, 1, 0, 9);
  world.time.elapsed = 18;
  world.best = 1240;
  world.score = 0;
  world.stats = { health: 100, hunger: 100, warmth: 100 };
  world.lampFuel = 100;
  world.weather.kind = 'clear';
  world.weather.rain = 0;
  world.weather.fog = 0.06;
  world.fires[0].fuel = 58;
  world.resources = { wood: 2, stone: 1, fiber: 1, berries: 2, fish: 0 };
  world.player.x = 566;
  world.player.y = 512;
  world.player.facing = -1.35;
  world.player.moving = false;
  world.player.swing = 0;
  world.player.gather = 0;
  world.hideMoon = true;
  clearCreatures(world);
  return { screen: 'title', best: world.best };
}

function stageDay(world) {
  setTime(world, 2, 1, 13);
  world.time.elapsed = 96;
  world.weather.kind = 'clear';
  world.weather.rain = 0;
  world.weather.fog = 0.05;
  world.stormNight = false;
  world.best = 980;
  world.score = 285;
  world.repelled = 11;
  world.repelledBy = { bat: 5, wolf: 4, wisp: 2 };
  world.nightsSurvived = 1;
  world.gathered = 37;
  world.crafted = 9;
  world.stats = { health: 94, hunger: 78, warmth: 86 };
  world.lampFuel = 92;
  world.resources = { wood: 8, stone: 6, fiber: 5, berries: 7, fish: 2 };
  world.inventory = { campfire: 0, torch: 1, spear: 0, palisade: 1, bandage: 1, meal: 1 };
  world.tools = { spear: true, lantern: false, rod: true, axe: true, };
  world.selected = 2;

  const bush = nearestNode(world, 'bush', 672, 552);
  const tree = nearestNode(world, 'tree', 700, 520);
  const target = bush ?? tree;
  world.player.x = target.x - 52;
  world.player.y = target.y + 14;
  world.player.facing = Math.atan2(target.y - world.player.y, target.x - world.player.x);
  world.player.gather = 0.2;
  world.player.swing = 0.2;
  world.player.moving = false;
  world.player.step = 2;
  if (target.charges > 1) target.charges -= 1;
  if (target.kind === 'bush') target.berries = target.charges;
  target.harvest = 0.4;

  world.fires = [
    { x: HEARTH.x, y: HEARTH.y, fuel: 82, lit: true, hearth: true, phase: 1.2 },
    { x: 706, y: 506, fuel: 61, lit: true, hearth: false, phase: 3.6 },
  ];
  world.torches = [{ x: 758, y: 566, life: 44, max: 75 }];
  world.palisades = [
    { x: 690, y: 452, angle: 1.05, health: 3 },
    { x: 706, y: 492, angle: 0.55, health: 3 },
    { x: 702, y: 532, angle: -0.2, health: 2 },
    { x: 676, y: 568, angle: -0.85, health: 3 },
  ];
  world.fishing = null;
  clearCreatures(world);
  spawnParticles(world, target.x, target.y - 14, 7, {
    color: ['#b8434f', '#d05a63', '#7a9a52'],
    speed: 62,
    life: 0.7,
    size: 2,
    gravity: 90,
    kind: 'chip',
  });
  spawnParticles(world, target.x, target.y - 18, 6, { color: ['#ffe9b0', '#fff6d8'], speed: 40, life: 0.55, size: 1.8, kind: 'sparkle', gravity: -16 });
  spawnParticles(world, world.player.x, world.player.y + 12, 3, { color: ['#b9a880', '#9b8b66'], speed: 12, life: 0.5, size: 1.6, kind: 'dust' });
  settle(world);
  spawnFloat(world, target.x, target.y - 34, '+5', '#ffca78');
  toast(world, 'Berries +1 · the island is generous today.', '#efe3c8');
  world.banner = { title: 'DAY 2', sub: 'Gather, build, and feed the lamp before dusk.', color: '#ffca78', life: 3.1, max: 4.2 };
  return { screen: 'play', best: world.best };
}

function stageNight(world) {
  setTime(world, 3, 3, 24);
  world.time.elapsed = 214;
  // Night three is a storm night in a real run, so the cover shows what that looks like: rain, a
  // distant strike, and the beam and fire doing all the work against it.
  world.stormNight = true;
  setWeather(world, 'storm', 0.9, 0.2);
  world.weather.flash = 0.34;
  world.weather.bolt = { x: 214, life: 1.1, max: 1.5, seed: 21 };
  world.best = 1180;
  world.score = 665;
  world.repelled = 23;
  world.nightsSurvived = 2;
  world.gathered = 64;
  world.crafted = 14;
  world.combo = 4;
  world.comboTimer = 3.4;
  world.stats = { health: 76, hunger: 61, warmth: 54 };
  world.lampFuel = 63;
  world.beam.angle = 0.6;
  world.resources = { wood: 4, stone: 3, fiber: 2, berries: 1, fish: 1 };
  world.inventory = { campfire: 0, torch: 2, spear: 0, palisade: 1, bandage: 1, meal: 0 };
  // The lantern is on: the cover should show the keeper carrying his own small light out into the dark.
  world.tools = { spear: true, lantern: true, rod: true, axe: true, cloak: true };
  world.selected = 2;
  world.repelledBy = { bat: 10, wolf: 8, wisp: 5 };

  world.fires = [{ x: HEARTH.x, y: HEARTH.y, fuel: 74, lit: true, hearth: true, phase: 2.1 }];
  world.torches = [{ x: 742, y: 598, life: 31, max: 75 }];
  world.palisades = [
    { x: 700, y: 430, angle: 1.15, health: 3 },
    { x: 716, y: 466, angle: 0.5, health: 3 },
    { x: 714, y: 504, angle: -0.12, health: 2 },
    { x: 696, y: 544, angle: -0.78, health: 3 },
  ];
  world.player.x = 646;
  world.player.y = 548;
  world.player.facing = 0.12;
  world.player.moving = false;
  world.player.swing = 0;
  world.player.gather = 0;
  world.player.step = 0;
  world.fishing = null;

  clearCreatures(world);
  const bat = spawnCreature(world, 'bat', 762, 430, 'small');
  bat.hp = 2;
  bat.facing = Math.PI;
  bat.showBar = 2;
  bat.bobPhase = 1.2;
  const wolf = spawnCreature(world, 'wolf', 792, 520, 'shade');
  wolf.hp = 3;
  wolf.facing = Math.PI;
  wolf.showBar = 2;
  wolf.bobPhase = 0.8;
  const wisp = spawnCreature(world, 'wisp', 776, 574, 'fog');
  wisp.hp = 2;
  wisp.facing = Math.PI;
  wisp.showBar = 2;
  wisp.bobPhase = 2.4;
  spawnCreature(world, 'wolf', 930, 446, 'dire').showBar = 0;
  spawnCreature(world, 'bat', 948, 636, 'great').showBar = 0;
  // Two more pressing in further round the light, so the edge of the beam looks crowded.
  const moreBat = spawnCreature(world, 'bat', 742, 604, 'small');
  moreBat.hp = 2;
  moreBat.facing = Math.PI * 0.8;
  moreBat.showBar = 1.4;
  const moreWisp = spawnCreature(world, 'wisp', 806, 404, 'lantern');
  moreWisp.hp = 3;
  moreWisp.facing = Math.PI;
  moreWisp.showBar = 1.4;

  for (const fire of world.fires) {
    for (let i = 0; i < 9; i += 1) {
      spawnParticles(world, fire.x + (i - 4) * 2.6, fire.y - 10 - (i % 4) * 6, 1, {
        color: ['#ffb13b', '#ff7a2d', '#ffe6a3'],
        speed: 20,
        kind: 'ember',
        life: 1.3,
        size: 1.5,
        gravity: -26,
      });
    }
  }
  spawnParticles(world, wisp.x, wisp.y, 10, {
    color: ['#79c7e8', '#c8f0ff'],
    speed: 28,
    life: 0.9,
    size: 2,
    kind: 'poof',
  });
  spawnParticles(world, wisp.x, wisp.y, 2, { color: 'rgba(200, 240, 255, 0.9)', speed: 0, life: 0.55, size: 6, kind: 'ripple' });
  spawnParticles(world, wisp.x, wisp.y - 6, 7, { color: ['#ffffff', '#c8f0ff'], speed: 36, life: 0.6, size: 1.7, kind: 'sparkle', gravity: -18 });
  // Wood smoke and grit catching the firelight close to the hearth.
  spawnParticles(world, world.fires[0].x + 12, world.fires[0].y - 22, 5, { color: ['#8f959c', '#a5a9ad'], speed: 14, life: 1.6, size: 3.2, kind: 'dust', gravity: -12 });
  settle(world);
  spawnFloat(world, 878, 400, 'REPELLED', '#ffca78');
  spawnFloat(world, 892, 424, '+30', '#ffe9b0');
  toast(world, 'The beam catches the gloombat at the edge of the light.', '#efe3c8');
  world.banner = null;
  world.ui = { hoverCraft: -1 };
  world.hideMoon = false;
  return { screen: 'play', best: world.best };
}

function stageWin(world) {
  setTime(world, 6, 0, 3);
  world.time.elapsed = 726;
  world.weather.kind = 'clear';
  world.weather.rain = 0;
  world.weather.fog = 0.03;
  world.stormNight = false;
  world.score = 1595;
  world.best = 1595;
  world.repelled = 47;
  world.repelledBy = { bat: 21, wolf: 17, wisp: 9 };
  world.nightsSurvived = 5;
  world.gathered = 118;
  world.crafted = 24;
  world.stats = { health: 58, hunger: 44, warmth: 72 };
  world.lampFuel = 34;
  world.resources = { wood: 2, stone: 1, fiber: 1, berries: 2, fish: 1 };
  world.inventory = { campfire: 0, torch: 0, spear: 0, palisade: 0, bandage: 0, meal: 0 };
  world.tools = { spear: true, lantern: true, rod: true, axe: true, cloak: true };
  world.fires = [{ x: HEARTH.x, y: HEARTH.y, fuel: 22, lit: true, hearth: true, phase: 0.9 }];
  world.torches = [];
  world.palisades = [
    { x: 700, y: 430, angle: 1.15, health: 1 },
    { x: 716, y: 466, angle: 0.5, health: 2 },
  ];
  world.player.x = 606;
  world.player.y = 516;
  world.player.facing = -0.4;
  world.player.moving = false;
  world.player.swing = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.hideMoon = true;
  clearCreatures(world);
  world.cursor = null;
  return { screen: 'win', best: world.best };
}

/**
 * Set `world` to the named scene and return the screen main.js should draw plus the best score to
 * show. Any unknown name falls back to the title, so a typo still renders a real frame.
 */
export function stageShot(name, world) {
  const known = name === 'night' || name === 'day' || name === 'win' ? name : 'title';
  world.frozen = true;
  world.playing = false;
  world.cursor = null;
  world.hint = null;
  world.events.length = 0;
  if (known === 'night') return stageNight(world);
  if (known === 'day') return stageDay(world);
  if (known === 'win') return stageWin(world);
  return stageTitle(world);
}

