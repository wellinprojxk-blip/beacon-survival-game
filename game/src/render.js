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
  islandNorm,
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
    const t = world.time.elapsed;
    for (const star of world.sky.stars) {
      // Each star owns its own rhythm, so the sky shimmers instead of blinking in unison.
      const twinkle = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(t * (1.1 + star.r * 0.6) + star.phase), 2);
      const alpha = Math.min(1, (dark - 0.18) * 1.15) * twinkle;
      if (alpha <= 0.015) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = star.r > 1.35 ? '#f4f8ff' : '#dfeaf7';
      ctx.fillRect(star.x - star.r / 2, star.y - star.r / 2, star.r, star.r);
      if (star.r > 1.28) {
        // The brightest few get a four-point glint, so the top of the frame reads as a night sky.
        ctx.globalAlpha = alpha * 0.42;
        ctx.strokeStyle = '#cfe2f5';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(star.x - star.r * 3.4, star.y);
        ctx.lineTo(star.x + star.r * 3.4, star.y);
        ctx.moveTo(star.x, star.y - star.r * 3.2);
        ctx.lineTo(star.x, star.y + star.r * 3.2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // The moon belongs to the night. Painting it into a bright day sky left a pale disc hanging
    // over the island, so daylight now simply has no moon at all.
    if (!world.hideMoon && dark > 0.32) moon(ctx, dark);
  }

  for (const cloud of world.sky.clouds) cloudPuff(ctx, cloud, dark);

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

// A full moon sitting clear of the HUD panels, with a soft halo behind it. Drawn inside the canvas
// on purpose: the old crescent was clipped by the right edge and read as a smudge on the lamp panel.
const MOON = { x: 932, y: 50, r: 17 };

function moon(ctx, dark) {
  ctx.save();
  const halo = ctx.createRadialGradient(MOON.x, MOON.y, MOON.r * 0.6, MOON.x, MOON.y, MOON.r * 4.4);
  halo.addColorStop(0, `rgba(210, 228, 248, ${0.22 + dark * 0.16})`);
  halo.addColorStop(0.5, `rgba(190, 214, 240, ${0.07 + dark * 0.06})`);
  halo.addColorStop(1, 'rgba(180, 205, 235, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r * 4.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = lerpColor('#f6e9c6', '#eef0e2', dark);
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = dark > 0.5 ? '#b9c6be' : '#d8cbae';
  ctx.beginPath();
  ctx.arc(MOON.x - 4, MOON.y - 3, 4.2, 0, TAU);
  ctx.arc(MOON.x + 5, MOON.y + 4, 3.2, 0, TAU);
  ctx.arc(MOON.x + 1, MOON.y + 8, 2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Soft, wide sea clouds: overlapping radial puffs with a shaded belly, drifting with the clock. */
function cloudPuff(ctx, cloud, dark) {
  const light = dark > 0.5 ? '#4d6180' : '#f2ecdb';
  const shade = dark > 0.5 ? '#2f4059' : '#d7cfba';
  ctx.save();
  ctx.translate(cloud.x, cloud.y);
  ctx.scale(1, 0.36);
  ctx.globalAlpha = cloud.alpha * (0.65 + dark * 0.55);
  const gradient = ctx.createRadialGradient(-10, -6, 12, -10, -6, 82);
  gradient.addColorStop(0, light);
  gradient.addColorStop(0.6, light);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(-12, -4, 66, 34, 0, 0, TAU);
  ctx.ellipse(30, 4, 46, 26, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = cloud.alpha * (0.3 + dark * 0.3);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.ellipse(6, 16, 62, 16, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function sea(ctx, world) {
  const dark = darknessOf(world);
  const gradient = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW.height);
  gradient.addColorStop(0, lerpColor('#1b4c5c', '#050e1c', dark));
  gradient.addColorStop(0.35, lerpColor('#16455a', '#071427', dark));
  gradient.addColorStop(1, lerpColor('#0c2a3d', '#030a16', dark));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, HORIZON_Y, VIEW.width, VIEW.height - HORIZON_Y);

  const shimmer = 0.2 + 0.24 * (1 - dark);
  for (const sparkle of world.seaSparkles) {
    const wave = 0.5 + 0.5 * Math.sin(sparkle.phase);
    const alpha = shimmer * (0.3 + 0.7 * wave);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#cfe8ea';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sparkle.x, sparkle.y);
    ctx.lineTo(sparkle.x + 8 * sparkle.scale, sparkle.y);
    ctx.stroke();
    if (wave > 0.86 && sparkle.scale > 0.8) {
      // Every so often a wavelet catches the moon and throws a small cross of light.
      ctx.globalAlpha = alpha * 1.4;
      ctx.strokeStyle = '#eaf7fa';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(sparkle.x + 3, sparkle.y - 2.4);
      ctx.lineTo(sparkle.x + 3, sparkle.y + 2.4);
      ctx.stroke();
    }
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

  // Foam crests: short bright arcs that drift along the same coast, so the surf never looks frozen.
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 245, 240, 0.42)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i += 1) {
    const angle = (i / 26) * TAU + Math.sin(time * 0.3 + i) * 0.02;
    const norm = 1.01 + Math.sin(time * 0.9 + i * 1.7) * 0.012;
    const a = coastPoint(angle, norm);
    const b = coastPoint(angle + 0.026, norm + 0.004);
    ctx.globalAlpha = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.3 + i * 2.1));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2 + 3, (a.y + b.y) / 2 - 3, b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();

  seaProps(ctx, world);
  // No daytime moon road: the sun's own glints already carry the water, and a silver path under a
  // noon sky read as a false moon. At night the dark wash would swallow it anyway, so the light
  // pass redraws it additively.
}

/** A broken silver path under the moon: drawn before the island so the coast clips it. */
function moonMirror(ctx, world) {
  const time = world.time.elapsed;
  const dark = darknessOf(world);
  const strength = 0.3 + 0.1 * (1 - dark);
  ctx.save();
  // A road of broken silver dashes, scattered just enough that it reads as glitter on water.
  for (let i = 0; i < 90; i += 1) {
    const r1 = Math.abs(Math.sin(i * 7.913 + 2.4));
    const r2 = Math.abs(Math.sin(i * 3.331 + 9.1));
    const r3 = Math.abs(Math.sin(i * 11.77 + 4.2));
    const y = HORIZON_Y + 24 + r1 * (VIEW.height - HORIZON_Y - 60);
    const width = 5 + (y - HORIZON_Y) * 0.11 * (0.4 + r2);
    const x = MOON.x + (r2 * 2 - 1) * width * 1.5 + Math.sin(time * 0.8 + i * 1.3) * 3;
    const beat = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.6 + i * 0.9));
    ctx.globalAlpha = strength * beat * (0.4 + r3 * 0.6);
    ctx.fillStyle = i % 5 === 0 ? '#f6fcff' : '#dfeefc';
    ctx.fillRect(x - (4 + r3 * 12) / 2, y, 4 + r3 * 12, 1 + r2 * 1.4);
  }
  ctx.restore();
}

/** Rocks, buoys, a moored rowboat and the odd jumping fish, all animated from world.time. */
function seaProps(ctx, world) {
  const time = world.time.elapsed;
  const dark = darknessOf(world);

  // Sea ripples, not stones: three thin breathing rings of light on the water and a couple of
  // glints. Nothing is filled, so these can never read as floating grey ellipses again.
  for (const rock of world.seaRocks) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    const breathe = 0.5 + 0.5 * Math.sin(time * 1.05 + rock.phase);
    for (let ring = 0; ring < 3; ring += 1) {
      const spread = 1 + ring * 0.34 + breathe * 0.08;
      ctx.strokeStyle = `rgba(188, 226, 234, ${(0.2 - ring * 0.05) * (1 - dark * 0.55)})`;
      ctx.lineWidth = ring === 0 ? 1.5 : 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, rock.rx * spread, rock.ry * spread, rock.rot, 0, TAU);
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(230, 248, 250, ${(0.22 + 0.12 * breathe) * (1 - dark * 0.6)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(-1, -1, rock.rx * 0.5, rock.ry * 0.5, rock.rot - 0.12, Math.PI * 1.02, Math.PI * 1.75);
    ctx.stroke();
    ctx.fillStyle = `rgba(236, 252, 255, ${0.14 * (1 - dark * 0.5)})`;
    ctx.fillRect(-rock.rx * 0.3, -1, rock.rx * 0.6, 1);
    ctx.restore();
  }

  for (const buoy of world.buoys) {
    const bob = Math.sin(time * 1.4 + buoy.phase) * 3;
    ctx.save();
    ctx.translate(buoy.x, buoy.y + bob);
    ctx.strokeStyle = 'rgba(210, 232, 238, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 5, 12, 3.5, 0, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = buoy.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 7.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(240, 236, 220, 0.85)';
    ctx.fillRect(-6, -2.5, 12, 2.4);
    ctx.strokeStyle = '#3e444c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(0, -12);
    ctx.stroke();
    const blink = 0.5 + 0.5 * Math.sin(time * 2.6 + buoy.phase);
    ctx.globalAlpha = blink * (0.4 + 0.6 * dark);
    ctx.fillStyle = '#ffe6a3';
    ctx.beginPath();
    ctx.arc(0, -13, 1.7, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // A small rowboat at anchor, nudging against its line.
  const boat = world.boat;
  if (boat) {
    const bob = Math.sin(time * 1.1 + boat.phase) * 2.4;
    ctx.save();
    ctx.translate(boat.x, boat.y + bob);
    ctx.rotate(boat.angle + Math.sin(time * 0.9 + boat.phase) * 0.03);
    ctx.strokeStyle = 'rgba(214, 236, 242, 0.3)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 7, 30, 7, 0, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = lerpColor('#7a5838', '#40382c', dark * 0.7);
    ctx.beginPath();
    ctx.moveTo(-26, -7);
    ctx.quadraticCurveTo(-9, 7, 0, 7);
    ctx.quadraticCurveTo(9, 7, 26, -7);
    ctx.quadraticCurveTo(8, -2, 0, -2);
    ctx.quadraticCurveTo(-8, -2, -26, -7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = lerpColor('#c9a472', '#6a5a44', dark * 0.7);
    ctx.beginPath();
    ctx.moveTo(-22, -5.5);
    ctx.quadraticCurveTo(0, 1.5, 22, -5.5);
    ctx.quadraticCurveTo(20, -2.5, 0, 2.5);
    ctx.quadraticCurveTo(-20, -2.5, -22, -5.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#54432c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -4);
    ctx.lineTo(-16, 6);
    ctx.moveTo(14, -4);
    ctx.lineTo(14, 6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200, 190, 160, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(22, -4);
    ctx.quadraticCurveTo(34, 2, 40, 10);
    ctx.stroke();
    ctx.restore();
  }

  // Fish breaking the surface: one arc and two splash rings per jump.
  for (const jump of world.fishJumps) {
    const period = 9;
    const t = ((time * jump.speed + jump.cycle) % period) / period;
    if (t > 0.11) continue;
    const p = t / 0.11;
    const height = Math.sin(p * Math.PI) * 30 * jump.scale;
    const drift = Math.cos(p * Math.PI) * 16 * jump.scale;
    const x = jump.x + drift;
    const y = jump.y - height;
    ctx.save();
    ctx.strokeStyle = `rgba(226, 244, 246, ${0.5 * (1 - p)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(jump.x, jump.y, 10 + p * 12, 3 + p * 3, 0, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#9fd7e6';
    ctx.beginPath();
    ctx.ellipse(x, y, 5 * jump.scale, 2.2 * jump.scale, Math.sin(p * Math.PI) * 0.9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#eaf7fb';
    ctx.beginPath();
    ctx.arc(x + 4 * jump.scale, y, 1, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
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
    // Smoke first, so the flame tongues sit in front of it.
    for (let i = 0; i < 3; i += 1) {
      const cycle = (time * 0.32 + i / 3 + fire.phase * 0.16) % 1;
      ctx.globalAlpha = (1 - cycle) * 0.15;
      ctx.fillStyle = '#8f959c';
      ctx.beginPath();
      ctx.ellipse(Math.sin(cycle * 4 + fire.phase) * 7 + cycle * 9, -18 - cycle * 50, 6 + cycle * 13, 4 + cycle * 8, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const flicker = 1 + Math.sin(time * 9 + fire.phase) * 0.16;
    const height = (fire.hearth ? 30 : 26) * flicker;
    // A wide low wash of heat under the tongues.
    const heat = ctx.createRadialGradient(0, -4, 2, 0, -4, 26 * flicker);
    heat.addColorStop(0, 'rgba(255, 190, 90, 0.35)');
    heat.addColorStop(1, 'rgba(255, 140, 50, 0)');
    ctx.fillStyle = heat;
    ctx.beginPath();
    ctx.arc(0, -4, 26 * flicker, 0, TAU);
    ctx.fill();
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
  const baseY = LIGHTHOUSE.y + 60;
  const topY = LIGHTHOUSE.y - 60;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 12, 0.33)';
  ctx.beginPath();
  ctx.ellipse(x + 8, baseY + 12, 66, 18, 0, 0, TAU);
  ctx.fill();

  // Stone base.
  ctx.fillStyle = '#6d747a';
  ctx.beginPath();
  ctx.moveTo(x - 52, baseY + 12);
  ctx.lineTo(x - 42, baseY - 18);
  ctx.lineTo(x + 42, baseY - 18);
  ctx.lineTo(x + 52, baseY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#848b90';
  ctx.beginPath();
  ctx.moveTo(x - 38, baseY - 18);
  ctx.lineTo(x - 33, baseY - 32);
  ctx.lineTo(x + 33, baseY - 32);
  ctx.lineTo(x + 38, baseY - 18);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = 'rgba(50, 58, 64, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 47 + i * 2, baseY - 6 + i * 8);
    ctx.lineTo(x + 47 - i * 2, baseY - 6 + i * 8);
    ctx.stroke();
  }

  // Tower: cream stone with two amber bands.
  const towerTop = topY + 24;
  const towerBottom = baseY - 26;
  const halfBottom = 31;
  const halfTop = 20;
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
  ctx.fillRect(x - 36, towerTop + 18, 72, 11);
  ctx.fillRect(x - 36, towerTop + 50, 72, 12);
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
  ctx.moveTo(x - 8, towerBottom);
  ctx.lineTo(x - 8, towerBottom - 20);
  ctx.quadraticCurveTo(x, towerBottom - 29, x + 8, towerBottom - 20);
  ctx.lineTo(x + 8, towerBottom);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 190, 90, 0.75)';
  for (const wy of [towerTop + 12, towerTop + 34, towerTop + 56]) {
    ctx.fillRect(x - 4.5, wy, 9, 10);
  }
  ctx.fillStyle = 'rgba(30, 26, 20, 0.35)';
  ctx.fillRect(x - 4.5, towerTop + 35, 9, 1.4);

  // Gallery deck and railing.
  ctx.fillStyle = '#4c4a44';
  ctx.fillRect(x - 33, topY + 18, 66, 8);
  ctx.strokeStyle = '#3b3934';
  ctx.lineWidth = 1.4;
  for (let i = -30; i <= 30; i += 7) {
    ctx.beginPath();
    ctx.moveTo(x + i, topY + 18);
    ctx.lineTo(x + i, topY + 9);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x - 32, topY + 9);
  ctx.lineTo(x + 32, topY + 9);
  ctx.stroke();

  // Lantern room: glass panes with the lamp inside.
  const lampY = topY + 2;
  ctx.fillStyle = 'rgba(255, 225, 150, 0.3)';
  ctx.beginPath();
  ctx.moveTo(x - 20, topY + 18);
  ctx.lineTo(x - 15, lampY - 15);
  ctx.lineTo(x + 15, lampY - 15);
  ctx.lineTo(x + 20, topY + 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a4740';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 20, topY + 18);
  ctx.lineTo(x - 15, lampY - 15);
  ctx.lineTo(x + 15, lampY - 15);
  ctx.lineTo(x + 20, topY + 18);
  ctx.stroke();
  for (const pane of [-10, 0, 10]) {
    ctx.beginPath();
    ctx.moveTo(x + pane, topY + 16);
    ctx.lineTo(x + pane * 0.8, lampY - 14);
    ctx.stroke();
  }
  const lampGlow = isBeamOn(world) ? 0.95 : 0.35;
  const lampRadius = isBeamOn(world) ? 7.5 : 5.5;
  ctx.fillStyle = `rgba(255, 232, 164, ${lampGlow})`;
  ctx.beginPath();
  ctx.arc(x, lampY - 1, lampRadius, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 248, 214, 0.6)';
  ctx.beginPath();
  ctx.arc(x, lampY - 1, 12, 0, TAU);
  ctx.fill();

  // Cap.
  ctx.fillStyle = '#3d4348';
  ctx.beginPath();
  ctx.moveTo(x - 27, lampY - 15);
  ctx.lineTo(x, lampY - 34);
  ctx.lineTo(x + 27, lampY - 15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#596066';
  ctx.beginPath();
  ctx.arc(x, lampY - 34, 4.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#6d747a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, lampY - 36);
  ctx.lineTo(x, lampY - 52);
  ctx.stroke();
  ctx.restore();
}

function bat(ctx, creature, time) {
  const s = creature.scale;
  const flap = Math.sin(creature.wingPhase);
  const lift = flap * 10 * s;
  const membrane = creature.variant === 'great' ? '#6b3fa0' : '#7d54bd';
  const membraneEdge = creature.variant === 'great' ? '#b58df2' : '#a97ee0';
  ctx.save();
  ctx.translate(creature.x, creature.y + Math.sin(creature.bobPhase) * 3);
  ctx.fillStyle = 'rgba(4, 8, 16, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 18 * s, 14 * s, 4 * s, 0, 0, TAU);
  ctx.fill();
  // Two scalloped wings: three finger points per wing read as a bat even in silhouette.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(3 * s, -5 * s);
    ctx.quadraticCurveTo(12 * s, -16 * s - lift * 0.5, 33 * s, -9 * s - lift * 0.35);
    ctx.quadraticCurveTo(31 * s, -1 * s - lift * 0.2, 27 * s, 4 * s - lift * 0.12);
    ctx.quadraticCurveTo(23 * s, -1 * s - lift * 0.2, 20 * s, 6 * s - lift * 0.08);
    ctx.quadraticCurveTo(16 * s, 1 * s - lift * 0.14, 13 * s, 8 * s);
    ctx.quadraticCurveTo(8 * s, 3 * s, 4 * s, 7 * s);
    ctx.closePath();
    ctx.fillStyle = membrane;
    ctx.fill();
    ctx.strokeStyle = membraneEdge;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.7;
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Wing ribs, dark against the membrane.
    ctx.strokeStyle = 'rgba(34, 20, 56, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(5 * s, -2 * s);
    ctx.lineTo(31 * s, -8 * s - lift * 0.35);
    ctx.moveTo(5 * s, 0);
    ctx.lineTo(26 * s, 1 * s - lift * 0.18);
    ctx.moveTo(5 * s, 2 * s);
    ctx.lineTo(20 * s, 6 * s - lift * 0.08);
    ctx.stroke();
    ctx.restore();
  }
  // Furry body, big ears, and a short clawed tail.
  ctx.fillStyle = '#3c2563';
  ctx.beginPath();
  ctx.ellipse(0, 1 * s, 6.5 * s, 9.5 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#4a2f76';
  ctx.beginPath();
  ctx.ellipse(0, -1 * s, 4.6 * s, 6.4 * s, 0, 0, TAU);
  ctx.fill();
  // Ears: tall, notched.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 2.5 * s, -10 * s);
    ctx.lineTo(side * 6.4 * s, -19 * s);
    ctx.lineTo(side * 6.2 * s, -9 * s);
    ctx.closePath();
    ctx.fillStyle = membrane;
    ctx.fill();
    ctx.strokeStyle = membraneEdge;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 3.6 * s, -10.5 * s);
    ctx.lineTo(side * 5.6 * s, -15.5 * s);
    ctx.lineTo(side * 5.4 * s, -10 * s);
    ctx.closePath();
    ctx.fillStyle = '#241539';
    ctx.fill();
  }
  ctx.fillStyle = '#4a2f76';
  ctx.beginPath();
  ctx.ellipse(0, -9 * s, 5.6 * s, 5 * s, 0, 0, TAU);
  ctx.fill();
  // Snout and fangs.
  ctx.fillStyle = '#3c2563';
  ctx.beginPath();
  ctx.ellipse(0, -5.4 * s, 3.2 * s, 2.6 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f4e6ff';
  ctx.beginPath();
  ctx.moveTo(-2 * s, -4 * s);
  ctx.lineTo(-1.4 * s, -0.4 * s);
  ctx.lineTo(-0.6 * s, -4 * s);
  ctx.moveTo(2 * s, -4 * s);
  ctx.lineTo(1.4 * s, -0.4 * s);
  ctx.lineTo(0.6 * s, -4 * s);
  ctx.fill();
  // Eyes: large, hot pink, with a soft bloom behind them.
  for (const side of [-1, 1]) {
    const ex = side * 2.9 * s;
    const ey = -9.6 * s;
    const halo = ctx.createRadialGradient(ex, ey, 0.4 * s, ex, ey, 6 * s);
    halo.addColorStop(0, 'rgba(255, 150, 220, 0.5)');
    halo.addColorStop(1, 'rgba(255, 100, 200, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ex, ey, 6 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe2f8';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 1.7 * s, 2.1 * s, side * 0.25, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e0338f';
    ctx.beginPath();
    ctx.arc(ex + side * 0.3 * s, ey + 0.4 * s, 0.8 * s, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function wolf(ctx, creature) {
  const s = creature.scale;
  const step = Math.sin(creature.bobPhase * 2) * 3.4;
  const fur = '#2b2f3f';
  const furLight = '#454c62';
  const rim = 'rgba(164, 186, 218, 0.55)';
  ctx.save();
  ctx.translate(creature.x, creature.y);
  ctx.fillStyle = 'rgba(4, 8, 16, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 18 * s, 27 * s, 6.5 * s, 0, 0, TAU);
  ctx.fill();
  // Tail, low and trailing.
  ctx.strokeStyle = fur;
  ctx.lineWidth = 5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-17 * s, 1 * s);
  ctx.quadraticCurveTo(-30 * s, -6 * s, -30 * s, -16 * s);
  ctx.stroke();
  ctx.strokeStyle = furLight;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(-19 * s, 0);
  ctx.quadraticCurveTo(-30 * s, -6 * s, -30 * s, -15 * s);
  ctx.stroke();
  // Four legs, each with a moonlit outer edge so the gait reads.
  for (const [lx, ly, phase] of [[-12, 13, 0], [-6, 15, 1], [7, 15, -1], [14, 13, 0]]) {
    ctx.strokeStyle = fur;
    ctx.lineWidth = 3.6 * s;
    ctx.beginPath();
    ctx.moveTo(lx * s, 5 * s);
    ctx.lineTo((lx + phase * 3) * s, ly * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 138, 170, 0.4)';
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.moveTo((lx + 1.4) * s, 5 * s);
    ctx.lineTo((lx + phase * 3 + 1.2) * s, ly * s);
    ctx.stroke();
    ctx.fillStyle = '#1a1c26';
    ctx.beginPath();
    ctx.ellipse((lx + phase * 3) * s, ly * s, 2.6 * s, 1.6 * s, 0, 0, TAU);
    ctx.fill();
  }
  // Body and shoulder, with a pale back ridge.
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(-2 * s, 1 * s, 20 * s, 9.5 * s, -0.06, 0, TAU);
  ctx.fill();
  ctx.fillStyle = furLight;
  ctx.beginPath();
  ctx.ellipse(-3 * s, -1.5 * s, 16 * s, 5 * s, -0.06, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(-2 * s, 1 * s, 20 * s, 9.5 * s, -0.06, Math.PI * 1.04, Math.PI * 1.96);
  ctx.stroke();
  // Hackles along the spine.
  ctx.fillStyle = '#565f78';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo((i * 9 - 4) * s, -7 * s);
    ctx.lineTo(i * 9 * s, -16 * s - Math.abs(i) * 2 * s);
    ctx.lineTo((i * 9 + 5) * s, -6 * s);
    ctx.closePath();
    ctx.fill();
  }
  // Neck and long muzzle, angled down the hunt.
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.moveTo(10 * s, -6 * s);
  ctx.quadraticCurveTo(18 * s, -12 * s, 26 * s, -8 * s);
  ctx.lineTo(29 * s, -2 * s);
  ctx.quadraticCurveTo(22 * s, 4 * s, 13 * s, 7 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = furLight;
  ctx.beginPath();
  ctx.moveTo(14 * s, -8 * s);
  ctx.quadraticCurveTo(21 * s, -10 * s, 27 * s, -7 * s);
  ctx.lineTo(27 * s, -4 * s);
  ctx.quadraticCurveTo(20 * s, -5 * s, 15 * s, -4 * s);
  ctx.closePath();
  ctx.fill();
  // Ears.
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.moveTo(12 * s, -11 * s);
  ctx.lineTo(12.5 * s, -21 * s);
  ctx.lineTo(17.5 * s, -13 * s);
  ctx.lineTo(19 * s, -20 * s);
  ctx.lineTo(23 * s, -10 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12.5 * s, -20 * s);
  ctx.lineTo(13.5 * s, -12 * s);
  ctx.moveTo(19 * s, -19 * s);
  ctx.lineTo(20 * s, -11 * s);
  ctx.stroke();
  // Nose and fangs.
  ctx.fillStyle = '#10121a';
  ctx.beginPath();
  ctx.ellipse(28.4 * s, -3.4 * s, 1.6 * s, 1.2 * s, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8e0d0';
  ctx.beginPath();
  ctx.moveTo(24.5 * s, 1.4 * s);
  ctx.lineTo(25.2 * s, 4.2 * s);
  ctx.lineTo(26.2 * s, 1.2 * s);
  ctx.moveTo(27 * s, 0.6 * s);
  ctx.lineTo(27.4 * s, 3.2 * s);
  ctx.lineTo(28.4 * s, 0.4 * s);
  ctx.fill();
  // Hot red eyes with a bloom.
  const glow = 0.62 + 0.38 * Math.sin(creature.bobPhase * 1.5);
  for (const [ex, ey, er] of [[17.5, -8.5, 2.0], [22.5, -6.8, 1.7]]) {
    const halo = ctx.createRadialGradient(ex * s, ey * s, 0.4 * s, ex * s, ey * s, 5.4 * s);
    halo.addColorStop(0, `rgba(255, 90, 70, ${0.5 * glow})`);
    halo.addColorStop(1, 'rgba(255, 60, 50, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ex * s, ey * s, 5.4 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 92, 74, ${0.95 * glow})`;
    ctx.beginPath();
    ctx.ellipse(ex * s, ey * s, er * 0.72 * s, er * 0.55 * s, -0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff2e8';
    ctx.beginPath();
    ctx.arc(ex * s + 0.5 * s, ey * s - 0.5 * s, 0.6 * s, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function wisp(ctx, creature, time) {
  const s = creature.scale;
  const bob = Math.sin(creature.bobPhase * 0.8) * 4;
  const sway = Math.sin(time * 1.4 + creature.wander) * 2.4;
  ctx.save();
  ctx.translate(creature.x + sway, creature.y + bob);
  // Cold aura behind the shroud, never a solid orb.
  const aura = ctx.createRadialGradient(0, -4 * s, 2 * s, 0, -2 * s, 27 * s);
  aura.addColorStop(0, 'rgba(120, 210, 238, 0.24)');
  aura.addColorStop(0.55, 'rgba(90, 178, 214, 0.1)');
  aura.addColorStop(1, 'rgba(70, 150, 190, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -2 * s, 27 * s, 0, TAU);
  ctx.fill();
  // Trailing mist tendrils below the hem.
  ctx.strokeStyle = 'rgba(150, 232, 250, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i += 1) {
    const drift = Math.sin(time * 2.1 + i * 1.9 + creature.wander) * 3;
    ctx.beginPath();
    ctx.moveTo(i * 4 * s, 10 * s);
    ctx.quadraticCurveTo((i * 7 + drift) * s, 20 * s, (i * 9 + drift) * s, 26 * s + Math.abs(i) * 1.5 * s);
    ctx.stroke();
  }
  // Ragged shroud: hood peak, shoulders, torn hem.
  ctx.beginPath();
  ctx.moveTo(-1 * s, -19 * s);
  ctx.quadraticCurveTo(-9 * s, -12 * s, -10.5 * s, -1 * s);
  ctx.quadraticCurveTo(-12 * s, 7 * s, -9 * s, 11 * s);
  ctx.lineTo(-10 * s, 19 * s);
  ctx.lineTo(-5 * s, 14 * s);
  ctx.lineTo(-3 * s, 21 * s);
  ctx.lineTo(0, 15 * s);
  ctx.lineTo(3 * s, 21 * s);
  ctx.lineTo(5 * s, 14 * s);
  ctx.lineTo(10 * s, 19 * s);
  ctx.lineTo(9 * s, 11 * s);
  ctx.quadraticCurveTo(12 * s, 7 * s, 10.5 * s, -1 * s);
  ctx.quadraticCurveTo(9 * s, -12 * s, 1 * s, -19 * s);
  ctx.closePath();
  const shroud = ctx.createLinearGradient(0, -18 * s, 0, 20 * s);
  shroud.addColorStop(0, 'rgba(88, 168, 196, 0.94)');
  shroud.addColorStop(0.5, 'rgba(44, 104, 130, 0.92)');
  shroud.addColorStop(1, 'rgba(28, 66, 86, 0.7)');
  ctx.fillStyle = shroud;
  ctx.fill();
  ctx.strokeStyle = 'rgba(178, 244, 255, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // A hood interior, dark and hollow.
  ctx.beginPath();
  ctx.moveTo(0, -16 * s);
  ctx.quadraticCurveTo(-7.5 * s, -10 * s, -6 * s, -2 * s);
  ctx.quadraticCurveTo(0, 2 * s, 6 * s, -2 * s);
  ctx.quadraticCurveTo(7.5 * s, -10 * s, 0, -16 * s);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8, 22, 32, 0.9)';
  ctx.fill();
  // Skull-pale face inside the hood.
  ctx.fillStyle = 'rgba(196, 238, 248, 0.82)';
  ctx.beginPath();
  ctx.ellipse(0, -6 * s, 4.4 * s, 5.6 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(8, 24, 34, 0.92)';
  ctx.beginPath();
  ctx.ellipse(-1.9 * s, -7 * s, 1.3 * s, 2.2 * s, 0.18, 0, TAU);
  ctx.ellipse(1.9 * s, -7 * s, 1.3 * s, 2.2 * s, -0.18, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#d6fbff';
  ctx.beginPath();
  ctx.arc(-1.8 * s, -7.4 * s, 0.7 * s, 0, TAU);
  ctx.arc(1.8 * s, -7.4 * s, 0.7 * s, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 30, 40, 0.8)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, -4.4 * s, 1.7 * s, 0.35, Math.PI - 0.35);
  ctx.stroke();
  // Skeletal hands trailing at the hem.
  ctx.strokeStyle = 'rgba(190, 240, 248, 0.55)';
  ctx.lineWidth = 1.1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 9 * s, 2 * s);
    ctx.quadraticCurveTo(side * 14 * s, 7 * s, side * 12 * s, 12 * s);
    ctx.stroke();
  }
  // Cold motes orbiting the shroud.
  ctx.fillStyle = 'rgba(198, 246, 255, 0.5)';
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * TAU + time * 0.7;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 14 * s, Math.sin(angle) * 10 * s - 2 * s, 1.3, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Repaint every creature faintly over the dark wash, with a moonlit halo behind it. Without this
 * the night wash swallows the bodies and only the eyes survive, so three very different creatures
 * all read as the same glowing orb.
 */
function creatureRim(ctx, world) {
  const dark = darknessOf(world);
  if (dark < 0.25) return;
  const time = world.time.elapsed;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (const creature of world.creatures) {
    const s = creature.scale;
    const tint = creature.family === 'wolf' ? '150, 172, 206' : creature.family === 'bat' ? '166, 124, 236' : '130, 222, 245';
    const bob = creature.family === 'wisp' ? Math.sin(creature.bobPhase * 0.8) * 4 : 0;
    const halo = ctx.createRadialGradient(creature.x, creature.y + bob, 4 * s, creature.x, creature.y + bob, 32 * s);
    halo.addColorStop(0, `rgba(${tint}, ${0.16 * dark})`);
    halo.addColorStop(1, `rgba(${tint}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(creature.x, creature.y + bob, 32 * s, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.38 + 0.34 * dark;
    if (creature.family === 'bat') bat(ctx, creature, time);
    else if (creature.family === 'wolf') wolf(ctx, creature);
    else wisp(ctx, creature, time);
    ctx.globalAlpha = 1;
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
  // A touch larger than the creatures so the keeper's hat always reads at the centre of the action.
  ctx.scale(1.14, 1.14);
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

  // Long keeper's coat, edged dark so it separates from its own lantern glow.
  ctx.fillStyle = '#2f6157';
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.quadraticCurveTo(-13, 5, -8, 8);
  ctx.lineTo(8, 8);
  ctx.quadraticCurveTo(13, 5, 10, -14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 16, 18, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#4f8d7c';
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

  // Head under a broad keeper's hat; the brim and crown are what read from across the island.
  ctx.fillStyle = '#f0d3ad';
  ctx.beginPath();
  ctx.arc(0, -21, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(60, 40, 30, 0.6)';
  ctx.beginPath();
  ctx.arc(aim * 2, -21, 5.4, 0.2, Math.PI - 0.2);
  ctx.fill();
  ctx.fillStyle = '#232d2b';
  ctx.beginPath();
  ctx.ellipse(0, -26.5, 15.5, 4.6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3b544d';
  ctx.beginPath();
  ctx.ellipse(0, -32, 8, 7, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(150, 196, 176, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-2.2, -33.6, 4.4, 3.4, -0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10, 18, 20, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, -26.5, 15.5, 4.6, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(120, 140, 128, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-2.6, -34, 4.6, 3.2, -0.3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c98a3e';
  ctx.fillRect(-8, -31, 16, 2);
  ctx.strokeStyle = 'rgba(200, 222, 214, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, -26.5, 14.5, 4, 0, Math.PI * 1.02, Math.PI * 1.72);
  ctx.stroke();
  // Warm rim from his own light: the coat edge and brim stay legible against the glow.
  if (darknessOf(world) > 0.2) {
    ctx.strokeStyle = `rgba(255, 216, 152, ${0.4 * darknessOf(world)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-9.6, -14);
    ctx.quadraticCurveTo(-12.8, 5, -8, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -26.5, 15.2, 4.4, 0, Math.PI * 0.04, Math.PI * 0.96);
    ctx.stroke();
  }

  // Lantern hand light, swinging on its wire.
  if (world.tools.lantern) {
    ctx.save();
    const sway = Math.sin(world.time.elapsed * 2.4) * 0.7;
    ctx.translate(-13 + sway, -3);
    const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 30);
    halo.addColorStop(0, 'rgba(255, 218, 138, 0.55)');
    halo.addColorStop(0.45, 'rgba(255, 196, 110, 0.18)');
    halo.addColorStop(1, 'rgba(255, 186, 96, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#8a939c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -7, 3.4, Math.PI, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#5a6470';
    ctx.strokeRect(-4, -6, 8, 11);
    ctx.fillStyle = 'rgba(255, 222, 150, 0.95)';
    ctx.fillRect(-2.6, -4.4, 5.2, 7.6);
    ctx.fillStyle = '#fff6d8';
    ctx.fillRect(-1, -3, 2, 4);
    ctx.restore();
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

// Chips tumble, leaves flutter, embers glow and sparks throw points. `glowOnly` draws the additive
// half of the list after the dark wash, so firelight actually punches through the night.
function particles(ctx, world, glowOnly = false) {
  for (const particle of world.particles) {
    const isGlow = particle.kind === 'ember' || particle.kind === 'sparkle';
    if (isGlow !== glowOnly) continue;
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
      const glow = ctx.createRadialGradient(particle.x, particle.y, 0, particle.x, particle.y, particle.size * 2.8);
      glow.addColorStop(0, particle.color);
      glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * 2.8, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = particle.color;
      ctx.lineWidth = particle.size * 0.8;
      ctx.beginPath();
      ctx.moveTo(particle.x, particle.y);
      ctx.lineTo(particle.x - particle.vx * 0.035, particle.y - particle.vy * 0.035);
      ctx.stroke();
      ctx.fillStyle = '#fff3cc';
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * 0.55, 0, TAU);
      ctx.fill();
    } else if (particle.kind === 'sparkle') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rot ?? 0);
      ctx.fillStyle = particle.color;
      const r = particle.size * (0.6 + alpha * 0.9);
      ctx.beginPath();
      ctx.moveTo(0, -r * 2.4);
      ctx.lineTo(r * 0.42, 0);
      ctx.lineTo(0, r * 2.4);
      ctx.lineTo(-r * 0.42, 0);
      ctx.closePath();
      ctx.fill();
    } else if (particle.kind === 'chip') {
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rot ?? 0);
      ctx.fillStyle = particle.color;
      ctx.fillRect(-particle.size, -particle.size * 0.45, particle.size * 2, particle.size * 0.9);
    } else if (particle.kind === 'leaf') {
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rot ?? 0);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, particle.size * 1.6, particle.size * 0.7, 0, 0, TAU);
      ctx.fill();
    } else if (particle.kind === 'ripple') {
      ctx.strokeStyle = particle.color;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = alpha * 0.8;
      ctx.beginPath();
      ctx.ellipse(particle.x, particle.y, particle.size, particle.size * 0.38, 0, 0, TAU);
      ctx.stroke();
    } else if (particle.kind === 'dust') {
      ctx.globalAlpha = alpha * 0.5;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.ellipse(particle.x, particle.y, particle.size * 1.6, particle.size * 0.8, 0, 0, TAU);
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

  // A little more shadow directly beneath the keeper, so coat and hat keep their edges against the
  // light he carries.
  {
    const p = world.player;
    const pool = ctx.createRadialGradient(p.x, p.y + 6, 4, p.x, p.y + 6, 46);
    pool.addColorStop(0, 'rgba(2, 8, 18, 0.36)');
    pool.addColorStop(1, 'rgba(2, 8, 18, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 6, 46, 0, TAU);
    ctx.fill();
  }

  ctx.globalCompositeOperation = 'lighter';
  if (isBeamOn(world)) {
    const power = beamPower(world) * (0.7 + 0.3 * dark);
    const originX = LIGHTHOUSE.beamX;
    const originY = LIGHTHOUSE.beamY;
    ctx.save();
    ctx.translate(originX, originY);
    ctx.rotate(world.beam.angle);
    const reach = STATS.beamRadius;
    // Four nested cones: a wide haze, the body of the beam, its hot core and a narrow inner shaft.
    // Layering them is what makes the cone read as air full of light rather than a flat triangle.
    const veils = [
      { half: STATS.beamHalfAngle * 2.1, radius: reach * 0.86, inner: 0.05, outer: 0.018 },
      // The body of the cone starts just under the lamp, not on top of it, so the lantern room keeps
      // its silhouette inside the source of its own light.
      { half: STATS.beamHalfAngle, radius: reach, inner: 0.21, outer: 0.05 },
    ];
    for (const veil of veils) {
      const gradient = ctx.createRadialGradient(0, 0, 8, 0, 0, veil.radius);
      gradient.addColorStop(0, `rgba(255, 242, 200, ${veil.inner * power})`);
      gradient.addColorStop(0.16, `rgba(255, 228, 162, ${(veil.inner * 0.72 + veil.outer) * power})`);
      gradient.addColorStop(0.66, `rgba(255, 208, 128, ${veil.outer * power})`);
      gradient.addColorStop(1, 'rgba(255, 200, 120, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, veil.radius, -veil.half, veil.half);
      ctx.closePath();
      ctx.fill();
    }
    // Both edges of the cone catch the light: the cheapest cue that the beam is a volume.
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * STATS.beamHalfAngle);
      const edge = ctx.createLinearGradient(0, 0, reach, 0);
      edge.addColorStop(0, `rgba(255, 246, 214, ${0.42 * power})`);
      edge.addColorStop(0.4, `rgba(255, 228, 165, ${0.13 * power})`);
      edge.addColorStop(1, 'rgba(255, 220, 150, 0)');
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(reach * 0.97, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Dust motes drifting inside the cone, so the beam has air in it.
    const t = world.time.elapsed;
    for (let i = 0; i < 76; i += 1) {
      const seed = i * 2.39996;
      const spread = Math.sin(seed * 3.7 + t * 0.28) * STATS.beamHalfAngle * 0.9;
      const along = (seed * 41 + t * (9 + (i % 7) * 4.5)) % reach;
      const sway = Math.sin(t * 0.9 + seed * 2.2) * 6;
      const x = Math.cos(spread) * (along + sway);
      const y = Math.sin(spread) * (along + sway);
      const fade = 1 - along / reach;
      ctx.globalAlpha = power * fade * (0.2 + 0.42 * (0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7)));
      ctx.fillStyle = i % 6 === 0 ? '#fffbe8' : i % 3 === 0 ? '#ffe9b0' : '#ffdf9f';
      ctx.beginPath();
      ctx.arc(x, y, 0.9 + (i % 4) * 0.45, 0, TAU);
      ctx.fill();
      if (i % 9 === 0) {
        ctx.globalAlpha *= 0.55;
        ctx.fillRect(x - 3.2, y - 0.4, 6.4, 0.9);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Where the beam meets the sea, the light lies down on the water as a broken, breathing path.
    beamReflection(ctx, world);


    // Lens flare at the lamp: the one point the light actually comes from.
    const flare = beamPower(world) * (0.7 + 0.3 * Math.sin(world.time.elapsed * 3.1));
    ctx.globalCompositeOperation = 'lighter';
    for (const [len, width, alpha] of [[140, 2.4, 0.4], [70, 1.4, 0.3]]) {
      const star = ctx.createLinearGradient(originX - len, originY, originX + len, originY);
      star.addColorStop(0, 'rgba(255, 230, 170, 0)');
      star.addColorStop(0.5, `rgba(255, 246, 210, ${alpha * flare})`);
      star.addColorStop(1, 'rgba(255, 230, 170, 0)');
      ctx.strokeStyle = star;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(originX - len, originY);
      ctx.lineTo(originX + len, originY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(originX, originY - len * 0.62);
      ctx.lineTo(originX, originY + len * 0.62);
      ctx.stroke();
    }
    // A wide, soft core rather than a hard white dot: the lantern room has to stay readable inside
    // its own flare, or the hero of the picture disappears into a hole in the middle of the light.
    const flareCore = ctx.createRadialGradient(originX, originY, 0, originX, originY, 30);
    flareCore.addColorStop(0, `rgba(255, 252, 232, ${0.72 * flare})`);
    flareCore.addColorStop(0.3, `rgba(255, 240, 190, ${0.36 * flare})`);
    flareCore.addColorStop(0.66, `rgba(255, 224, 155, ${0.13 * flare})`);
    flareCore.addColorStop(1, 'rgba(255, 220, 150, 0)');
    ctx.fillStyle = flareCore;
    ctx.beginPath();
    ctx.arc(originX, originY, 30, 0, TAU);
    ctx.fill();
    // A thin anamorphic streak and two faint ghosts trailing away from the lamp: a real lens, not a dot.
    const streak = ctx.createLinearGradient(originX - 120, originY, originX + 120, originY);
    streak.addColorStop(0, 'rgba(190, 225, 255, 0)');
    streak.addColorStop(0.5, `rgba(212, 234, 255, ${0.32 * flare})`);
    streak.addColorStop(1, 'rgba(190, 225, 255, 0)');
    ctx.fillStyle = streak;
    ctx.fillRect(originX - 120, originY - 0.8, 240, 1.6);
    for (const [offset, radius, tint] of [[-44, 4.2, '255, 198, 120'], [-72, 7, '170, 210, 255'], [-104, 3, '160, 200, 255']]) {
      const ghost = ctx.createRadialGradient(originX + offset, originY + 9, 0, originX + offset, originY + 9, radius * 2.4);
      ghost.addColorStop(0, `rgba(${tint}, ${0.2 * flare})`);
      ghost.addColorStop(1, `rgba(${tint}, 0)`);
      ctx.fillStyle = ghost;
      ctx.beginPath();
      ctx.arc(originX + offset, originY + 9, radius * 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    const lamp = ctx.createRadialGradient(originX, originY, 0, originX, originY, 90);
    lamp.addColorStop(0, `rgba(255, 240, 190, ${0.38 * power})`);
    lamp.addColorStop(1, 'rgba(255, 220, 150, 0)');
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(originX, originY, 90, 0, TAU);
    ctx.fill();
  }

  // The moon's road, redrawn additively so the dark wash cannot swallow it.
  moonMirror(ctx, world);

  for (const fire of litFires(world)) {
    if (fire.fuel <= 0) continue;
    const radius = fireRadiusOf(world, fire) * 1.25;
    const flicker = 0.9 + Math.sin(world.time.elapsed * 8 + fire.phase) * 0.06;
    // A second, slower pulse of warmth on the ground around the fire.
    const pulse = radius * (1.06 + Math.sin(world.time.elapsed * 1.7 + fire.phase) * 0.05);
    const ring = ctx.createRadialGradient(fire.x, fire.y, radius * 0.45, fire.x, fire.y, pulse);
    ring.addColorStop(0, 'rgba(255, 176, 90, 0)');
    ring.addColorStop(0.7, 'rgba(255, 160, 70, 0.06)');
    ring.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(fire.x, fire.y, pulse, 0, TAU);
    ctx.fill();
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
    // A ring, not a disk: the centre stays clear so the keeper's silhouette is never washed out by
    // the light he is carrying.
    // Centred on the lantern hand rather than the body: the keeper stands inside his own light.
    const lightX = player.x - 15;
    const lightY = player.y - 4;
    const glow = ctx.createRadialGradient(lightX, lightY, 8, lightX, lightY, radius);
    glow.addColorStop(0, 'rgba(255, 224, 156, 0.05)');
    glow.addColorStop(0.3, 'rgba(255, 220, 150, 0.2)');
    glow.addColorStop(0.64, 'rgba(255, 205, 132, 0.1)');
    glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lightX, lightY, radius, 0, TAU);
    ctx.fill();
  } else {
    // Without the lantern the keeper still gets a cool rim of moonlight and a small warm core, so
    // his hat and coat never dissolve into the dark wash.
    const player = world.player;
    const radius = 56;
    const rim = ctx.createRadialGradient(player.x, player.y - 12, 3, player.x, player.y - 12, radius);
    rim.addColorStop(0, `rgba(255, 214, 150, ${0.14 * dark})`);
    rim.addColorStop(0.35, `rgba(206, 220, 228, ${0.1 * dark})`);
    rim.addColorStop(0.72, `rgba(160, 196, 226, ${0.05 * dark})`);
    rim.addColorStop(1, 'rgba(150, 190, 225, 0)');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(player.x, player.y - 12, radius, 0, TAU);
    ctx.fill();
  }

  // Creatures get the same treatment: a faint repaint plus a moonlit halo, so a gloombat, a shade
  // wolf and a fog wisp stay three different silhouettes instead of three sets of floating eyes.
  creatureRim(ctx, world);

  // The keeper is repainted faintly over all that light, so his hat and coat keep their colour
  // instead of dissolving into the glow he carries.
  if (dark > 0.3) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.55;
    keeper(ctx, world);
    ctx.globalAlpha = 1;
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

/** Warm light lying on the water: the beam's own road, spilling at the shoreline and breaking apart. */
function beamReflection(ctx, world) {
  if (!isBeamOn(world)) return;
  const angle = world.beam.angle;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const ox = LIGHTHOUSE.beamX;
  const oy = LIGHTHOUSE.beamY;
  let entry = -1;
  for (let d = 40; d <= 900; d += 6) {
    const x = ox + cos * d;
    const y = oy + sin * d;
    if (islandNorm(x, y) > 1.02 && y > HORIZON_Y + 4) {
      entry = d;
      break;
    }
  }
  if (entry < 0) return;
  const time = world.time.elapsed;
  const power = beamPower(world) * (0.65 + 0.35 * darknessOf(world));
  const sx = ox + cos * entry;
  const sy = oy + sin * entry;
  ctx.save();
  const spill = ctx.createRadialGradient(sx, sy, 4, sx, sy, 170);
  spill.addColorStop(0, `rgba(255, 238, 186, ${0.45 * power})`);
  spill.addColorStop(0.4, `rgba(255, 222, 150, ${0.2 * power})`);
  spill.addColorStop(1, 'rgba(255, 215, 140, 0)');
  ctx.fillStyle = spill;
  ctx.beginPath();
  ctx.arc(sx, sy, 170, 0, TAU);
  ctx.fill();

  // The reflection is a wedge of wavelets: tight near the shore, wider and fainter out at sea.
  // A soft haze under the glints, so the path is a field of light on water, not a row of stones.
  for (let i = 0; i < 11; i += 1) {
    const d = entry + 12 + i * 28;
    const x = ox + cos * d;
    const y = oy + sin * d;
    if (y > VIEW.height + 30) break;
    const radius = 44 + i * 8;
    const haze = ctx.createRadialGradient(x, y, 0, x, y, radius);
    haze.addColorStop(0, `rgba(255, 216, 146, ${0.085 * power * (1 - i / 13)})`);
    haze.addColorStop(1, 'rgba(255, 200, 120, 0)');
    ctx.fillStyle = haze;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }
  // Broken glitter in a widening wedge: the light does not lie in stripes, it catches wave crests.
  for (let i = 0; i < 160; i += 1) {
    const r1 = Math.abs(Math.sin(i * 12.9898 + 78.233));
    const r2 = Math.abs(Math.sin(i * 39.346 + 11.135));
    const r3 = Math.abs(Math.sin(i * 7.421 + 3.77));
    const reachT = r1;
    const d = entry + 6 + reachT * 330;
    const halfWidth = 8 + reachT * 62;
    const offset = (r2 * 2 - 1) * halfWidth;
    const x = ox + cos * d - sin * (offset + Math.sin(time * 1.6 + i) * 3);
    const y = oy + sin * d + cos * (offset + Math.sin(time * 1.6 + i) * 3);
    if (y < HORIZON_Y + 6 || y > VIEW.height - 4) continue;
    const fade = 1 - reachT;
    const flicker = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 3 + i * 1.9));
    const length = 3 + r3 * 17;
    ctx.globalAlpha = power * fade * flicker * 0.9;
    ctx.fillStyle = i % 7 === 0 ? '#fffdf0' : '#ffe0a0';
    ctx.fillRect(x - length / 2, y, length, 1 + r3 * 1.3);
    if (i % 23 === 0) {
      ctx.globalAlpha = power * fade * flicker;
      ctx.fillRect(x - 0.7, y - 2, 1.4, 5);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Slow banks of sea fog, drifting across the island. The veil grows heavier as the dark does. */
function fogLayer(ctx, world, strength) {
  const fog = world.weather.fog;
  if (fog <= 0.02) return;
  const time = world.time.elapsed;
  ctx.save();
  for (const bank of world.fogBanks) {
    const x = bank.x + Math.sin(time * 0.2 + bank.phase) * 34;
    const y = bank.y + Math.sin(time * 0.14 + bank.phase * 1.7) * 12;
    const rx = 230 * bank.scale;
    const ry = 70 * bank.scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const gradient = ctx.createRadialGradient(0, 0, 8, 0, 0, rx);
    gradient.addColorStop(0, `rgba(178, 202, 214, ${fog * 0.22 * strength})`);
    gradient.addColorStop(0.5, `rgba(172, 198, 212, ${fog * 0.11 * strength})`);
    gradient.addColorStop(1, 'rgba(170, 198, 212, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Two layers of rain plus impact rings, so a storm looks like weather and not a filter. */
function rainLayer(ctx, world) {
  const rain = world.weather.rain;
  if (rain <= 0.02) return;
  const time = world.time.elapsed;
  ctx.save();
  ctx.lineCap = 'round';
  const slant = 0.24 + Math.sin(time * 0.6) * 0.04;
  // Two batched paths instead of eight hundred strokes: same rain, a fraction of the draw calls.
  for (let pass = 0; pass < 2; pass += 1) {
    const path = new Path2D();
    for (const drop of world.raindrops) {
      if (pass === 1 && drop.alpha < 0.28) continue;
      path.moveTo(drop.x, drop.y);
      path.lineTo(drop.x - drop.length * slant, drop.y + drop.length);
    }
    ctx.globalAlpha = Math.min(1, rain * (pass === 0 ? 0.42 : 0.68));
    ctx.strokeStyle = pass === 0 ? 'rgba(150, 190, 210, 0.5)' : 'rgba(202, 230, 242, 0.78)';
    ctx.lineWidth = pass === 0 ? 1.1 : 1.5;
    ctx.stroke(path);
  }
  if (rain > 0.12) {
    const rings = new Path2D();
    for (const splash of world.rainSplashes) {
      const cycle = (time * splash.speed + splash.phase) % 1;
      if ((1 - cycle) * rain < 0.15) continue;
      const rx = 2 + cycle * 10 * splash.scale;
      // moveTo first: without it each ring is joined to the last by a stray line across the island.
      rings.moveTo(splash.x + rx, splash.y);
      rings.ellipse(splash.x, splash.y, rx, 0.9 + cycle * 3.6 * splash.scale, 0, 0, TAU);
    }
    ctx.globalAlpha = Math.min(0.26, rain * 0.18);
    ctx.strokeStyle = '#cfe6ee';
    ctx.lineWidth = 0.9;
    ctx.stroke(rings);
  }
  ctx.restore();
}

/** A distant strike over the water: cloud bloom, a forked bolt, then the flash that lights the sea. */
function lightning(ctx, world) {
  const bolt = world.weather.bolt;
  const flash = world.weather.flash;
  if (flash <= 0.01 && !bolt) return;
  const time = world.time.elapsed;
  const pulse = 0.55 + 0.45 * Math.max(0, Math.sin(time * 38));
  ctx.save();
  if (bolt) {
    const alpha = Math.min(1, bolt.life / bolt.max) * pulse;
    // A distant strike low over the water: it starts beneath the HUD's sky band, forks once and
    // fades as it falls, so it reads as weather rather than a crack in the screen.
    const points = [];
    for (let i = 0; i <= 8; i += 1) {
      const t = i / 8;
      points.push({
        x: bolt.x + Math.sin(bolt.seed + i * 1.9) * (7 + t * 12) + Math.sin(i * 5.7 + bolt.seed) * 5,
        y: 126 + 132 * t,
      });
    }
    ctx.globalCompositeOperation = 'lighter';
    const bloom = ctx.createRadialGradient(bolt.x, 128, 4, bolt.x, 128, 210);
    bloom.addColorStop(0, `rgba(200, 228, 255, ${0.22 * alpha})`);
    bloom.addColorStop(0.45, `rgba(170, 205, 255, ${0.08 * alpha})`);
    bloom.addColorStop(1, 'rgba(170, 205, 255, 0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(bolt.x, 128, 210, 0, TAU);
    ctx.fill();
    const channel = ctx.createLinearGradient(bolt.x, 126, bolt.x, 262);
    channel.addColorStop(0, `rgba(246, 251, 255, ${0.9 * alpha})`);
    channel.addColorStop(0.55, `rgba(214, 236, 255, ${0.6 * alpha})`);
    channel.addColorStop(1, 'rgba(190, 220, 255, 0)');
    ctx.strokeStyle = channel;
    ctx.lineJoin = 'round';
    for (const [width, tint, opacity] of [[5, '130, 176, 240', 0.22], [2, '200, 228, 255', 0.35]]) {
      ctx.strokeStyle = `rgba(${tint}, ${opacity * alpha})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (const point of points) ctx.lineTo(point.x, point.y);
      ctx.stroke();
    }
    ctx.strokeStyle = channel;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const point of points) ctx.lineTo(point.x, point.y);
    ctx.stroke();
    // One fork peeling away and dying out.
    ctx.strokeStyle = `rgba(214, 236, 255, ${0.28 * alpha})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(points[4].x, points[4].y);
    ctx.lineTo(points[4].x - 18, points[4].y + 22);
    ctx.lineTo(points[4].x - 8, points[4].y + 44);
    ctx.stroke();
  }
  ctx.restore();
  if (flash > 0.01) {
    ctx.save();
    const wash = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    wash.addColorStop(0, `rgba(206, 226, 248, ${flash * 0.34})`);
    wash.addColorStop(0.35, `rgba(190, 215, 240, ${flash * 0.2})`);
    wash.addColorStop(1, `rgba(180, 205, 235, ${flash * 0.09})`);
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.restore();
  }
}

function weather(ctx, world) {
  const dark = darknessOf(world);
  fogLayer(ctx, world, 0.85 + dark * 0.9);
  rainLayer(ctx, world);
  lightning(ctx, world);
}

// Eyes catch the last of the light: drawn after the dark wash so every threat reads at a glance.
function nightEyes(ctx, world) {
  const dark = darknessOf(world);
  if (dark < 0.25) return;
  const glow = Math.min(1, (dark - 0.2) * 1.6);
  const time = world.time.elapsed;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const creature of world.creatures) {
    const s = creature.scale;
    let eyes;
    let color;
    let tilt = 0;
    if (creature.family === 'wolf') {
      eyes = [[16 * s, -8 * s, 2.9 * s], [21 * s, -7 * s, 2.4 * s]];
      color = [255, 76, 64];
      tilt = -0.24;
    } else if (creature.family === 'bat') {
      eyes = [[-3 * s, -2 * s, 2 * s], [3 * s, -2 * s, 2 * s]];
      color = [196, 126, 255];
    } else {
      eyes = [[-3.6 * s, -5 * s, 1.8 * s], [3.6 * s, -5 * s, 1.8 * s]];
      color = [118, 220, 255];
    }
    const bob = creature.family === 'wisp' ? Math.sin(creature.bobPhase * 0.8) * 4 : 0;
    // A slow blink keeps them animal eyes rather than LEDs.
    const blink = Math.max(0.1, Math.abs(Math.sin(time * 0.9 + creature.bobPhase * 0.7)));
    for (const [ex, ey, er] of eyes) {
      const x = creature.x + ex;
      const y = creature.y + bob + ey;
      // Two soft discs read as a halo without building a gradient per eye per creature.
      ctx.fillStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${0.1 * glow})`;
      ctx.beginPath();
      ctx.arc(x, y, er * 5.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${0.2 * glow})`;
      ctx.beginPath();
      ctx.arc(x, y, er * 2.6, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(1, blink);
      ctx.fillStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${0.95 * glow})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, er * 0.62, er * 0.95, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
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

  particles(ctx, world, false);
  lightPass(ctx, world);
  weather(ctx, world);
  particles(ctx, world, true);
  nightEyes(ctx, world);
  vignette(ctx);
  cursor(ctx, world);
  ctx.restore();
}
