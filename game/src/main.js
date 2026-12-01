// main.js — boots the canvas, owns the screen state (title, playing, paused, victory, loss), routes
// keys and clicks to the keeper or the craft panel, runs the update order, feeds the synth and
// renders. ?shot=night|day|title|win&seed=7 stages a scene for the screenshots.

import { ITEMS, NIGHT_VICTORIES, PALETTE, VIEW } from './config.js';
import { createWorld, dist, islandNorm, resetWorld, toast } from './world.js';
import {
  attackAt,
  castFishing,
  contextHint,
  eat,
  gatherNode,
  placeSelected,
  stoke,
  targetNodeAt,
  updatePlayer,
  useSelected,
} from './player.js';
import { beginNight, updateCreatures } from './creatures.js';
import { craftItem } from './craft.js';
import { craftRowAt, drawHud, drawLose, drawPause, drawTitle, drawWin, hotbarSlotAt } from './hud.js';
import { renderWorld } from './render.js';
import { Input } from './input.js';
import { Synth } from './audio.js';
import { stageShot } from './shots.js';
import { updateEnvironment, updateFishing } from './world.js';

const BEST_KEY = 'beacon.best.score';
const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const baseSeed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;

const world = createWorld(baseSeed);
world.cursor = { x: VIEW.width / 2, y: VIEW.height / 2 };
world.ui = { hoverCraft: -1 };
world.playing = false;
world.hint = null;
world.muted = false;

const input = new Input(canvas).attach();
const synth = new Synth();
let screen = 'title';
let paused = false;
let runCount = 0;
let lastFrame = performance.now();
let shot = Boolean(shotName);

function readBest() {
  try {
    const value = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function writeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // A browser with storage blocked still plays; only the best score is forgotten.
  }
}

world.best = readBest();

if (shot && shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  world.frozen = true;
  world.playing = false;
  world.best = staged.best ?? world.best;
}

function startRun() {
  const best = world.best;
  const muted = world.muted;
  resetWorld(world, baseSeed + runCount);
  runCount += 1;
  world.best = best;
  world.muted = muted;
  world.playing = true;
  world.frozen = false;
  world.ui = { hoverCraft: -1 };
  screen = 'play';
  paused = false;
  synth.ensure();
  synth.setMuted(muted);
}

function finishRun(won) {
  world.playing = false;
  if (world.score > world.best) {
    world.best = world.score;
    writeBest(world.best);
  }
  screen = won ? 'win' : 'lose';
  synth.play(won ? 'win' : 'hurt');
}

function selectSlot(index) {
  if (index < 0 || index >= ITEMS.length) return;
  world.selected = index;
}

function handleKeyPress(code) {
  if (code === 'KeyM') {
    synth.ensure();
    world.muted = synth.toggleMute();
    toast(world, world.muted ? 'Sound muted.' : 'Sound on.', PALETTE.textDim);
    return;
  }
  if (code === 'KeyP' && screen === 'play') {
    paused = !paused;
    return;
  }
  if (code === 'KeyR') {
    startRun();
    return;
  }
  if (screen !== 'play' || paused) return;
  if (code === 'KeyE') {
    eat(world);
    return;
  }
  if (code === 'KeyF') {
    stoke(world);
    return;
  }
  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  if (digit) {
    const index = Number(digit[1]) - 1;
    const again = world.selected === index;
    selectSlot(index);
    if (again && ITEMS[index]?.kind === 'consume') useSelected(world);
    world.events.push({ type: 'select' });
    return;
  }
  if (code === 'Space') {
    attackAt(world, world.cursor.x, world.cursor.y);
  }
}

function currentFireLevel() {
  let level = 0;
  for (const fire of world.fires) {
    if (fire.lit) level = Math.max(level, fire.fuel / 100);
  }
  for (const torch of world.torches) level = Math.max(level, 0.5);
  return level;
}

function processEvents() {
  for (const event of world.events) {
    switch (event.type) {
      case 'gather':
      case 'fish':
      case 'cast':
        synth.play('pickup');
        break;
      case 'hit':
        synth.play('hit');
        break;
      case 'hurt':
        synth.play('hurt');
        break;
      case 'craft':
      case 'place':
        synth.play(event.type === 'craft' ? 'craft' : 'place');
        break;
      case 'stoke':
        synth.play('stoke');
        break;
      case 'eat':
        synth.play('eat');
        break;
      case 'death':
        synth.play('death');
        break;
      case 'thunder':
        synth.play('thunder');
        break;
      case 'deny':
      case 'miss':
        synth.play('deny');
        break;
      case 'phase':
        if (event.phase === 'night') {
          beginNight(world);
          synth.play('howl');
        }
        if (event.phase === 'dusk') synth.play('howl');
        break;
      default:
        break;
    }
  }
  world.events.length = 0;
}

function handleWorldClick(click) {
  const row = craftRowAt(click.x, click.y);
  if (row >= 0) {
    craftItem(world, ITEMS[row]);
    return;
  }
  const slot = hotbarSlotAt(click.x, click.y);
  if (slot >= 0) {
    if (world.selected === slot && ITEMS[slot].kind === 'consume') useSelected(world);
    else selectSlot(slot);
    return;
  }
  const item = ITEMS[world.selected];
  if (item && item.kind === 'place' && world.inventory[item.id] > 0) {
    if (placeSelected(world, click.x, click.y)) return;
  }
  const node = targetNodeAt(world, click.x, click.y);
  if (node) {
    gatherNode(world, node);
    return;
  }
  if (world.tools.rod && islandNorm(click.x, click.y) > 1.0 && dist(world.player.x, world.player.y, click.x, click.y) < 205) {
    if (castFishing(world, click.x, click.y)) return;
  }
  attackAt(world, click.x, click.y);
}

function update(dt) {
  const mouse = input.mouse;
  world.cursor = { x: mouse.x, y: mouse.y };
  world.hint = contextHint(world, world.cursor);
  world.ui.hoverCraft = craftRowAt(mouse.x, mouse.y);

  updatePlayer(world, dt, input.moveVector(), world.cursor);
  updateCreatures(world, dt);
  updateEnvironment(world, dt);
  updateFishing(world, dt);
  processEvents();
  synth.update(dt, {
    rain: world.weather.rain,
    fire: currentFireLevel(),
    night: world.time.phase === 3 || world.time.phase === 2,
  });

  if (world.score > world.best) {
    world.best = world.score;
    writeBest(world.best);
  }
  if (world.stats.health <= 0) {
    finishRun(false);
  } else if (world.nightsSurvived >= NIGHT_VICTORIES) {
    finishRun(true);
  }
}

function draw() {
  ctx.save();
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  renderWorld(ctx, world);
  if (screen === 'play') {
    drawHud(ctx, world);
    if (paused) drawPause(ctx, world);
  } else if (screen === 'title') {
    drawTitle(ctx, world);
  } else if (screen === 'win') {
    drawWin(ctx, world);
  } else if (screen === 'lose') {
    drawLose(ctx, world);
  }
  ctx.restore();
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;

  if (shot) {
    world.cursor = null;
    draw();
    requestAnimationFrame(frame);
    return;
  }

  const keys = input.takePressed();
  const clicks = input.takeClicks();

  if (screen === 'title') {
    for (const code of keys) handleKeyPress(code);
    if (keys.some((code) => code === 'Enter' || code === 'Space') || clicks.length > 0) startRun();
  } else if (screen === 'win' || screen === 'lose') {
    for (const code of keys) {
      if (code === 'KeyR' || code === 'Enter' || code === 'Space') startRun();
      if (code === 'KeyM') handleKeyPress(code);
    }
    if (clicks.length > 0) startRun();
    world.time.elapsed += dt;
  } else if (screen === 'play') {
    for (const code of keys) handleKeyPress(code);
    if (paused) {
      world.cursor = null;
      draw();
      requestAnimationFrame(frame);
      return;
    }
    for (const click of clicks) handleWorldClick(click);
    update(dt);
  }

  world.muted = synth.muted;
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('pointerdown', () => synth.ensure(), { once: true });
window.addEventListener('keydown', () => synth.ensure(), { once: true });

// A tiny read-only handle so a headless playtest can assert the state it just played through.
window.__beacon = {
  world,
  get screen() {
    return screen;
  },
  get paused() {
    return paused;
  },
};

requestAnimationFrame(frame);
