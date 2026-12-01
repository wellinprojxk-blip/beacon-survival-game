// BEACON — every tuned number and name in one place: the island, the clock, the nine craftable
// things, the creature families and their variants, the score table and the palette the whole
// game draws from. Nothing here touches the DOM.

export const VIEW = { width: 1280, height: 720 };
export const HORIZON_Y = 96;

export const TITLE = 'BEACON';
export const SUBTITLE = 'Keep the Light Lit Through the Long Night';

export const PALETTE = {
  seaDeep: '#071426',
  seaMid: '#0d2038',
  seaShallow: '#173a52',
  seaFoam: '#9fc7cc',
  night: '#040a18',
  nightSoft: '#0b1730',
  moss: '#3f5b3a',
  mossLight: '#5f7f4c',
  mossDark: '#2b3f2b',
  grass: '#6f8a4e',
  sand: '#a8926a',
  sandLight: '#c2ae86',
  rock: '#5a6470',
  rockLight: '#8b95a0',
  wood: '#7a5838',
  woodLight: '#a57c4d',
  bark: '#4b3826',
  fire: '#ffb13b',
  fireHot: '#ffe6a3',
  ember: '#ff7a2d',
  beam: '#ffe9b0',
  beamSoft: '#ffd27a',
  health: '#d9574f',
  hunger: '#c9a24a',
  warmth: '#e07a3f',
  fuel: '#ffc857',
  moonlight: '#b9d2e8',
  text: '#efe3c8',
  textDim: '#a89a7d',
  panel: 'rgba(9, 15, 24, 0.82)',
  panelEdge: 'rgba(255, 202, 120, 0.28)',
  gold: '#ffca78',
  danger: '#e2555b',
  bat: '#8a5cc4',
  wolf: '#22242e',
  wisp: '#79c7e8',
  ui: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif',
  serif: 'Georgia, "Palatino Linotype", "Book Antiqua", serif',
};

export const ISLAND = { cx: 548, cy: 438, rx: 322, ry: 198 };
export const LIGHTHOUSE = { x: 500, y: 306, beamX: 500, beamY: 247 };
export const HEARTH = { x: 620, y: 466 };
export const PLAYER_SPAWN = { x: 566, y: 512 };

export const PHASES = [
  { id: 'morning', label: 'Morning', seconds: 26, fromHour: 6, toHour: 10 },
  { id: 'day', label: 'Day', seconds: 36, fromHour: 10, toHour: 17 },
  { id: 'dusk', label: 'Dusk', seconds: 14, fromHour: 17, toHour: 20 },
  { id: 'night', label: 'Night', seconds: 54, fromHour: 20, toHour: 30 },
];

export const STATS = {
  healthMax: 100,
  hungerMax: 100,
  warmthMax: 100,
  fuelMax: 100,
  hungerDrain: 0.55,
  hungerStarveDamage: 2.4,
  warmthNightDrain: 1.15,
  warmthRainDrain: 1.35,
  warmthDayRecover: 1.4,
  warmthStarveDamage: 3,
  lampNightDrain: 1.5,
  lampDuskDrain: 0.5,
  lampDayDrain: 0.12,
  fireNightDrain: 0.72,
  fireDayDrain: 0.26,
  stokeFuel: 9,
  woodPerStoke: 1,
  fireRadius: 152,
  hearthRadius: 132,
  beamRadius: 660,
  beamHalfAngle: 0.215,
  beamTurnRate: 0.52,
  lanternRadius: 132,
  torchRadius: 92,
  torchLife: 75,
  berryHunger: 9,
  fishHunger: 18,
  fishScore: 5,
  palisadeRadius: 16,
  interactRange: 96,
  attackRange: 80,
  attackArc: 0.78,
  attackCooldown: 0.44,
  gatherCooldown: 0.26,
  repair: 0,
};

export const SCORE = {
  gather: 5,
  craft: 20,
  repel: 15,
  night: 100,
  fish: 5,
};

export const RESOURCES = ['wood', 'stone', 'fiber', 'berries', 'fish'];
export const RESOURCE_LABELS = { wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berries: 'Berries', fish: 'Fish' };

// The six hotbar crafts the keeper starts knowing, then the three tools that sharpen the night.
export const HOTBAR = ['campfire', 'torch', 'spear', 'palisade', 'bandage', 'meal'];

export const ITEMS = [
  {
    id: 'campfire',
    key: 1,
    name: 'Campfire',
    kind: 'place',
    cost: { wood: 3, stone: 2 },
    blurb: 'A warm ring of light. Place it to hold a patch of night at bay.',
    icon: 'campfire',
  },
  {
    id: 'torch',
    key: 2,
    name: 'Torch',
    kind: 'place',
    cost: { wood: 1, fiber: 1 },
    blurb: 'A short-lived flame you can plant anywhere.',
    icon: 'torch',
  },
  {
    id: 'spear',
    key: 3,
    name: 'Spear',
    kind: 'tool',
    cost: { wood: 2, stone: 1 },
    blurb: 'Drives a blade into anything that reaches the fire.',
    icon: 'spear',
  },
  {
    id: 'palisade',
    key: 4,
    name: 'Palisade',
    kind: 'place',
    cost: { wood: 4 },
    blurb: 'A stake wall. Land creatures must break around it.',
    icon: 'palisade',
  },
  {
    id: 'bandage',
    key: 5,
    name: 'Bandage',
    kind: 'consume',
    cost: { fiber: 2 },
    blurb: 'Stops the bleeding. Restores 30 health.',
    icon: 'bandage',
  },
  {
    id: 'meal',
    key: 6,
    name: 'Cooked Meal',
    kind: 'consume',
    cost: { berries: 2 },
    needsFire: true,
    blurb: 'Berries and fish over the coals. Restores 50 hunger.',
    icon: 'meal',
  },
  {
    id: 'lantern',
    key: 7,
    name: 'Lantern',
    kind: 'tool',
    cost: { fiber: 2, stone: 1 },
    blurb: 'A hand light that travels with you and pushes the dark back.',
    icon: 'lantern',
  },
  {
    id: 'rod',
    key: 8,
    name: 'Fishing Rod',
    kind: 'tool',
    cost: { wood: 2, fiber: 1 },
    blurb: 'Click the shallows to pull a fish from the black water.',
    icon: 'rod',
  },
  {
    id: 'axe',
    key: 9,
    name: 'Stone Axe',
    kind: 'tool',
    cost: { stone: 2, wood: 1 },
    blurb: 'Splits wood and stone twice as fast.',
    icon: 'axe',
  },
  // Three late additions, made from what the island already gives you. They apply the moment they
  // are crafted, so they never ask for a new key: oil and brew refill, the cloak is worn for good.
  {
    id: 'lampoil',
    key: null,
    name: 'Lamp Oil',
    kind: 'instant',
    cost: { fish: 1, wood: 1 },
    blurb: 'Rendered fat and resin. Pours 30 fuel into the lamp at once.',
    icon: 'lampoil',
  },
  {
    id: 'brew',
    key: null,
    name: 'Warm Brew',
    kind: 'instant',
    cost: { berries: 2 },
    blurb: 'Brewed at the fire. Restores 24 warmth immediately.',
    icon: 'brew',
  },
  {
    id: 'cloak',
    key: null,
    name: 'Storm Cloak',
    kind: 'tool',
    cost: { fiber: 3, stone: 1 },
    blurb: 'Oiled fibre over a stone clasp. Rain drains half the warmth it did.',
    icon: 'cloak',
  },
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((item) => [item.id, item]));

export const CREATURE_FAMILIES = {
  bat: {
    family: 'bat',
    name: 'Gloombat',
    speed: 86,
    hp: 2,
    damage: 7,
    radius: 12,
    fear: 1.6,
    wings: true,
    variants: [
      { id: 'small', name: 'Gloombat', scale: 0.78, hp: 2, speed: 112, damage: 6 },
      { id: 'great', name: 'Great Gloombat', scale: 1.18, hp: 3, speed: 82, damage: 10 },
    ],
  },
  wolf: {
    family: 'wolf',
    name: 'Shade Wolf',
    speed: 64,
    hp: 3,
    damage: 14,
    radius: 18,
    fear: 1.9,
    variants: [
      { id: 'shade', name: 'Shade Wolf', scale: 0.95, hp: 3, speed: 70, damage: 13 },
      { id: 'dire', name: 'Dire Shade', scale: 1.36, hp: 5, speed: 50, damage: 21 },
    ],
  },
  wisp: {
    family: 'wisp',
    name: 'Fog Wisp',
    speed: 40,
    hp: 2,
    damage: 8,
    radius: 14,
    fear: 2.2,
    ghost: true,
    variants: [
      { id: 'fog', name: 'Fog Wisp', scale: 1, hp: 2, speed: 44, damage: 7 },
      { id: 'lantern', name: 'Lantern Wisp', scale: 1.35, hp: 3, speed: 34, damage: 12 },
    ],
  },
};

export const NIGHT_PLAN = {
  1: { max: 5, weights: { bat: 1 }, interval: 5.4 },
  2: { max: 7, weights: { bat: 0.62, wolf: 0.38 }, interval: 4.8 },
  3: { max: 9, weights: { bat: 0.4, wolf: 0.38, wisp: 0.22 }, interval: 4.2 },
  4: { max: 11, weights: { bat: 0.33, wolf: 0.42, wisp: 0.25 }, interval: 3.6 },
  5: { max: 14, weights: { bat: 0.28, wolf: 0.42, wisp: 0.3 }, interval: 3 },
};

export const NIGHT_VICTORIES = 5;

export const WEATHER = {
  clear: { label: 'Clear', rain: 0, fog: 0.05 },
  drizzle: { label: 'Light Rain', rain: 0.35, fog: 0.12 },
  rain: { label: 'Rain', rain: 0.72, fog: 0.2 },
  storm: { label: 'Storm', rain: 1, fog: 0.42 },
  fog: { label: 'Sea Fog', rain: 0.05, fog: 0.62 },
};

export const KEY_CODES = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};
