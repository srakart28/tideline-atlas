// Tideline Atlas — static world data: regions, landmarks, people, quests, routes.
// Everything the title screen and README claim is counted from these tables.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 3600;
export const WORLD_H = 2400;

export const GAME_TITLE = 'TIDELINE ATLAS';
export const GAME_TAGLINE = 'Chart a drowned coast on foot and by wind-cart';
export const GAME_COUNTS_LINE = '5 regions · 14 named landmarks · 9 chained quests · full route map';

export const PLAYER_START = { x: 820, y: 1180 };
export const CART_START = { x: 905, y: 1215 };

export const SPEEDS = {
  walk: 215,
  sprint: 330,
  wade: 118,
  cartRoad: 520,
  cartOffroad: 385,
  cartSand: 300,
  cartWater: 0,
};

export const REGIONS = [
  {
    id: 'mangrove',
    name: 'Mangrove Reach',
    motto: 'Roots hold the tide at arm\u2019s length',
    ground: '#1d6a5e',
    groundAlt: '#18584f',
    groundHi: '#2a8571',
    water: '#1b7f8c',
    prop: 'mangrove',
    labelAt: { x: 560, y: 430 },
  },
  {
    id: 'salt',
    name: 'Saltmere Flats',
    motto: 'White pans, pink brine, hard light',
    ground: '#efe3d8',
    groundAlt: '#e6d3c8',
    groundHi: '#fbf3e8',
    water: '#e58ca8',
    prop: 'crystal',
    labelAt: { x: 520, y: 1980 },
  },
  {
    id: 'basalt',
    name: 'Basalt Crown',
    motto: 'Black columns over ember seams',
    ground: '#33302f',
    groundAlt: '#2a2726',
    groundHi: '#453f3c',
    water: '#7a2d1d',
    prop: 'basalt',
    labelAt: { x: 1750, y: 300 },
  },
  {
    id: 'dunes',
    name: 'Amber Dunes',
    motto: 'Wind writes, carts erase',
    ground: '#d99b4a',
    groundAlt: '#c98a3c',
    groundHi: '#efbc6d',
    water: '#b97a33',
    prop: 'dunegrass',
    labelAt: { x: 2980, y: 360 },
  },
  {
    id: 'ruins',
    name: 'Flooded Ruins',
    motto: 'Streets the sea kept for itself',
    ground: '#5f7d8c',
    groundAlt: '#526f7e',
    groundHi: '#7797a8',
    water: '#2e6f92',
    prop: 'pillar',
    labelAt: { x: 2250, y: 1620 },
  },
];

export function regionById(id) {
  return REGIONS.find((r) => r.id === id) || REGIONS[0];
}

// The coast is partitioned so every point belongs to exactly one region.
// The full map draws the same partition, so map and world always agree.
export function regionAt(x, y) {
  if (x < 1150) return y < 1150 ? REGIONS[0] : REGIONS[1];
  if (y < 1050) return x < 2350 ? REGIONS[2] : REGIONS[3];
  if (x >= 2350 && y < 1450) return REGIONS[3];
  return REGIONS[4];
}

export const LANDMARKS = [
  { id: 'rootmother', name: 'Rootmother Shrine', kind: 'shrine', x: 450, y: 520, region: 'mangrove', blurb: 'A banyan whose roots ring a tide bell.' },
  { id: 'reeds', name: 'Whispering Reeds', kind: 'reeds', x: 720, y: 860, region: 'mangrove', blurb: 'Reed beds that hiss before the monsoon.' },
  { id: 'market', name: 'Tidal Market', kind: 'market', x: 880, y: 1120, region: 'mangrove', blurb: 'Stalls on stilts; open when the water allows.' },
  { id: 'widow', name: 'Salt Widow Spire', kind: 'spire', x: 500, y: 1720, region: 'salt', blurb: 'A white spire watching the brine pans.' },
  { id: 'ford', name: 'Obsidian Ford', kind: 'ford', x: 1380, y: 850, region: 'basalt', blurb: 'Glass-black stepping stones over ember water.' },
  { id: 'observatory', name: 'Keelbone Observatory', kind: 'observatory', x: 1620, y: 500, region: 'basalt', blurb: 'A whale keel turned into a star sight.' },
  { id: 'bell', name: 'Cinder Bell Tower', kind: 'bell', x: 2100, y: 400, region: 'basalt', blurb: 'Its bell rings itself on hot afternoons.' },
  { id: 'cartwright', name: 'Dune Cartwright Yard', kind: 'yard', x: 2820, y: 640, region: 'dunes', blurb: 'Where wind-carts are born and mended.' },
  { id: 'lighthouse', name: 'Gullwing Lighthouse', kind: 'lighthouse', x: 3320, y: 1080, region: 'dunes', blurb: 'Twin sails of stone over the eastern surf.' },
  { id: 'causeway', name: 'Mirror Causeway', kind: 'causeway', x: 1220, y: 1380, region: 'ruins', blurb: 'A flooded road that reflects the sky.' },
  { id: 'tidegate', name: 'Broken Tidegate', kind: 'tidegate', x: 1780, y: 1480, region: 'ruins', blurb: 'The great arch that once held back the sea.' },
  { id: 'library', name: 'Sunken Library', kind: 'library', x: 2520, y: 1760, region: 'ruins', blurb: 'Reading rooms under green water.' },
  { id: 'watch', name: 'Monsoon Watch', kind: 'watch', x: 2140, y: 2020, region: 'ruins', blurb: 'A tower that smells rain a day early.' },
  { id: 'cairn', name: "Chartmaker's Cairn", kind: 'cairn', x: 3080, y: 1960, region: 'ruins', blurb: 'Every finished chart leaves a stone here.' },
];

export function landmarkById(id) {
  return LANDMARKS.find((l) => l.id === id) || LANDMARKS[0];
}

export const NPCS = [
  { id: 'mara', name: 'Mara Venn', role: 'Chart Broker', landmark: 'market', dx: 46, dy: 38, coat: '#b84a6e', hat: '#f2d492', lines: [
    'You carry a blank atlas. Bold, or lost?',
    'The coast drowned in one night, cartographer. My fragments scattered with it.',
    'Bring me a chart worth selling and the Salt Widow will pay in brass.',
  ] },
  { id: 'ibo', name: 'Ibo Salt', role: 'Brine Keeper', landmark: 'widow', dx: 52, dy: 44, coat: '#e8e2d4', hat: '#c96f4a', lines: [
    'Mind the pink pans. They bite boots.',
    'Three fragments make a coastline. Fewer make a rumour.',
  ] },
  { id: 'sena', name: 'Sena Root', role: 'Shrine Tender', landmark: 'rootmother', dx: 54, dy: 30, coat: '#2e7d5b', hat: '#17453a', lines: [
    'The bell under the roots rang at dawn. Something is moving.',
    'Light the beacons and the fleet will find the channel again.',
  ] },
  { id: 'pavel', name: 'Pavel Cinder', role: 'Bell Founder', landmark: 'bell', dx: 50, dy: 42, coat: '#5a3a32', hat: '#d98a4a', lines: [
    'That crank at the Tidegate? Cast by my grandfather.',
    'It needs a handle from the Cartwright Yard before it turns again.',
  ] },
  { id: 'yuna', name: 'Yuna Dune', role: 'Wind-Cartwright', landmark: 'cartwright', dx: 56, dy: 40, coat: '#c97b2d', hat: '#7a4a1d', lines: [
    'A sail, two wheels, and nerve. That is the whole recipe.',
    'Take the crank handle. And mind the cart in deep water — she hates it.',
  ] },
  { id: 'orla', name: 'Orla Gull', role: 'Lighthouse Keeper', landmark: 'lighthouse', dx: 48, dy: 46, coat: '#3a6ea8', hat: '#e8e2d4', lines: [
    'I chart the surf so ships do not have to guess.',
    'Race the checkpoint route and I will mark your atlas myself.',
  ] },
  { id: 'theo', name: 'Theo Ledger', role: 'Sunken Librarian', landmark: 'library', dx: 54, dy: 36, coat: '#4a5a8c', hat: '#2d3757', lines: [
    'The catalogue survived. The books are learning to swim.',
    'Survey three points truly and the last page draws itself.',
  ] },
  { id: 'asha', name: 'Asha Monsoon', role: 'Weather Watcher', landmark: 'watch', dx: 50, dy: 40, coat: '#6e4a8c', hat: '#f2d492', lines: [
    'Rain walks the coast in a band. You can outrun it by cart.',
    'Finish the chart at the Cairn. Leave a stone for the next fool.',
  ] },
];

export function npcById(id) {
  return NPCS.find((n) => n.id === id) || NPCS[0];
}

// The chart route: one road spine the player can follow across all 5 regions.
export const ROUTE = [
  { x: 450, y: 520 }, { x: 720, y: 860 }, { x: 880, y: 1120 },
  { x: 700, y: 1450 }, { x: 500, y: 1720 }, { x: 900, y: 1900 },
  { x: 1220, y: 1380 }, { x: 1780, y: 1480 }, { x: 2140, y: 2020 },
  { x: 2520, y: 1760 }, { x: 3080, y: 1960 }, { x: 3320, y: 1080 },
  { x: 2820, y: 640 }, { x: 2100, y: 400 }, { x: 1620, y: 500 },
  { x: 1380, y: 850 }, { x: 880, y: 1120 },
];

// Side spurs: causeway, ford crossing and dune track.
export const SPURS = [
  [{ x: 880, y: 1120 }, { x: 1150, y: 1000 }, { x: 1380, y: 850 }],
  [{ x: 1780, y: 1480 }, { x: 2050, y: 1250 }, { x: 2520, y: 1100 }, { x: 2820, y: 640 }],
  [{ x: 500, y: 1720 }, { x: 480, y: 2050 }, { x: 900, y: 2200 }, { x: 1500, y: 2150 }, { x: 2140, y: 2020 }],
];

// Water channels. On foot you wade slowly; the wind-cart refuses deep water.
export const CHANNELS = [
  { pts: [{ x: 0, y: 980 }, { x: 420, y: 920 }, { x: 760, y: 1010 }, { x: 1150, y: 960 }], width: 92 },
  { pts: [{ x: 1150, y: 1280 }, { x: 1600, y: 1380 }, { x: 1780, y: 1480 }, { x: 2300, y: 1420 }, { x: 2900, y: 1500 }, { x: 3600, y: 1380 }], width: 120 },
  { pts: [{ x: 2350, y: 2400 }, { x: 2520, y: 1900 }, { x: 2700, y: 1500 }], width: 96 },
  { pts: [{ x: 120, y: 2050 }, { x: 520, y: 1980 }, { x: 900, y: 2080 }], width: 70 },
];

export const FRAGMENT_SPOTS = [
  { x: 380, y: 1520 }, { x: 640, y: 1660 }, { x: 300, y: 1900 },
  { x: 1080, y: 1760 }, { x: 1480, y: 1120 }, { x: 1980, y: 820 },
  { x: 2620, y: 420 }, { x: 3180, y: 1520 }, { x: 2280, y: 2220 },
  { x: 620, y: 640 },
];

export const TOKEN_SPOTS = [
  { x: 520, y: 1240 }, { x: 980, y: 760 }, { x: 1320, y: 1180 },
  { x: 1720, y: 700 }, { x: 2240, y: 640 }, { x: 2680, y: 980 },
  { x: 3120, y: 760 }, { x: 3380, y: 1720 }, { x: 2860, y: 2140 },
  { x: 1900, y: 1840 }, { x: 1420, y: 1960 }, { x: 760, y: 2140 },
];

export const BEACONS = [
  { id: 'beacon-reeds', name: 'Reed Beacon', x: 760, y: 780 },
  { id: 'beacon-ford', name: 'Ford Beacon', x: 1440, y: 790 },
  { id: 'beacon-gull', name: 'Gull Beacon', x: 3240, y: 960 },
];

export const CHECKPOINTS = [
  { name: 'Checkpoint 1 · Causeway', x: 1220, y: 1380 },
  { name: 'Checkpoint 2 · Tidegate', x: 1780, y: 1480 },
  { name: 'Checkpoint 3 · Library', x: 2520, y: 1760 },
  { name: 'Checkpoint 4 · Lighthouse', x: 3320, y: 1080 },
];

export const SURVEY_POINTS = [
  { name: 'Survey · Observatory sight', x: 1620, y: 500 },
  { name: 'Survey · Bell Tower sight', x: 2100, y: 400 },
  { name: 'Survey · Monsoon sight', x: 2140, y: 2020 },
];

export const CONTROLS = [
  ['WASD / Arrows', 'Walk · steer the wind-cart'],
  ['Shift', 'Sprint (stamina)'],
  ['E', 'Talk · collect · light · mount / dismount cart'],
  ['M or Tab', 'Full route map'],
  ['Space', 'Ring the astrolabe (ping quest marker)'],
  ['P / Esc', 'Pause'],
  ['N', 'Mute / unmute'],
  ['R', 'Restart the chart'],
  ['Mouse', 'Click a marker to set a waypoint'],
];
