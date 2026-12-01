// render.js — the picture. Sea and surf, the mossy island and its crowded shore, the lighthouse and
// its sweeping beam, firelight, weather, every creature and the keeper, drawn as original vector art
// with Canvas 2D. Lighting is a dark wash with warm light added back on top, so the beam reads.

import {
  HORIZON_Y,
  ISLAND,
  LIGHTHOUSE,
  PALETTE,
  STATS,
  VIEW,
} from './config.js';
import {
  beamPower,
  coastPoint,
  coastWobble,
  darknessOf,
  dist,
  fireRadiusOf,
  isBeamOn,
  isNight,
  lerp,
  litFires,
  playerLightRadius,
} from './world.js';

const TAU = Math.PI * 2;

function coastPath(ctx, scale, steps = 132, dx = 0, dy = 0) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const angle = (i / steps) * TAU;
    const point = coastPoint(angle, scale);
    if (i === 0) ctx.moveTo(point.x + dx, point.y + dy);
    else ctx.lineTo(point.x + dx, point.y + dy);
  }
  ctx.closePath();
}

function sky(ctx, world) {
  const dark = darknessOf(world);
  const gradient = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 30);
  gradient.addColorStop(0, lerpColor('#2b4a6b', '#050a16', dark));
  gradient.addColorStop(0.7, lerpColor('#4a6f7a', '#0a1428', dark));
  gradient.addColorStop(1, lerpColor('#7a8f86', '#132238', dark * 0.9));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, HORIZON_Y + 30);

  if (dark > 0.25) {
    for (const star of world.sky.stars) {
      const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(world.time.elapsed * 1.7 + star.phase));
      ctx.globalAlpha = (dark - 0.2) * twinkle;
      ctx.fillStyle = '#dce9f5';
      ctx.fillRect(star.x, star.y, star.r, star.r);
    }
    ctx.globalAlpha = 1;
    const moonX = 1080;
    const moonY = 44;
    ctx.fillStyle = lerpColor('#f4e6c2', '#e8e2c8', dark);
    ctx.beginPath();
    ctx.arc(moonX, moonY, 18, 0, TAU);
    ctx.fill();
    ctx.fillStyle = lerpColor('#6f8b86', '#0b1730', dark);
    ctx.beginPath();
    ctx.arc(moonX + 8, moonY - 5, 15, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.08 * dark;
    ctx.fillStyle = PALETTE.moonlight;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 42, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = '#f3dca6';
    ctx.beginPath();
    ctx.arc(1080, 42, 17, 0, TAU);
    ctx.fill();
  }

  for (const cloud of world.sky.clouds) {
    ctx.save();
    ctx.globalAlpha = cloud.alpha * (0.5 + dark * 0.7);
    ctx.fillStyle = dark > 0.5 ? '#40526b' : '#e8e2d2';
    ctx.beginPath();
    ctx.ellipse(cloud.x, cloud.y, 58 * cloud.scale, 12 * cloud.scale, 0, 0, TAU);
    ctx.ellipse(cloud.x - 30 * cloud.scale, cloud.y + 4, 32 * cloud.scale, 9 * cloud.scale, 0, 0, TAU);
    ctx.ellipse(cloud.x + 36 * cloud.scale, cloud.y + 3, 36 * cloud.scale, 8 * cloud.scale, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  if (!isNight(world) && world.weather.rain < 0.5) {
    for (const gull of world.sky.gulls) {
      const flap = Math.sin(gull.phase) * 4;
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 236, 220, 0.75)';
      ctx.lineWidth = 1.6 * gull.scale;
      ctx.beginPath();
      ctx.moveTo(gull.x - 8 * gull.scale, gull.y + flap);
      ctx.quadraticCurveTo(gull.x - 3 * gull.scale, gull.y - 3 * gull.scale, gull.x, gull.y + 1);
      ctx.quadraticCurveTo(gull.x + 3 * gull.scale, gull.y - 3 * gull.scale, gull.x + 8 * gull.scale, gull.y + flap);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 255;
  const ag = (pa >> 8) & 255;
  const ab = pa & 255;
  const br = (pb >> 16) & 255;
  const bg = (pb >> 8) & 255;
  const bb = pb & 255;
  const r = Math.round(lerp(ar, br, t));
  const g = Math.round(lerp(ag, bg, t));
  const bl = Math.round(lerp(ab, bb, t));
  return `rgb(${r}, ${g}, ${bl})`;
}

function sea(ctx, world) {
  const dark = darknessOf(world);
  const gradient = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW.height);
  gradient.addColorStop(0, lerpColor('#1b4c5c', '#050e1c', dark));
  gradient.addColorStop(0.35, lerpColor('#16455a', '#071427', dark));
  gradient.addColorStop(1, lerpColor('#0c2a3d', '#030a16', dark));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, HORIZON_Y, VIEW.width, VIEW.height - HORIZON_Y);

  const shimmer = 0.16 + 0.2 * (1 - dark);
  for (const sparkle of world.seaSparkles) {
    const alpha = shimmer * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(sparkle.phase)));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#cfe8ea';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sparkle.x, sparkle.y);
    ctx.lineTo(sparkle.x + 8 * sparkle.scale, sparkle.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Long swells rolling in from the horizon.
  const time = world.time.elapsed;
  for (let row = 0; row < 9; row += 1) {
    const y = HORIZON_Y + 40 + row * 62;
    ctx.globalAlpha = 0.05 + 0.03 * (row / 9);
    ctx.strokeStyle = '#a9d3da';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -20; x < VIEW.width + 20; x += 28) {
      const wobble = Math.sin(x * 0.018 + time * 0.7 + row) * 3;
      if (x === -20) ctx.moveTo(x, y + wobble);
      else ctx.lineTo(x, y + wobble);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Surf: three foam rings that breathe against the coast.
  for (let ring = 0; ring < 3; ring += 1) {
    const scale = 1.03 + ring * 0.05 + Math.sin(time * 0.7 + ring * 1.9) * 0.012;
    ctx.save();
    coastPath(ctx, scale, 140);
    ctx.strokeStyle = `rgba(196, 228, 228, ${0.34 - ring * 0.09})`;
    ctx.lineWidth = 2.2 - ring * 0.5;
    ctx.setLineDash(ring === 0 ? [] : [12, 10]);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  coastPath(ctx, 1.0, 140);
  ctx.strokeStyle = 'rgba(216, 236, 226, 0.28)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();
}

function island(ctx, world) {
  const dark = darknessOf(world);
  ctx.save();
  ctx.translate(10, 18);
  coastPath(ctx, 1.01, 140);
  ctx.fillStyle = 'rgba(2, 8, 14, 0.4)';
  ctx.fill();
  ctx.restore();

  // Sand shelf, wet rim, moss heart.
  coastPath(ctx, 1.005, 140);
  ctx.fillStyle = lerpColor('#b8a37b', '#5c5a52', dark * 0.6);
  ctx.fill();
  coastPath(ctx, 0.975, 140);
  ctx.fillStyle = lerpColor('#a08a62', '#4d4c44', dark * 0.6);
  ctx.fill();
  coastPath(ctx, 0.95, 140);
  ctx.fillStyle = lerpColor('#7f8a55', '#3e4c3c', dark * 0.7);
  ctx.fill();
  coastPath(ctx, 0.9, 140);
  ctx.fillStyle = lerpColor('#5c7447', '#324233', dark * 0.7);
  ctx.fill();

  // Moss patches and bare earth give the island a lived-in texture.
  for (const patch of world.patches ?? []) {
    ctx.save();
    ctx.globalAlpha = patch.alpha;
    ctx.fillStyle = patch.color;
    ctx.beginPath();
    ctx.ellipse(patch.x, patch.y, patch.rx, patch.ry, patch.rot, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // The worn trail from the keeper's door to the hearth.
  ctx.save();
  ctx.strokeStyle = 'rgba(178, 157, 112, 0.26)';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(LIGHTHOUSE.x + 6, LIGHTHOUSE.y + 62);
  ctx.quadraticCurveTo(566, 396, 612, 452);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(205, 185, 140, 0.16)';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.restore();
}

function decor(ctx, world) {
  const time = world.time.elapsed;
  for (const item of world.decor) {
    const sway = Math.sin(time * 1.2 + item.phase) * 1.4;
    ctx.save();
    ctx.translate(item.x, item.y);
    const s = item.scale;
    if (item.kind === 'tuft') {
      ctx.strokeStyle = 'rgba(132, 162, 96, 0.85)';
      ctx.lineWidth = 1.4 * s;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 3 * s, 2);
        ctx.quadraticCurveTo(i * 4 * s + sway, -5 * s, i * 6 * s + sway, -11 * s);
        ctx.stroke();
      }
    } else if (item.kind === 'flower') {
      ctx.strokeStyle = 'rgba(110, 140, 85, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(sway, -4, sway, -8 * s);
      ctx.stroke();
      ctx.fillStyle = item.color;
      for (let i = 0; i < 4; i += 1) {
        const angle = (i / 4) * TAU;
        ctx.beginPath();
        ctx.arc(sway + Math.cos(angle) * 2.2 * s, -8 * s + Math.sin(angle) * 2.2 * s, 1.9 * s, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#e8cf82';
      ctx.beginPath();
      ctx.arc(sway, -8 * s, 1.2 * s, 0, TAU);
      ctx.fill();
    } else if (item.kind === 'shell') {
      ctx.strokeStyle = item.color ?? '#e6cdbb';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 3.4 * s, 0.3, Math.PI * 1.6);
      ctx.arc(0, 0, 1.8 * s, 1.6, Math.PI * 2.5);
      ctx.stroke();
    } else if (item.kind === 'driftwood') {
      ctx.strokeStyle = 'rgba(120, 98, 70, 0.9)';
      ctx.lineWidth = 2.4 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9 * s, 2);
      ctx.quadraticCurveTo(0, -4 * s, 11 * s, -1 * s);
      ctx.moveTo(-1, -2);
      ctx.lineTo(4, -8 * s);
      ctx.stroke();
    } else if (item.kind === 'pebble') {
      ctx.fillStyle = 'rgba(130, 138, 142, 0.8)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.6 * s, 2.4 * s, item.rot, 0, TAU);
      ctx.fill();
    } else if (item.kind === 'mushroom') {
      ctx.fillStyle = '#d8cbb0';
      ctx.fillRect(-1, -4 * s, 2, 5);
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.ellipse(0, -5 * s, 4 * s, 2.6 * s, 0, Math.PI, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function tree(ctx, node, time) {
  const scale = node.scale;
  const sway = Math.sin(time * 0.9 + node.sway) * 2.2;
  ctx.save();
  ctx.translate(node.x + (node.shake > 0 ? Math.sin(time * 40) * node.shake * 2 : 0), node.y);
  ctx.fillStyle = 'rgba(4, 10, 12, 0.3)';
  ctx.beginPath();
  ctx.ellipse(6, 8, 22 * scale, 8 * scale, 0, 0, TAU);
  ctx.fill();
  if (node.charges <= 0) {
    ctx.fillStyle = '#5c452c';
    ctx.fillRect(-4 * scale, -8 * scale, 8 * scale, 10 * scale);
    ctx.fillStyle = '#7a5c3a';
    ctx.beginPath();
    ctx.ellipse(0, -8 * scale, 5 * scale, 2 * scale, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#543d27';
  ctx.fillRect(-3.5 * scale, -16 * scale, 7 * scale, 22 * scale);
  ctx.strokeStyle = 'rgba(120, 92, 58, 0.7)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-3 * scale + i * 2 * scale, -6 * scale);
    ctx.lineTo(-3 * scale + i * 2 * scale, -14 * scale);
    ctx.stroke();
  }
  const layers = [
    { y: -18, rx: 25, ry: 13, color: '#2f4a30' },
    { y: -30, rx: 20, ry: 11, color: '#3c5a38' },
    { y: -41, rx: 14, ry: 9, color: '#4b6b40' },
  ];
  for (let i = 0; i < layers.length; i += 1) {
    const layer = layers[i];
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(sway * (i + 1) * 0.5, layer.y * scale - layer.ry * scale);
    ctx.quadraticCurveTo((layer.rx + 2) * scale, (layer.y - 2) * scale, layer.rx * scale, (layer.y + layer.ry * 0.5) * scale);
    ctx.quadraticCurveTo(0, (layer.y + layer.ry + 3) * scale, -layer.rx * scale, (layer.y + layer.ry * 0.5) * scale);
    ctx.quadraticCurveTo(-(layer.rx + 2) * scale, (layer.y - 2) * scale, sway * (i + 1) * 0.5, layer.y * scale - layer.ry * scale);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(150, 180, 118, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-6 * scale + sway, -40 * scale, 7 * scale, 4 * scale, -0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function rock(ctx, node) {
  const scale = node.scale;
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.fillStyle = 'rgba(4, 10, 12, 0.28)';
  ctx.beginPath();
  ctx.ellipse(4, 5, 16 * scale, 6 * scale, 0, 0, TAU);
  ctx.fill();
  if (node.charges <= 0) {
    ctx.fillStyle = '#6e7882';
    ctx.beginPath();
    ctx.ellipse(-4, 0, 6 * scale, 3 * scale, 0, 0, TAU);
    ctx.ellipse(5, 2, 3.5 * scale, 2 * scale, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#5b6570';
  ctx.beginPath();
  ctx.moveTo(-15 * scale, 2 * scale);
  ctx.lineTo(-10 * scale, -12 * scale);
  ctx.lineTo(2 * scale, -16 * scale);
  ctx.lineTo(14 * scale, -7 * scale);
  ctx.lineTo(12 * scale, 4 * scale);
  ctx.lineTo(-2 * scale, 7 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#79838e';
  ctx.beginPath();
  ctx.moveTo(-10 * scale, -11 * scale);
  ctx.lineTo(1 * scale, -15 * scale);
  ctx.lineTo(4 * scale, -5 * scale);
  ctx.lineTo(-7 * scale, -4 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 48, 56, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(4 * scale, -5 * scale);
  ctx.lineTo(9 * scale, 1 * scale);
  ctx.stroke();
  ctx.fillStyle = 'rgba(120, 150, 100, 0.5)';
  ctx.beginPath();
  ctx.ellipse(-4 * scale, -8 * scale, 3 * scale, 1.8 * scale, 0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function bush(ctx, node, time) {
  const scale = node.scale;
  const sway = Math.sin(time * 1.1 + node.sway) * 1.5;
  ctx.save();
  ctx.translate(node.x + sway, node.y);
  ctx.fillStyle = 'rgba(4, 10, 12, 0.26)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 15 * scale, 5 * scale, 0, 0, TAU);
  ctx.fill();
  const alive = node.charges > 0;
  ctx.fillStyle = alive ? '#4f6b3f' : '#42503a';
  ctx.beginPath();
  ctx.ellipse(-6 * scale, -3 * scale, 9 * scale, 8 * scale, 0, 0, TAU);
  ctx.ellipse(5 * scale, -5 * scale, 10 * scale, 9 * scale, 0, 0, TAU);
  ctx.ellipse(0, -10 * scale, 8 * scale, 7 * scale, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(130, 160, 95, 0.4)';
  ctx.beginPath();
  ctx.ellipse(-4 * scale, -10 * scale, 5 * scale, 3 * scale, -0.4, 0, TAU);
  ctx.fill();
  if (alive) {
    const berries = node.berries ?? node.charges;
    for (let i = 0; i < Math.min(6, berries + 2); i += 1) {
      const angle = (i / 6) * TAU + 0.4;
      const bx = Math.cos(angle) * 8 * scale;
      const by = -6 * scale + Math.sin(angle) * 5 * scale;
      ctx.fillStyle = i % 2 ? '#b8434f' : '#d05a63';
      ctx.beginPath();
      ctx.arc(bx, by, 1.9 * scale, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 220, 200, 0.5)';
      ctx.beginPath();
      ctx.arc(bx - 0.6, by - 0.6, 0.6 * scale, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function reeds(ctx, node, time) {
  const scale = node.scale;
  const sway = Math.sin(time * 1.6 + node.sway) * 3;
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.strokeStyle = node.charges > 0 ? 'rgba(150, 168, 104, 0.9)' : 'rgba(110, 115, 80, 0.7)';
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i += 1) {
    const height = (14 + Math.abs(i) * 3) * scale;
    ctx.beginPath();
    ctx.moveTo(i * 3 * scale, 2);
    ctx.quadraticCurveTo(i * 4 * scale + sway, -height * 0.5, i * 5 * scale + sway, -height);
    ctx.stroke();
    if (node.charges > 0 && Math.abs(i) < 2) {
      ctx.fillStyle = '#a88f5c';
      ctx.beginPath();
      ctx.ellipse(i * 5 * scale + sway, -height - 2, 1.5, 4 * scale, 0.2, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function nodes(ctx, world) {
  const time = world.time.elapsed;
  const order = { rock: 0, reeds: 1, bush: 2, tree: 3 };
  const sorted = [...world.nodes].sort((a, b) => (a.y + order[a.kind] * 4) - (b.y + order[b.kind] * 4));
  for (const node of sorted) {
    if (node.kind === 'tree') tree(ctx, node, time);
    else if (node.kind === 'rock') rock(ctx, node);
    else if (node.kind === 'bush') bush(ctx, node, time);
    else reeds(ctx, node, time);
  }
}

function palisade(ctx, wall) {
  ctx.save();
  ctx.translate(wall.x, wall.y);
  ctx.rotate(wall.angle);
  ctx.fillStyle = 'rgba(4, 10, 12, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 30, 5, 0, 0, TAU);
  ctx.fill();
  for (let i = -2; i <= 2; i += 1) {
    const x = i * 10;
    ctx.fillStyle = i % 2 === 0 ? '#8a6440' : '#77563a';
    ctx.beginPath();
    ctx.moveTo(x - 4, 6);
    ctx.lineTo(x - 4, -14);
    ctx.lineTo(x, -21);
    ctx.lineTo(x + 4, -14);
    ctx.lineTo(x + 4, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(210, 170, 120, 0.3)';
    ctx.fillRect(x - 3, -13, 1.4, 16);
  }
  ctx.strokeStyle = '#5c4128';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-26, -5);
  ctx.lineTo(26, -5);
  ctx.stroke();
  ctx.restore();
}

function campfire(ctx, fire, time) {
  const radius = fire.hearth ? 19 : 17;
  ctx.save();
  ctx.translate(fire.x, fire.y);
  ctx.fillStyle = 'rgba(4, 10, 12, 0.3)';
  ctx.beginPath();
  ctx.ellipse(2, 5, radius + 8, 7, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * TAU;
    ctx.fillStyle = i % 2 ? '#7d8489' : '#626a72';
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.66 + 2, 5, 3.4, angle, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#5c4128';
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, 3);
  ctx.lineTo(10, -3);
  ctx.moveTo(-9, -4);
  ctx.lineTo(11, 4);
  ctx.stroke();
  if (fire.lit && fire.fuel > 0) {
    const flicker = 1 + Math.sin(time * 9 + fire.phase) * 0.16;
    const height = (fire.hearth ? 30 : 26) * flicker;
    ctx.fillStyle = 'rgba(255, 122, 45, 0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -height);
    ctx.quadraticCurveTo(13, -height * 0.35, 6, 2);
    ctx.quadraticCurveTo(0, 8, -6, 2);
    ctx.quadraticCurveTo(-13, -height * 0.35, 0, -height);
    ctx.fill();
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.moveTo(0, -height * 0.72);
    ctx.quadraticCurveTo(8, -height * 0.2, 4, 2);
    ctx.quadraticCurveTo(0, 5, -4, 2);
    ctx.quadraticCurveTo(-8, -height * 0.2, 0, -height * 0.72);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireHot;
    ctx.beginPath();
    ctx.ellipse(Math.sin(time * 7 + fire.phase) * 2, -4, 4, 7, 0, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = '#3b3a38';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 4, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 120, 120, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(0, -12, 5, -2);
    ctx.stroke();
  }
  ctx.restore();
}

function torch(ctx, torchObject, time) {
  ctx.save();
  ctx.translate(torchObject.x, torchObject.y);
  ctx.strokeStyle = '#7a5838';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(0, -14);
  ctx.stroke();
  const flicker = Math.sin(time * 11 + torchObject.x) * 2;
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(0, -24 - flicker);
  ctx.quadraticCurveTo(7, -16, 3, -12);
  ctx.quadraticCurveTo(0, -9, -3, -12);
  ctx.quadraticCurveTo(-7, -16, 0, -24 - flicker);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireHot;
  ctx.beginPath();
  ctx.ellipse(0, -15, 2, 4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function lighthouse(ctx, world) {
  const x = LIGHTHOUSE.x;
  const baseY = LIGHTHOUSE.y + 42;
  const topY = LIGHTHOUSE.y - 16;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 12, 0.33)';
  ctx.beginPath();
  ctx.ellipse(x + 8, baseY + 12, 54, 15, 0, 0, TAU);
  ctx.fill();

  // Stone base.
  ctx.fillStyle = '#6d747a';
  ctx.beginPath();
  ctx.moveTo(x - 42, baseY + 12);
  ctx.lineTo(x - 34, baseY - 18);
  ctx.lineTo(x + 34, baseY - 18);
  ctx.lineTo(x + 42, baseY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#848b90';
  ctx.beginPath();
  ctx.moveTo(x - 31, baseY - 18);
  ctx.lineTo(x - 27, baseY - 30);
  ctx.lineTo(x + 27, baseY - 30);
  ctx.lineTo(x + 31, baseY - 18);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = 'rgba(50, 58, 64, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 38 + i * 2, baseY - 6 + i * 8);
    ctx.lineTo(x + 38 - i * 2, baseY - 6 + i * 8);
    ctx.stroke();
  }

  // Tower: cream stone with two amber bands.
  const towerTop = topY + 24;
  const towerBottom = baseY - 26;
  const halfBottom = 25;
  const halfTop = 16;
  ctx.beginPath();
  ctx.moveTo(x - halfBottom, towerBottom);
  ctx.lineTo(x - halfTop, towerTop);
  ctx.lineTo(x + halfTop, towerTop);
  ctx.lineTo(x + halfBottom, towerBottom);
  ctx.closePath();
  const towerGradient = ctx.createLinearGradient(x - halfBottom, 0, x + halfBottom, 0);
  towerGradient.addColorStop(0, '#b7ad97');
  towerGradient.addColorStop(0.45, '#e3d8bd');
  towerGradient.addColorStop(1, '#a79d88');
  ctx.fillStyle = towerGradient;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - halfBottom, towerBottom);
  ctx.lineTo(x - halfTop, towerTop);
  ctx.lineTo(x + halfTop, towerTop);
  ctx.lineTo(x + halfBottom, towerBottom);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(193, 122, 71, 0.9)';
  ctx.fillRect(x - 30, towerTop + 20, 60, 10);
  ctx.fillRect(x - 30, towerTop + 52, 60, 12);
  ctx.fillStyle = 'rgba(90, 80, 66, 0.35)';
  ctx.fillRect(x - 6, towerTop, 12, towerBottom - towerTop);
  ctx.restore();
  ctx.strokeStyle = 'rgba(70, 62, 52, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - halfBottom, towerBottom);
  ctx.lineTo(x - halfTop, towerTop);
  ctx.moveTo(x + halfBottom, towerBottom);
  ctx.lineTo(x + halfTop, towerTop);
  ctx.stroke();

  // Door and windows.
  ctx.fillStyle = '#3f3326';
  ctx.beginPath();
  ctx.moveTo(x - 7, towerBottom);
  ctx.lineTo(x - 7, towerBottom - 18);
  ctx.quadraticCurveTo(x, towerBottom - 26, x + 7, towerBottom - 18);
  ctx.lineTo(x + 7, towerBottom);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 190, 90, 0.75)';
  for (const wy of [towerTop + 14, towerTop + 40, towerTop + 66]) {
    ctx.fillRect(x - 4, wy, 8, 9);
  }
  ctx.fillStyle = 'rgba(30, 26, 20, 0.35)';
  ctx.fillRect(x - 4, towerTop + 41, 8, 1.4);

  // Gallery deck and railing.
  ctx.fillStyle = '#4c4a44';
  ctx.fillRect(x - 26, topY + 18, 52, 7);
  ctx.strokeStyle = '#3b3934';
  ctx.lineWidth = 1.4;
  for (let i = -24; i <= 24; i += 6) {
    ctx.beginPath();
    ctx.moveTo(x + i, topY + 18);
    ctx.lineTo(x + i, topY + 10);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x - 25, topY + 10);
  ctx.lineTo(x + 25, topY + 10);
  ctx.stroke();

  // Lantern room: glass panes with the lamp inside.
  const lampY = topY + 2;
  ctx.fillStyle = 'rgba(255, 225, 150, 0.22)';
  ctx.beginPath();
  ctx.moveTo(x - 16, topY + 18);
  ctx.lineTo(x - 12, lampY - 14);
  ctx.lineTo(x + 12, lampY - 14);
  ctx.lineTo(x + 16, topY + 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a4740';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 16, topY + 18);
  ctx.lineTo(x - 12, lampY - 14);
  ctx.lineTo(x + 12, lampY - 14);
  ctx.lineTo(x + 16, topY + 18);
  ctx.stroke();
  for (const pane of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.moveTo(x + pane, topY + 16);
    ctx.lineTo(x + pane * 0.8, lampY - 13);
    ctx.stroke();
  }
  const lampGlow = isBeamOn(world) ? 0.9 : 0.3;
  ctx.fillStyle = `rgba(255, 232, 164, ${lampGlow})`;
  ctx.beginPath();
  ctx.arc(x, lampY - 1, 5.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 248, 214, 0.55)';
  ctx.beginPath();
  ctx.arc(x, lampY - 1, 9, 0, TAU);
  ctx.fill();

  // Cap.
  ctx.fillStyle = '#3d4348';
  ctx.beginPath();
  ctx.moveTo(x - 22, lampY - 14);
  ctx.lineTo(x, lampY - 32);
  ctx.lineTo(x + 22, lampY - 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#596066';
  ctx.beginPath();
  ctx.arc(x, lampY - 32, 3.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#6d747a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, lampY - 34);
  ctx.lineTo(x, lampY - 46);
  ctx.stroke();
  ctx.restore();
}

function bat(ctx, creature, time) {
  const s = creature.scale;
  const flap = Math.sin(creature.wingPhase) * 0.55;
  ctx.save();
  ctx.translate(creature.x, creature.y + Math.sin(creature.bobPhase) * 3);
  ctx.fillStyle = 'rgba(4, 8, 16, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 16 * s, 13 * s, 4 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = creature.variant === 'great' ? '#6b3fa0' : '#8a5cc4';
  ctx.beginPath();
  ctx.moveTo(-3 * s, -4 * s);
  ctx.quadraticCurveTo(-20 * s, -12 * s - flap * 14, -26 * s, 2 * s);
  ctx.quadraticCurveTo(-16 * s, 0, -9 * s, 6 * s);
  ctx.quadraticCurveTo(-5 * s, 1 * s, 0, 5 * s);
  ctx.quadraticCurveTo(5 * s, 1 * s, 9 * s, 6 * s);
  ctx.quadraticCurveTo(16 * s, 0, 26 * s, 2 * s);
  ctx.quadraticCurveTo(20 * s, -12 * s - flap * 14, 3 * s, -4 * s);
  ctx.fill();
  ctx.fillStyle = '#5c3a8a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8 * s, 10 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#a97ee0';
  ctx.beginPath();
  ctx.arc(-3 * s, -2 * s, 2.8 * s, 0, TAU);
  ctx.arc(3 * s, -2 * s, 2.8 * s, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff8fd0';
  ctx.beginPath();
  ctx.arc(-3 * s, -2 * s, 1.3 * s, 0, TAU);
  ctx.arc(3 * s, -2 * s, 1.3 * s, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f2e3ff';
  ctx.beginPath();
  ctx.moveTo(-2 * s, 5 * s);
  ctx.lineTo(-1 * s, 9 * s);
  ctx.lineTo(0, 5 * s);
  ctx.moveTo(2 * s, 5 * s);
  ctx.lineTo(1 * s, 9 * s);
  ctx.lineTo(0, 5 * s);
  ctx.fill();
  ctx.fillStyle = '#6b3fa0';
  ctx.beginPath();
  ctx.moveTo(-6 * s, -8 * s);
  ctx.lineTo(-2 * s, -16 * s);
  ctx.lineTo(0, -7 * s);
  ctx.moveTo(6 * s, -8 * s);
  ctx.lineTo(2 * s, -16 * s);
  ctx.lineTo(0, -7 * s);
  ctx.fill();
  ctx.restore();
}

function wolf(ctx, creature) {
  const s = creature.scale;
  const step = Math.sin(creature.bobPhase * 2) * 4;
  ctx.save();
  ctx.translate(creature.x, creature.y);
  ctx.fillStyle = 'rgba(4, 8, 16, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 17 * s, 24 * s, 6 * s, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#1a1c24';
  ctx.lineWidth = 4 * s;
  ctx.lineCap = 'round';
  for (const [lx, ly, phase] of [[-12, 12, 0], [-6, 14, 1], [7, 14, -1], [14, 12, 0]]) {
    ctx.beginPath();
    ctx.moveTo(lx * s, 6 * s);
    ctx.lineTo((lx + phase * 3) * s, ly * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#22242e';
  ctx.beginPath();
  ctx.ellipse(0, 2 * s, 20 * s, 10 * s, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12 * s, -2 * s);
  ctx.quadraticCurveTo(20 * s, -12 * s, 23 * s, -10 * s);
  ctx.quadraticCurveTo(24 * s, -2 * s, 18 * s, 4 * s);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10 * s, -9 * s);
  ctx.lineTo(11 * s, -20 * s);
  ctx.lineTo(16 * s, -12 * s);
  ctx.lineTo(19 * s, -19 * s);
  ctx.lineTo(22 * s, -8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#22242e';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(-18 * s, 0);
  ctx.quadraticCurveTo(-30 * s, -8 * s, -27 * s, -15 * s);
  ctx.stroke();
  ctx.fillStyle = '#30323e';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 9 * s, -8 * s);
    ctx.lineTo(i * 9 * s + 3 * s, -15 * s);
    ctx.lineTo(i * 9 * s + 6 * s, -6 * s);
    ctx.fill();
  }
  const glow = 0.6 + 0.4 * Math.sin(creature.bobPhase * 1.5);
  ctx.fillStyle = `rgba(255, 70, 70, ${glow})`;
  ctx.beginPath();
  ctx.arc(16 * s, -8 * s, 2.1 * s, 0, TAU);
  ctx.arc(21 * s, -7 * s, 1.8 * s, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8e0d0';
  ctx.beginPath();
  ctx.moveTo(20 * s, -2 * s);
  ctx.lineTo(23 * s, 0);
  ctx.lineTo(20 * s, 1 * s);
  ctx.fill();
  ctx.restore();
}

function wisp(ctx, creature, time) {
  const s = creature.scale;
  const bob = Math.sin(creature.bobPhase * 0.8) * 4;
  ctx.save();
  ctx.translate(creature.x, creature.y + bob);
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(4, 8, 16, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 20 * s, 12 * s, 4 * s, 0, 0, TAU);
  ctx.fill();
  const tail = Math.sin(time * 1.6 + creature.wander) * 4;
  ctx.fillStyle = 'rgba(121, 199, 232, 0.26)';
  ctx.beginPath();
  ctx.moveTo(-9 * s, -2 * s);
  ctx.quadraticCurveTo(-14 * s - tail, 12 * s, -5 * s, 20 * s);
  ctx.quadraticCurveTo(0, 12 * s, 5 * s, 20 * s);
  ctx.quadraticCurveTo(14 * s + tail, 12 * s, 9 * s, -2 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(163, 224, 245, 0.7)';
  ctx.beginPath();
  ctx.ellipse(0, -2 * s, 11 * s, 13 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(220, 248, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(0, -2 * s, 6 * s, 8 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(30, 80, 100, 0.8)';
  ctx.beginPath();
  ctx.ellipse(-3.6 * s, -5 * s, 1.2 * s, 2 * s, 0, 0, TAU);
  ctx.ellipse(3.6 * s, -5 * s, 1.2 * s, 2 * s, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 80, 100, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 2.4 * s, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.fillStyle = 'rgba(180, 236, 255, 0.35)';
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * TAU + time * 0.8;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 15 * s, Math.sin(angle) * 11 * s, 1.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function creatureHealthBar(ctx, creature) {
  if (creature.showBar <= 0) return;
  const width = 30 * creature.scale;
  const x = creature.x - width / 2;
  const y = creature.y - 34 * creature.scale;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 14, 0.8)';
  ctx.fillRect(x - 1, y - 1, width + 2, 5);
  ctx.fillStyle = creature.family === 'wisp' ? '#79c7e8' : creature.family === 'bat' ? '#a97ee0' : '#c4574f';
  ctx.fillRect(x, y, width * Math.max(0, creature.hp / creature.maxHp), 3);
  ctx.restore();
}

function creature(ctx, creatureObject, time) {
  if (creatureObject.family === 'bat') bat(ctx, creatureObject, time);
  else if (creatureObject.family === 'wolf') wolf(ctx, creatureObject);
  else wisp(ctx, creatureObject, time);
  if (creatureObject.hurt > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = creatureObject.hurt * 1.8;
    ctx.fillStyle = '#ffc9b0';
    ctx.beginPath();
    ctx.ellipse(creatureObject.x, creatureObject.y - 4, creatureObject.radius + 6, creatureObject.radius + 8, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  creatureHealthBar(ctx, creatureObject);
}

function keeper(ctx, world) {
  const player = world.player;
  const s = 1;
  const walk = player.moving ? Math.sin(player.step) : 0;
  const facing = player.facing;
  const aim = Math.abs(Math.cos(facing)) > 0.2 ? Math.sign(Math.cos(facing)) : 1;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = 'rgba(4, 8, 12, 0.34)';
  ctx.beginPath();
  ctx.ellipse(2, 16, 16, 5, 0, 0, TAU);
  ctx.fill();

  // Legs and boots.
  ctx.strokeStyle = '#2b2c30';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.lineTo(-5 + walk * 4, 15);
  ctx.moveTo(4, 6);
  ctx.lineTo(5 - walk * 4, 15);
  ctx.stroke();
  ctx.fillStyle = '#1e1f22';
  ctx.beginPath();
  ctx.ellipse(-5 + walk * 4, 16, 4, 2.4, 0, 0, TAU);
  ctx.ellipse(5 - walk * 4, 16, 4, 2.4, 0, 0, TAU);
  ctx.fill();

  // Long keeper's coat.
  ctx.fillStyle = '#2f4a48';
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.quadraticCurveTo(-13, 5, -8, 8);
  ctx.lineTo(8, 8);
  ctx.quadraticCurveTo(13, 5, 10, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d5c56';
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.quadraticCurveTo(-4, -8, 0, -8);
  ctx.quadraticCurveTo(4, -8, 10, -14);
  ctx.lineTo(10, -8);
  ctx.quadraticCurveTo(0, -2, -10, -8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 202, 120, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(0, 7);
  ctx.stroke();

  // Amber scarf.
  ctx.fillStyle = '#c98a3e';
  ctx.beginPath();
  ctx.ellipse(0, -15, 8, 3.4, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(5, -14);
  ctx.quadraticCurveTo(11, -8, 8, -2);
  ctx.lineTo(5, -3);
  ctx.quadraticCurveTo(7, -9, 3, -13);
  ctx.fill();

  // Head and keeper's hat.
  ctx.fillStyle = '#e2c6a4';
  ctx.beginPath();
  ctx.arc(0, -21, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(60, 40, 30, 0.6)';
  ctx.beginPath();
  ctx.arc(aim * 2, -21, 5.4, 0.2, Math.PI - 0.2);
  ctx.fill();
  ctx.fillStyle = '#2f3b38';
  ctx.beginPath();
  ctx.ellipse(0, -27, 13, 3.6, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -31, 7, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c98a3e';
  ctx.fillRect(-7, -31, 14, 1.8);

  // Lantern hand light.
  if (world.tools.lantern) {
    ctx.fillStyle = 'rgba(255, 205, 110, 0.9)';
    ctx.beginPath();
    ctx.arc(-13, -4, 3.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#5a6470';
    ctx.lineWidth = 1;
    ctx.strokeRect(-16, -8, 6, 8);
  }

  // Spear, thrusting on a swing.
  if (world.tools.spear) {
    const swing = player.swing > 0 ? Math.sin((1 - player.swing / STATS.attackCooldown) * Math.PI) : 0;
    const angle = facing - 0.35 + swing * 0.7;
    ctx.save();
    ctx.translate(aim * 6, -4);
    ctx.rotate(angle);
    ctx.strokeStyle = '#a57c4d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();
    ctx.fillStyle = '#c8cdd4';
    ctx.beginPath();
    ctx.moveTo(33, -3.6);
    ctx.lineTo(46, 0);
    ctx.lineTo(33, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a5838';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(28, -2.5);
    ctx.lineTo(31, 2.5);
    ctx.stroke();
    ctx.restore();
  } else if (player.action === 'gather' || player.gather > 0) {
    ctx.strokeStyle = '#a57c4d';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(aim * 6, -4);
    ctx.lineTo(aim * 22, -13);
    ctx.stroke();
  }

  // Fishing line to the bobber.
  if (world.fishing) {
    ctx.strokeStyle = 'rgba(220, 235, 240, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(aim * 8, -10);
    ctx.quadraticCurveTo((player.x + world.fishing.x) / 2, Math.min(player.y, world.fishing.y) - 40, world.fishing.x, world.fishing.y);
    ctx.stroke();
  }
  if (player.hurt > 0) {
    ctx.globalAlpha = player.hurt * 1.4;
    ctx.fillStyle = 'rgba(230, 80, 80, 0.6)';
    ctx.beginPath();
    ctx.arc(0, -12, 18, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function fishingBobber(ctx, world) {
  if (!world.fishing) return;
  const bob = Math.sin(world.time.elapsed * 8) * 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(200, 235, 245, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(world.fishing.x, world.fishing.y + 2, 12 + Math.sin(world.time.elapsed * 3) * 3, 4, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath();
  ctx.arc(world.fishing.x, world.fishing.y + bob, 3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c4574f';
  ctx.beginPath();
  ctx.arc(world.fishing.x, world.fishing.y + bob - 1, 1.5, Math.PI, TAU);
  ctx.fill();
  ctx.restore();
}

function particles(ctx, world) {
  for (const particle of world.particles) {
    const alpha = Math.max(0, Math.min(1, particle.life / (particle.max || 1)));
    ctx.save();
    ctx.globalAlpha = alpha;
    if (particle.kind === 'poof') {
      ctx.strokeStyle = particle.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * (2.2 - alpha), 0, TAU);
      ctx.stroke();
    } else if (particle.kind === 'ember') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
      ctx.fill();
    } else if (particle.kind === 'splash') {
      ctx.strokeStyle = particle.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(particle.x, particle.y);
      ctx.lineTo(particle.x + particle.vx * 0.02, particle.y + particle.vy * 0.02);
      ctx.stroke();
    } else {
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function lightPass(ctx, world) {
  const dark = darknessOf(world);
  if (dark <= 0.02) return;
  ctx.save();
  ctx.fillStyle = `rgba(4, 8, 22, ${dark * 0.72})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.globalCompositeOperation = 'lighter';
  if (isBeamOn(world)) {
    const power = beamPower(world) * (0.7 + 0.3 * dark);
    const originX = LIGHTHOUSE.beamX;
    const originY = LIGHTHOUSE.beamY;
    ctx.save();
    ctx.translate(originX, originY);
    ctx.rotate(world.beam.angle);
    const reach = STATS.beamRadius;
    const core = ctx.createRadialGradient(0, 0, 10, 0, 0, reach);
    core.addColorStop(0, `rgba(255, 238, 190, ${0.5 * power})`);
    core.addColorStop(0.25, `rgba(255, 220, 150, ${0.19 * power})`);
    core.addColorStop(0.7, `rgba(255, 205, 120, ${0.07 * power})`);
    core.addColorStop(1, 'rgba(255, 200, 120, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, reach, -STATS.beamHalfAngle, STATS.beamHalfAngle);
    ctx.closePath();
    ctx.fill();
    const halo = ctx.createRadialGradient(0, 0, 5, 0, 0, reach * 0.9);
    halo.addColorStop(0, `rgba(255, 230, 170, ${0.16 * power})`);
    halo.addColorStop(1, 'rgba(255, 220, 150, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, reach * 0.9, -STATS.beamHalfAngle * 2.1, STATS.beamHalfAngle * 2.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const lamp = ctx.createRadialGradient(originX, originY, 0, originX, originY, 90);
    lamp.addColorStop(0, `rgba(255, 240, 190, ${0.5 * power})`);
    lamp.addColorStop(1, 'rgba(255, 220, 150, 0)');
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(originX, originY, 90, 0, TAU);
    ctx.fill();
  }

  for (const fire of litFires(world)) {
    if (fire.fuel <= 0) continue;
    const radius = fireRadiusOf(world, fire) * 1.25;
    const flicker = 0.9 + Math.sin(world.time.elapsed * 8 + fire.phase) * 0.06;
    const glow = ctx.createRadialGradient(fire.x, fire.y, 4, fire.x, fire.y, radius * flicker);
    glow.addColorStop(0, 'rgba(255, 215, 140, 0.48)');
    glow.addColorStop(0.35, 'rgba(255, 170, 80, 0.2)');
    glow.addColorStop(0.75, 'rgba(255, 140, 60, 0.07)');
    glow.addColorStop(1, 'rgba(255, 130, 50, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(fire.x, fire.y, radius * flicker, 0, TAU);
    ctx.fill();
  }

  for (const torch of world.torches) {
    const glow = ctx.createRadialGradient(torch.x, torch.y, 2, torch.x, torch.y, STATS.torchRadius);
    glow.addColorStop(0, 'rgba(255, 200, 120, 0.34)');
    glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(torch.x, torch.y, STATS.torchRadius, 0, TAU);
    ctx.fill();
  }

  if (world.tools.lantern) {
    const player = world.player;
    const radius = playerLightRadius(world);
    const glow = ctx.createRadialGradient(player.x, player.y - 6, 2, player.x, player.y - 6, radius);
    glow.addColorStop(0, 'rgba(255, 220, 150, 0.36)');
    glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(player.x, player.y - 6, radius, 0, TAU);
    ctx.fill();
  }

  for (const firefly of world.fireflies) {
    if (dark < 0.4) break;
    const x = firefly.x + Math.cos(firefly.drift) * 14;
    const y = firefly.y + Math.sin(firefly.drift * 0.8) * 10;
    const alpha = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(firefly.drift * 2.4))) * dark;
    ctx.fillStyle = `rgba(220, 244, 150, ${alpha * 0.8})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function weather(ctx, world) {
  const { rain, fog } = world.weather;
  const time = world.time.elapsed;
  if (fog > 0.02) {
    ctx.save();
    for (const bank of world.fogBanks) {
      const x = bank.x + Math.sin(time * 0.2 + bank.phase) * 30;
      const gradient = ctx.createRadialGradient(x, bank.y, 10, x, bank.y, 170 * bank.scale);
      gradient.addColorStop(0, `rgba(170, 198, 210, ${fog * 0.13})`);
      gradient.addColorStop(1, 'rgba(170, 198, 210, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(x, bank.y, 200 * bank.scale, 70 * bank.scale, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  if (rain > 0.02) {
    ctx.save();
    ctx.strokeStyle = 'rgba(170, 210, 225, 0.6)';
    ctx.lineWidth = 1.1;
    for (const drop of world.raindrops) {
      ctx.globalAlpha = drop.alpha * rain;
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - drop.length * 0.2, drop.y + drop.length);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (world.weather.flash > 0) {
    ctx.save();
    ctx.globalAlpha = world.weather.flash * 0.32;
    ctx.fillStyle = '#dce8f5';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.restore();
  }
}

function vignette(ctx) {
  const gradient = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.32, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.86);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(0, 4, 10, 0.52)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function cursor(ctx, world) {
  if (!world.cursor || !world.playing) return;
  const { x, y } = world.cursor;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.28)';
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 235, 190, 0.8)';
  ctx.fillRect(x - 1, y - 1, 2, 2);
  ctx.restore();
}

export function renderWorld(ctx, world) {
  const time = world.time.elapsed;
  ctx.save();
  if (world.shake > 0.1) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  sky(ctx, world);
  sea(ctx, world);
  island(ctx, world);
  decor(ctx, world);
  nodes(ctx, world);
  for (const wall of world.palisades) palisade(ctx, wall);
  for (const fire of world.fires) campfire(ctx, fire, time);
  for (const torchObject of world.torches) torch(ctx, torchObject, time);
  lighthouse(ctx, world);
  fishingBobber(ctx, world);

  const entities = [];
  for (const creatureObject of world.creatures) entities.push({ y: creatureObject.y, draw: () => creature(ctx, creatureObject, time) });
  entities.push({ y: world.player.y, draw: () => keeper(ctx, world) });
  entities.sort((a, b) => a.y - b.y);
  for (const entity of entities) entity.draw();

  particles(ctx, world);
  lightPass(ctx, world);
  weather(ctx, world);
  vignette(ctx);
  cursor(ctx, world);
  ctx.restore();
}
