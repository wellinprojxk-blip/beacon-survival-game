// hud.js — everything painted over the island: the three survival bars, the clock and weather, the
// lamp gauge, the nine-row craft panel, the six-slot hotbar, floating score and combo readouts, the
// night banner, and the title, pause, victory and loss screens. All original shapes and type.

import {
  ITEM_BY_ID,
  ITEMS,
  NIGHT_VICTORIES,
  PALETTE,
  PHASES,
  RESOURCE_LABELS,
  STATS,
  SUBTITLE,
  TITLE,
  VIEW,
} from './config.js';
import { hotbarModel, recipeModel } from './craft.js';
import { gameClock, isNight } from './world.js';

export const HUD_LAYOUT = {
  stats: { x: 18, y: 14, w: 342, h: 122 },
  center: { x: 430, y: 10, w: 430, h: 88 },
  lamp: { x: 1006, y: 10, w: 258, h: 96 },
  craft: { x: 1006, y: 118, w: 258, h: 500 },
  hotbar: { x: 378, y: 626, w: 524, h: 80, slot: 78, gap: 9 },
};

const RESOURCE_ORDER = ['wood', 'stone', 'fiber', 'berries', 'fish'];
const RESOURCE_COLORS = {
  wood: '#a57c4d',
  stone: '#9aa3ae',
  fiber: '#a9bf82',
  berries: '#c2505c',
  fish: '#8cc7dc',
};

export function roundRect(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = `rgba(8, 14, 23, ${alpha})`;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function label(ctx, text, x, y, size = 10, color = PALETTE.textDim, align = 'left', font = PALETTE.ui) {
  ctx.font = `600 ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function spacedText(ctx, text, x, y, spacing, color, size, font = PALETTE.serif, align = 'center') {
  ctx.save();
  ctx.font = `700 ${size}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  const chars = [...text];
  const widths = chars.map((char) => ctx.measureText(char).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + spacing * (chars.length - 1);
  let cursor = align === 'center' ? x - total / 2 : x;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], cursor + widths[i] / 2, y);
    cursor += widths[i] + spacing;
  }
  ctx.restore();
}

function heartIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 16;
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-1, 1, -7, -1, -7, -5);
  ctx.bezierCurveTo(-7, -9, -2, -10, 0, -6);
  ctx.bezierCurveTo(2, -10, 7, -9, 7, -5);
  ctx.bezierCurveTo(7, -1, 1, 1, 0, 5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function hungerIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 18, size / 18);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-5, -8);
  ctx.lineTo(-5, 8);
  ctx.moveTo(-8, -8);
  ctx.lineTo(-8, -2);
  ctx.quadraticCurveTo(-5, 1, -2, -2);
  ctx.lineTo(-2, -8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(4, 2, 4.5, -0.4, 2.4);
  ctx.lineTo(8, 8);
  ctx.lineTo(3, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function flameIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 18, size / 18);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.bezierCurveTo(6, -3, 7, 2, 4, 6);
  ctx.bezierCurveTo(2, 8, -2, 8, -4, 6);
  ctx.bezierCurveTo(-7, 2, -5, -2, -2, -5);
  ctx.bezierCurveTo(-1, -2, 1, -1, 1, -3);
  ctx.bezierCurveTo(2, -5, 1, -7, 0, -9);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function dropIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.bezierCurveTo(4, -2, 5, 1, 5, 3);
  ctx.arc(0, 3, 5, 0, Math.PI);
  ctx.bezierCurveTo(-5, 1, -4, -2, 0, -7);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function drawResourceIcon(ctx, resource, x, y, size) {
  const color = RESOURCE_COLORS[resource];
  ctx.save();
  if (resource === 'wood') {
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.fillStyle = color;
    roundRect(ctx, -size / 2, -size / 5, size, size / 2.5, size / 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(50,34,20,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(size / 2 - 1, 0, size / 5, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  } else if (resource === 'stone') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - size / 2, y + size / 3);
    ctx.lineTo(x - size / 2.6, y - size / 3);
    ctx.lineTo(x + size / 4, y - size / 2.2);
    ctx.lineTo(x + size / 2, y + size / 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(x - size / 3, y - size / 4);
    ctx.lineTo(x + size / 5, y - size / 3);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  } else if (resource === 'fiber') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * size * 0.2, y + size / 2);
      ctx.quadraticCurveTo(x + i * size * 0.45, y, x + i * size * 0.28, y - size / 2);
      ctx.stroke();
    }
  } else if (resource === 'berries') {
    ctx.fillStyle = color;
    for (const [dx, dy] of [[-3, -2], [2, -3], [0, 2]]) {
      ctx.beginPath();
      ctx.arc(x + dx * (size / 14), y + dy * (size / 14), size / 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#5f7f4c';
    ctx.beginPath();
    ctx.ellipse(x + size / 3, y - size / 2.8, size / 5, size / 8, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, size / 2.1, size / 3.4, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - size / 2.6, y);
    ctx.lineTo(x - size / 1.7, y - size / 3.2);
    ctx.lineTo(x - size / 2, y + size / 3.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0c1c26';
    ctx.beginPath();
    ctx.arc(x + size / 4.5, y - size / 12, size / 15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawItemIcon(ctx, id, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 32;
  ctx.scale(s, s);
  if (id === 'campfire') {
    ctx.fillStyle = '#6b5236';
    roundRect(ctx, -13, 4, 26, 6, 3);
    ctx.fill();
    ctx.strokeStyle = '#8f6d45';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 9);
    ctx.lineTo(11, 2);
    ctx.moveTo(-11, 1);
    ctx.lineTo(12, 9);
    ctx.stroke();
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.bezierCurveTo(8, -5, 7, 3, 3, 5);
    ctx.bezierCurveTo(-4, 8, -8, 2, -5, -3);
    ctx.bezierCurveTo(-3, 0, -1, 0, -1, -3);
    ctx.bezierCurveTo(-1, -7, 0, -10, 0, -14);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireHot;
    ctx.beginPath();
    ctx.ellipse(0, 1, 3, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'torch') {
    ctx.strokeStyle = '#8a6a44';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-3, 13);
    ctx.lineTo(4, -4);
    ctx.stroke();
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.moveTo(5, -5);
    ctx.bezierCurveTo(12, -9, 10, -17, 6, -18);
    ctx.bezierCurveTo(7, -12, 1, -12, 2, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireHot;
    ctx.beginPath();
    ctx.ellipse(5, -8, 2.4, 4, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'spear') {
    ctx.strokeStyle = '#a57c4d';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-11, 13);
    ctx.lineTo(8, -8);
    ctx.stroke();
    ctx.fillStyle = '#c8cdd4';
    ctx.beginPath();
    ctx.moveTo(6, -8);
    ctx.lineTo(15, -15);
    ctx.lineTo(9, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a5838';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, -6);
    ctx.lineTo(8, -1);
    ctx.stroke();
  } else if (id === 'palisade') {
    for (let i = -1; i <= 1; i += 1) {
      ctx.fillStyle = i === 0 ? '#a57c4d' : '#7a5838';
      ctx.beginPath();
      ctx.moveTo(i * 9 - 4, 13);
      ctx.lineTo(i * 9 - 4, -7 - Math.abs(i) * 3);
      ctx.lineTo(i * 9, -13 - Math.abs(i) * 2);
      ctx.lineTo(i * 9 + 4, -7 - Math.abs(i) * 3);
      ctx.lineTo(i * 9 + 4, 13);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#5a4028';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-13, -1);
    ctx.lineTo(13, -1);
    ctx.stroke();
  } else if (id === 'bandage') {
    ctx.save();
    ctx.rotate(-0.7);
    ctx.fillStyle = '#e7dcc2';
    roundRect(ctx, -12, -6, 24, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#c9b896';
    ctx.fillRect(-3, -6, 6, 12);
    ctx.restore();
    ctx.fillStyle = '#b8434f';
    ctx.beginPath();
    ctx.arc(-6, -6, 2.4, 0, Math.PI * 2);
    ctx.arc(6, 6, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'meal') {
    ctx.fillStyle = '#b9a17a';
    ctx.beginPath();
    ctx.moveTo(-13, 2);
    ctx.quadraticCurveTo(0, 17, 13, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a6a44';
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d98f5c';
    ctx.beginPath();
    ctx.arc(-4, -2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c2505c';
    ctx.beginPath();
    ctx.arc(4, -4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,230,210,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-3, -10);
    ctx.quadraticCurveTo(-5, -14, -2, -17);
    ctx.moveTo(4, -10);
    ctx.quadraticCurveTo(2, -15, 5, -18);
    ctx.stroke();
  } else if (id === 'lantern') {
    ctx.strokeStyle = '#8b95a0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -9, 5, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,205,110,0.9)';
    roundRect(ctx, -7, -6, 14, 16, 3);
    ctx.fill();
    ctx.strokeStyle = '#5a6470';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-8.5, -7.5, 17, 19);
    ctx.fillStyle = '#ffefa8';
    ctx.beginPath();
    ctx.arc(0, 2, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'rod') {
    ctx.strokeStyle = '#a57c4d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 14);
    ctx.quadraticCurveTo(2, 4, 12, -14);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220,235,240,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, -14);
    ctx.quadraticCurveTo(14, 2, 8, 10);
    ctx.stroke();
    ctx.fillStyle = '#c8cdd4';
    ctx.beginPath();
    ctx.arc(8, 11, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'axe') {
    ctx.strokeStyle = '#8a6a44';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-8, 14);
    ctx.lineTo(4, -10);
    ctx.stroke();
    ctx.fillStyle = '#b9c2cb';
    ctx.beginPath();
    ctx.moveTo(2, -12);
    ctx.lineTo(14, -8);
    ctx.lineTo(10, 3);
    ctx.lineTo(0, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7b8792';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function statBar(ctx, x, y, w, labelText, value, max, color, icon) {
  const h = 12;
  ctx.save();
  label(ctx, labelText, x + 18, y + h / 2 + 0.5, 10, PALETTE.textDim);
  roundRect(ctx, x + 74, y, w - 74, h, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fill();
  roundRect(ctx, x + 74, y, Math.max(0, (w - 74) * (value / max)), h, 6);
  const gradient = ctx.createLinearGradient(x + 74, y, x + w, y);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 74, y, w - 74, h, 6);
  ctx.stroke();
  if (icon === 'heart') heartIcon(ctx, x + 8, y + h / 2, 14, color);
  else if (icon === 'hunger') hungerIcon(ctx, x + 8, y + h / 2, 15, color);
  else flameIcon(ctx, x + 8, y + h / 2, 15, color);
  label(ctx, String(Math.round(value)), x + w - 2, y + h / 2 + 0.5, 10, PALETTE.text, 'right');
  ctx.restore();
}

function weatherIcon(ctx, weather, night, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (weather.rain > 0.45) {
    ctx.fillStyle = weather.kind === 'storm' ? '#7f8ea8' : '#8c9db3';
    ctx.beginPath();
    ctx.arc(-5, -2, 6, 0, Math.PI * 2);
    ctx.arc(4, -4, 7, 0, Math.PI * 2);
    ctx.arc(9, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-9, -1, 20, 5);
    ctx.strokeStyle = '#9fd7e6';
    ctx.lineWidth = 1.6;
    for (let i = -6; i <= 8; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, 6);
      ctx.lineTo(i - 2, 11);
      ctx.stroke();
    }
    if (weather.kind === 'storm') {
      ctx.fillStyle = PALETTE.fuel;
      ctx.beginPath();
      ctx.moveTo(1, 5);
      ctx.lineTo(-2, 12);
      ctx.lineTo(1, 12);
      ctx.lineTo(-1, 17);
      ctx.lineTo(5, 9);
      ctx.lineTo(2, 9);
      ctx.closePath();
      ctx.fill();
    }
  } else if (weather.fog > 0.35) {
    ctx.strokeStyle = '#a9bccb';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-10, -5 + i * 6);
      ctx.quadraticCurveTo(-2, -9 + i * 6, 5, -5 + i * 6);
      ctx.quadraticCurveTo(9, -3 + i * 6, 11, -5 + i * 6);
      ctx.stroke();
    }
  } else if (night) {
    ctx.fillStyle = PALETTE.moonlight;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10,18,30,1)';
    ctx.beginPath();
    ctx.arc(4, -2, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,202,120,0.8)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 7, Math.sin(angle) * 7);
      ctx.lineTo(Math.cos(angle) * 10, Math.sin(angle) * 10);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawStats(ctx, world) {
  const { x, y, w, h } = HUD_LAYOUT.stats;
  panel(ctx, x, y, w, h, 0.72);
  statBar(ctx, x + 10, y + 14, w - 26, 'HEALTH', world.stats.health, STATS.healthMax, PALETTE.health, 'heart');
  statBar(ctx, x + 10, y + 34, w - 26, 'HUNGER', world.stats.hunger, STATS.hungerMax, PALETTE.hunger, 'hunger');
  statBar(ctx, x + 10, y + 54, w - 26, 'WARMTH', world.stats.warmth, STATS.warmthMax, PALETTE.warmth, 'flame');
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 72);
  ctx.lineTo(x + w - 10, y + 72);
  ctx.stroke();
  ctx.restore();
  let cursor = x + 12;
  for (const resource of RESOURCE_ORDER) {
    drawResourceIcon(ctx, resource, cursor + 8, y + 90, 15);
    label(ctx, String(world.resources[resource]), cursor + 20, y + 90, 11, PALETTE.text);
    label(ctx, RESOURCE_LABELS[resource].toUpperCase(), cursor + 20, y + 106, 7.5, PALETTE.textDim);
    cursor += 65;
  }
}

export function drawCenter(ctx, world) {
  const { x, y, w, h } = HUD_LAYOUT.center;
  panel(ctx, x, y, w, h, 0.66);
  const phase = PHASES[world.time.phase];
  label(ctx, `DAY ${world.time.day}`, x + w / 2, y + 22, 20, PALETTE.gold, 'center', PALETTE.serif);
  label(ctx, gameClock(world), x + w / 2 - 44, y + 50, 17, PALETTE.text, 'center');
  label(ctx, phase.label.toUpperCase(), x + w / 2 + 52, y + 51, 11, phase.id === 'night' ? PALETTE.moonlight : PALETTE.textDim, 'center');
  weatherIcon(ctx, world.weather, isNight(world), x + w / 2 - 128, y + 51);
  const weatherName = world.weather.kind === 'clear' ? (isNight(world) ? 'Clear Night' : 'Clear') : (world.weather.kind === 'fog' ? 'Sea Fog' : world.weather.kind === 'drizzle' ? 'Light Rain' : world.weather.kind === 'rain' ? 'Rain' : 'Storm');
  label(ctx, weatherName.toUpperCase(), x + w / 2 - 110, y + 70, 8, PALETTE.textDim, 'left');
  if (world.stormNight) {
    label(ctx, 'STORM NIGHT · DOUBLE SCORE', x + w / 2, y + 70, 9, PALETTE.fuel, 'center');
  } else if (phase.id === 'night') {
    label(ctx, `NIGHT ${world.time.day} OF ${NIGHT_VICTORIES} · ${Math.max(0, Math.ceil(phase.seconds - world.time.t))}s TO DAWN`, x + w / 2, y + 70, 8, PALETTE.moonlight, 'center');
  } else {
    label(ctx, `NIGHTS HELD ${world.nightsSurvived} OF ${NIGHT_VICTORIES}`, x + w / 2, y + 70, 8, PALETTE.textDim, 'center');
  }
  ctx.save();
  ctx.strokeStyle = 'rgba(255,202,120,0.18)';
  ctx.lineWidth = 1;
  const progress = (world.time.phase + world.time.t / phase.seconds) / PHASES.length;
  roundRect(ctx, x + 20, y + h - 6, w - 40, 2, 1);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x + 20, y + h - 6, (w - 40) * progress, 2);
  ctx.restore();
}

export function drawLamp(ctx, world) {
  const { x, y, w } = HUD_LAYOUT.lamp;
  panel(ctx, x, y, w, 96, 0.72);
  label(ctx, 'LAMP FUEL', x + 14, y + 18, 9, PALETTE.textDim);
  label(ctx, `${Math.round(world.lampFuel)}%`, x + w - 14, y + 20, 22, world.lampFuel < 20 ? PALETTE.danger : PALETTE.fuel, 'right', PALETTE.serif);
  const barWidth = w - 28;
  roundRect(ctx, x + 14, y + 34, barWidth, 9, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  roundRect(ctx, x + 14, y + 34, barWidth * (world.lampFuel / STATS.fuelMax), 9, 4);
  ctx.fillStyle = PALETTE.fuel;
  ctx.fill();
  label(ctx, `REPELLED  ${world.repelled}`, x + 14, y + 61, 10, PALETTE.text);
  label(ctx, `NIGHTS  ${world.nightsSurvived}/${NIGHT_VICTORIES}`, x + w - 14, y + 61, 10, PALETTE.text, 'right');
  label(ctx, `BEST  ${world.best}`, x + 14, y + 80, 9, PALETTE.textDim);
  label(ctx, `SCORE  ${world.score}`, x + w - 14, y + 80, 11, PALETTE.gold, 'right');
}

export function craftRowRect(index) {
  const panelRect = HUD_LAYOUT.craft;
  return { x: panelRect.x + 10, y: panelRect.y + 48 + index * 49, w: panelRect.w - 20, h: 45 };
}

export function craftRowAt(mx, my) {
  for (let i = 0; i < ITEMS.length; i += 1) {
    const rect = craftRowRect(i);
    if (mx >= rect.x && mx <= rect.x + rect.w && my >= rect.y && my <= rect.y + rect.h) return i;
  }
  return -1;
}

export function hotbarSlotRect(index) {
  const { x, y, slot, gap } = HUD_LAYOUT.hotbar;
  return { x: x + index * (slot + gap), y, w: slot, h: slot };
}

export function hotbarSlotAt(mx, my) {
  for (let i = 0; i < 6; i += 1) {
    const rect = hotbarSlotRect(i);
    if (mx >= rect.x && mx <= rect.x + rect.w && my >= rect.y && my <= rect.y + rect.h) return i;
  }
  return -1;
}

export function drawCraftPanel(ctx, world) {
  const { x, y, w, h } = HUD_LAYOUT.craft;
  const recipes = recipeModel(world);
  panel(ctx, x, y, w, h, 0.82);
  label(ctx, 'CRAFT', x + 14, y + 20, 15, PALETTE.gold, 'left', PALETTE.serif);
  label(ctx, 'CLICK A ROW · KEYS 1-9', x + w - 12, y + 20, 7.5, PALETTE.textDim, 'right');
  ctx.save();
  ctx.strokeStyle = 'rgba(255,202,120,0.16)';
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 34);
  ctx.lineTo(x + w - 12, y + 34);
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < recipes.length; i += 1) {
    const recipe = recipes[i];
    const rect = craftRowRect(i);
    const available = recipe.canCraft;
    const hover = world.ui?.hoverCraft === i;
    if (hover) {
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
      ctx.fillStyle = 'rgba(255,202,120,0.08)';
      ctx.fill();
    }
    if (recipe.selected) {
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
      ctx.strokeStyle = 'rgba(255,202,120,0.5)';
      ctx.stroke();
    }
    label(ctx, String(recipe.key), rect.x + 11, rect.y + 14, 9, available ? PALETTE.gold : 'rgba(200,180,140,0.35)', 'center');
    drawItemIcon(ctx, recipe.item.id, rect.x + 34, rect.y + 25, 24);
    label(ctx, recipe.item.name.toUpperCase(), rect.x + 52, rect.y + 14, 9.5, available ? PALETTE.text : 'rgba(239,227,200,0.5)');
    const costText = recipe.cost.map((entry) => `${entry.amount} ${entry.resource}`).join('  ');
    label(ctx, costText, rect.x + 52, rect.y + 30, 7.5, available ? PALETTE.textDim : 'rgba(168,154,125,0.55)');
    if (recipe.ownedTool) {
      label(ctx, 'READY', rect.x + rect.w - 10, rect.y + 15, 8, PALETTE.gold, 'right');
    } else if (recipe.count > 0) {
      label(ctx, `×${recipe.count}`, rect.x + rect.w - 10, rect.y + 15, 10, PALETTE.text, 'right');
    } else if (recipe.item.needsFire) {
      label(ctx, recipe.reason === 'Needs a lit fire' ? 'NO FIRE' : '', rect.x + rect.w - 10, rect.y + 15, 7.5, PALETTE.danger, 'right');
    }
    if (!available && recipe.reason && recipe.reason !== 'Already crafted' && !recipe.item.needsFire) {
      label(ctx, recipe.reason.toUpperCase(), rect.x + 52, rect.y + 40, 7, 'rgba(226,85,91,0.8)');
    }
  }
  label(ctx, 'SPEAR: CLICK TO STRIKE · F STOKE · E EAT', x + w / 2, y + h - 12, 7.5, PALETTE.textDim, 'center');
}

export function drawHotbar(ctx, world) {
  const slots = hotbarModel(world);
  for (let i = 0; i < slots.length; i += 1) {
    const slot = slots[i];
    const rect = hotbarSlotRect(i);
    ctx.save();
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fillStyle = slot.selected ? 'rgba(38,32,22,0.92)' : 'rgba(8,14,23,0.84)';
    ctx.fill();
    ctx.strokeStyle = slot.selected ? PALETTE.gold : 'rgba(255,202,120,0.22)';
    ctx.lineWidth = slot.selected ? 2 : 1;
    ctx.stroke();
    if (slot.selected) {
      ctx.shadowColor = 'rgba(255,202,120,0.55)';
      ctx.shadowBlur = 12;
      ctx.stroke();
    }
    ctx.restore();
    label(ctx, String(i + 1), rect.x + 8, rect.y + 10, 9, slot.selected ? PALETTE.gold : PALETTE.textDim);
    drawItemIcon(ctx, slot.item.id, rect.x + rect.w / 2, rect.y + 32, 28);
    label(ctx, slot.item.name.toUpperCase(), rect.x + rect.w / 2, rect.y + 56, 6.8, slot.ready ? PALETTE.text : 'rgba(239,227,200,0.45)', 'center');
    if (slot.count > 0) {
      label(ctx, `×${slot.count}`, rect.x + rect.w - 7, rect.y + 10, 9, PALETTE.gold, 'right');
    } else if (!slot.ready) {
      label(ctx, '—', rect.x + rect.w - 7, rect.y + 10, 9, PALETTE.textDim, 'right');
    }
    if (slot.item.kind === 'consume' && slot.ready) {
      label(ctx, 'USE', rect.x + rect.w / 2, rect.y + 68, 6, PALETTE.gold, 'center');
    }
  }
}

export function drawEffects(ctx, world) {
  for (const popup of world.popups) {
    const alpha = Math.min(1, popup.life / popup.max * 2.2);
    // Combo text is the one popup that can be born near the bottom of the world: keep it above the
    // hotbar (which starts at y 626) so it never writes over the slots.
    const y = popup.text.startsWith('COMBO') ? Math.min(popup.y, 604) : popup.y;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 13px ${PALETTE.ui}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(popup.text, popup.x + 1, y + 1);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x, y);
    ctx.restore();
  }
  if (world.combo > 1) {
    const alpha = Math.min(1, world.comboTimer / 1.2);
    ctx.save();
    ctx.globalAlpha = alpha;
    // The one and only combo readout: centred above the hotbar (which starts at y 626), never on it.
    panel(ctx, VIEW.width / 2 - 84, 570, 168, 40, 0.8);
    ctx.font = `700 17px ${PALETTE.serif}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.beamSoft;
    ctx.fillText(`COMBO ×${world.combo}`, VIEW.width / 2, 587);
    label(ctx, `${world.comboTimer.toFixed(1)}s`, VIEW.width / 2, 604, 7, PALETTE.textDim, 'center');
    ctx.restore();
  }
  if (world.banner) {
    const banner = world.banner;
    const fadeIn = Math.min(1, (banner.max - banner.life) * 2.5);
    const fadeOut = Math.min(1, banner.life * 1.4);
    ctx.save();
    ctx.globalAlpha = Math.min(fadeIn, fadeOut);
    const width = 520;
    const x = VIEW.width / 2 - width / 2 - 24;
    panel(ctx, x, 152, width + 48, 60, 0.7);
    spacedText(ctx, banner.title, VIEW.width / 2, 176, 4, banner.color, 24);
    label(ctx, banner.sub, VIEW.width / 2, 199, 9, PALETTE.textDim, 'center');
    ctx.restore();
  }
  if (world.timeOfDayFlash > 0.01) {
    ctx.save();
    ctx.globalAlpha = world.timeOfDayFlash * 0.18;
    ctx.fillStyle = PALETTE.beamSoft;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.restore();
  }
}

export function drawToasts(ctx, world) {
  let y = VIEW.height - 118;
  for (let i = world.toasts.length - 1; i >= 0; i -= 1) {
    const message = world.toasts[i];
    const alpha = Math.min(1, message.life / 0.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `600 11px ${PALETTE.ui}`;
    const width = ctx.measureText(message.text).width + 26;
    roundRect(ctx, 20, y - 12, width, 24, 5);
    ctx.fillStyle = 'rgba(8,14,23,0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,202,120,0.18)';
    ctx.stroke();
    label(ctx, message.text, 33, y, 11, message.color);
    ctx.restore();
    y -= 29;
  }
}

export function drawCursorHint(ctx, world) {
  // The hint is anchored to the pointer, and a paused or staged frame has no pointer.
  if (!world.hint || !world.cursor) return;
  const x = Math.min(VIEW.width - 200, world.cursor.x + 18);
  const y = Math.max(120, world.cursor.y - 20);
  ctx.save();
  ctx.font = `600 10px ${PALETTE.ui}`;
  const width = ctx.measureText(world.hint).width + 18;
  roundRect(ctx, x, y, width, 22, 5);
  ctx.fillStyle = 'rgba(8,14,23,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,202,120,0.25)';
  ctx.stroke();
  label(ctx, world.hint, x + 9, y + 11, 10, PALETTE.text);
  ctx.restore();
}

export function drawControlHint(ctx, world) {
  ctx.save();
  ctx.globalAlpha = 0.62;
  label(ctx, 'WASD MOVE · CLICK GATHER/STRIKE · F STOKE · E EAT', 20, VIEW.height - 8, 8, PALETTE.textDim);
  label(ctx, `M ${world.muted ? 'SOUND OFF' : 'MUTE'} · P PAUSE · R RESTART`, VIEW.width - 20, VIEW.height - 8, 8, PALETTE.textDim, 'right');
  ctx.restore();
}

function overlay(ctx, alpha = 0.72) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, `rgba(3, 7, 15, ${alpha + 0.1})`);
  gradient.addColorStop(0.5, `rgba(3, 7, 15, ${alpha})`);
  gradient.addColorStop(1, `rgba(3, 7, 15, ${alpha + 0.14})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function decorativeRule(ctx, y, width = 420) {
  const x = VIEW.width / 2 - width / 2;
  const gradient = ctx.createLinearGradient(x, y, x + width, y);
  gradient.addColorStop(0, 'rgba(255,202,120,0)');
  gradient.addColorStop(0.5, 'rgba(255,202,120,0.7)');
  gradient.addColorStop(1, 'rgba(255,202,120,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, width, 1);
  ctx.fillStyle = PALETTE.gold;
  ctx.save();
  ctx.translate(VIEW.width / 2, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-2.5, -2.5, 5, 5);
  ctx.restore();
}

export function drawTitle(ctx, world) {
  overlay(ctx, 0.66);
  ctx.save();
  const glow = ctx.createRadialGradient(VIEW.width / 2, 250, 20, VIEW.width / 2, 250, 330);
  glow.addColorStop(0, 'rgba(255,190,90,0.18)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
  spacedText(ctx, TITLE, VIEW.width / 2, 170, 22, PALETTE.text, 86, PALETTE.serif);
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,90,0.5)';
  ctx.shadowBlur = 26;
  spacedText(ctx, TITLE, VIEW.width / 2, 170, 22, 'rgba(255,220,150,0.28)', 86, PALETTE.serif);
  ctx.restore();
  label(ctx, SUBTITLE.toUpperCase(), VIEW.width / 2, 226, 12, PALETTE.gold, 'center');
  decorativeRule(ctx, 250, 520);
  label(ctx, 'A lighthouse keeper. Five nights. One lamp that must not go out.', VIEW.width / 2, 280, 13, PALETTE.text, 'center');
  label(ctx, 'Gather by day. Craft by dusk. Hold the beam through the dark.', VIEW.width / 2, 302, 13, PALETTE.textDim, 'center');

  const cardX = VIEW.width / 2 - 270;
  const cardY = 334;
  panel(ctx, cardX, cardY, 540, 178, 0.86);
  label(ctx, 'THE KEEPER’S RULES', VIEW.width / 2, cardY + 22, 12, PALETTE.gold, 'center', PALETTE.serif);
  const lines = [
    ['WASD', 'walk the island · mouse to aim'],
    ['CLICK', 'gather trees, rocks, bushes, reeds; strike with the spear'],
    ['F / E', 'stoke the lamp or fire with wood · eat berries or fish'],
    ['1-9', 'pick a craft or tool · P pause · M mute · R restart'],
  ];
  let ly = cardY + 50;
  for (const [key, description] of lines) {
    label(ctx, key, cardX + 28, ly, 10, PALETTE.gold);
    label(ctx, description, cardX + 92, ly, 10, PALETTE.text);
    ly += 26;
  }
  label(ctx, 'Survive five nights. The dawn of day six is the win.', VIEW.width / 2, cardY + 156, 10, PALETTE.textDim, 'center');

  const pulse = 0.88 + Math.sin(world.time.elapsed * 2.4) * 0.12;
  ctx.save();
  ctx.globalAlpha = pulse;
  panel(ctx, VIEW.width / 2 - 198, 546, 396, 48, 0.95);
  ctx.shadowColor = 'rgba(255, 210, 130, 0.55)';
  ctx.shadowBlur = 14;
  label(ctx, 'PRESS ENTER OR CLICK TO LIGHT THE LAMP', VIEW.width / 2, 570, 13, '#fff2cc', 'center');
  ctx.restore();
  label(ctx, `BEST SCORE  ${world.best}`, VIEW.width / 2, 620, 11, PALETTE.textDim, 'center');
  label(ctx, 'An original game · hand-drawn shapes and synthesised sound · no external assets', VIEW.width / 2, 664, 9, 'rgba(168,154,125,0.65)', 'center');
}

export function drawWin(ctx, world) {
  overlay(ctx, 0.74);
  const sunrise = ctx.createLinearGradient(0, 120, 0, VIEW.height);
  sunrise.addColorStop(0, 'rgba(255,190,110,0.16)');
  sunrise.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = sunrise;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  spacedText(ctx, 'DAWN OF DAY 6', VIEW.width / 2, 150, 10, PALETTE.gold, 46);
  spacedText(ctx, 'YOU SURVIVED', VIEW.width / 2, 222, 16, PALETTE.text, 66);
  decorativeRule(ctx, 270, 560);
  label(ctx, 'The lamp is still burning. The sea is quiet. The things in the dark have gone back to it.', VIEW.width / 2, 304, 13, PALETTE.textDim, 'center');
  panel(ctx, VIEW.width / 2 - 300, 330, 600, 190, 0.86);
  label(ctx, 'FINAL SCORE', VIEW.width / 2, 358, 11, PALETTE.textDim, 'center');
  label(ctx, String(world.score), VIEW.width / 2, 398, 44, PALETTE.gold, 'center', PALETTE.serif);
  const stats = [
    ['NIGHTS SURVIVED', `${world.nightsSurvived} / ${NIGHT_VICTORIES}`],
    ['CREATURES REPELLED', String(world.repelled)],
    ['GATHERED', String(world.gathered)],
    ['CRAFTED', String(world.crafted)],
  ];
  let x = VIEW.width / 2 - 240;
  for (let i = 0; i < stats.length; i += 1) {
    label(ctx, stats[i][0], x + 60, 446, 8, PALETTE.textDim, 'center');
    label(ctx, stats[i][1], x + 60, 468, 16, PALETTE.text, 'center', PALETTE.serif);
    x += 160;
  }
  label(ctx, `BEST SCORE  ${world.best}`, VIEW.width / 2, 496, 10, PALETTE.textDim, 'center');
  const pulse = 0.88 + Math.sin(world.time.elapsed * 2.2) * 0.12;
  ctx.save();
  ctx.globalAlpha = pulse;
  panel(ctx, VIEW.width / 2 - 190, 550, 380, 42, 0.9);
  ctx.shadowColor = 'rgba(255, 210, 130, 0.5)';
  ctx.shadowBlur = 12;
  label(ctx, 'PRESS R TO KEEP THE LIGHT AGAIN', VIEW.width / 2, 571, 13, '#fff2cc', 'center');
  ctx.restore();
}

export function drawLose(ctx, world) {
  overlay(ctx, 0.8);
  const cold = ctx.createRadialGradient(VIEW.width / 2, 260, 40, VIEW.width / 2, 260, 560);
  cold.addColorStop(0, 'rgba(70,20,30,0.22)');
  cold.addColorStop(1, 'rgba(70,20,30,0)');
  ctx.fillStyle = cold;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  spacedText(ctx, 'THE LIGHT WENT OUT', VIEW.width / 2, 170, 8, '#e8a08a', 50);
  label(ctx, 'The dark closed over the island.', VIEW.width / 2, 238, 14, PALETTE.textDim, 'center');
  decorativeRule(ctx, 268, 460);
  label(ctx, `You kept the lamp through ${world.nightsSurvived} ${world.nightsSurvived === 1 ? 'night' : 'nights'}.`, VIEW.width / 2, 310, 15, PALETTE.text, 'center');
  panel(ctx, VIEW.width / 2 - 250, 340, 500, 150, 0.86);
  label(ctx, 'SCORE', VIEW.width / 2, 366, 10, PALETTE.textDim, 'center');
  label(ctx, String(world.score), VIEW.width / 2, 404, 38, PALETTE.gold, 'center', PALETTE.serif);
  label(ctx, `BEST  ${world.best}`, VIEW.width / 2, 440, 11, PALETTE.textDim, 'center');
  label(ctx, `${world.repelled} creatures repelled · ${world.gathered} things gathered`, VIEW.width / 2, 464, 10, PALETTE.textDim, 'center');
  const pulse = 0.65 + Math.sin(world.time.elapsed * 2.2) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  label(ctx, 'PRESS R TO TRY THE NIGHT AGAIN', VIEW.width / 2, 556, 13, PALETTE.gold, 'center');
  ctx.restore();
}

export function drawPause(ctx, world) {
  overlay(ctx, 0.62);
  panel(ctx, VIEW.width / 2 - 260, 200, 520, 300, 0.92);
  spacedText(ctx, 'PAUSED', VIEW.width / 2, 248, 10, PALETTE.gold, 40);
  decorativeRule(ctx, 278, 320);
  const lines = [
    ['WASD', 'walk'],
    ['MOUSE', 'aim · click to gather or strike'],
    ['F', 'stoke lamp / campfire with wood'],
    ['E', 'eat berries or fish'],
    ['1-9', 'select craft · click a craft row to make it'],
    ['P / M / R', 'resume · mute · restart'],
  ];
  let y = 310;
  for (const [key, text] of lines) {
    label(ctx, key, VIEW.width / 2 - 210, y, 10, PALETTE.gold);
    label(ctx, text, VIEW.width / 2 - 140, y, 10, PALETTE.text);
    y += 26;
  }
  label(ctx, 'PRESS P TO RESUME', VIEW.width / 2, 470, 11, PALETTE.gold, 'center');
}

export function drawHud(ctx, world) {
  drawStats(ctx, world);
  drawCenter(ctx, world);
  drawLamp(ctx, world);
  drawCraftPanel(ctx, world);
  drawHotbar(ctx, world);
  drawToasts(ctx, world);
  drawEffects(ctx, world);
  drawControlHint(ctx, world);
  drawCursorHint(ctx, world);
}
