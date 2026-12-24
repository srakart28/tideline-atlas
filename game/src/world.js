// World generation: terrain queries, roads, water, props, wildlife.
// Pure functions over config data — no DOM, so tests can import this file.

import {
  WORLD_W, WORLD_H, ROUTE, SPURS, CHANNELS, LANDMARKS, regionAt,
} from './config.js';
import { hash2, makeRng, distToPolyline, dist, clamp } from './random.js';

export function roadDistance(x, y) {
  let best = distToPolyline(x, y, ROUTE);
  for (const spur of SPURS) best = Math.min(best, distToPolyline(x, y, spur));
  return best;
}

export function onRoad(x, y) {
  return roadDistance(x, y) < 46;
}

export function waterDepth(x, y) {
  // 0 dry, 1 shallow edge, 2 deep channel. Roads double as causeways:
  // standing on the route keeps you on the raised stone, out of the deep.
  let depth = 0;
  for (const ch of CHANNELS) {
    const d = distToPolyline(x, y, ch.pts);
    if (d < ch.width * 0.42) depth = Math.max(depth, 2);
    else if (d < ch.width * 0.72) depth = Math.max(depth, 1);
  }
  if (depth === 2 && roadDistance(x, y) < 40) depth = 1;
  // Flooded Ruins streets are ankle-deep almost everywhere off-road.
  const region = regionAt(x, y);
  if (depth === 0 && region.id === 'ruins' && roadDistance(x, y) > 70) {
    if (hash2(Math.floor(x / 180), Math.floor(y / 180)) > 0.45) depth = 1;
  }
  return depth;
}

export function terrainAt(x, y) {
  const region = regionAt(x, y);
  const depth = waterDepth(x, y);
  const road = onRoad(x, y);
  let label = region.name;
  if (depth === 2) label = 'Deep channel';
  else if (depth === 1) label = region.id === 'salt' ? 'Brine pan' : 'Shallow water';
  else if (road) label = 'Chart route';
  return { region, depth, road, label };
}

const PROP_KINDS = {
  mangrove: ['mangrove', 'mangrove', 'reed', 'rootarch'],
  salt: ['crystal', 'crystal', 'saltmound', 'brinepool'],
  basalt: ['basalt', 'basalt', 'ember', 'obsidian'],
  dunes: ['dunegrass', 'dune', 'shell', 'driftwood'],
  ruins: ['pillar', 'arch', 'rubble', 'statue'],
};

export function buildProps(count = 1150) {
  const rng = makeRng(20261224);
  const props = [];
  let guard = 0;
  while (props.length < count && guard < count * 30) {
    guard++;
    const x = 40 + rng() * (WORLD_W - 80);
    const y = 40 + rng() * (WORLD_H - 80);
    if (roadDistance(x, y) < 62) continue;
    if (LANDMARKS.some((l) => dist(x, y, l.x, l.y) < 120)) continue;
    const region = regionAt(x, y);
    const kinds = PROP_KINDS[region.id];
    const kind = kinds[Math.floor(rng() * kinds.length)];
    props.push({
      x, y, kind, region: region.id,
      scale: 0.7 + rng() * 0.9,
      seed: rng(),
      rot: rng() * Math.PI * 2,
    });
  }
  props.sort((a, b) => a.y - b.y);
  return props;
}

export function buildBirds(count = 26) {
  const rng = makeRng(777);
  const birds = [];
  for (let i = 0; i < count; i++) {
    birds.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      angle: rng() * Math.PI * 2,
      speed: 42 + rng() * 55,
      flap: rng() * Math.PI * 2,
      size: 7 + rng() * 7,
    });
  }
  return birds;
}

export function stepBirds(birds, dt, t) {
  for (const b of birds) {
    b.angle += Math.sin(t * 0.4 + b.flap) * 0.25 * dt;
    b.x += Math.cos(b.angle) * b.speed * dt;
    b.y += Math.sin(b.angle) * b.speed * dt * 0.6;
    b.flap += dt * 9;
    if (b.x < -60) b.x = WORLD_W + 60;
    if (b.x > WORLD_W + 60) b.x = -60;
    if (b.y < -60) b.y = WORLD_H + 60;
    if (b.y > WORLD_H + 60) b.y = -60;
  }
}

// Monsoon rain band: a diagonal front that walks west→east across the coast.
export function rainBandX(t) {
  const cycle = 240;
  const phase = (t % cycle) / cycle;
  return -700 + phase * (WORLD_W + 1400);
}

export function rainAt(x, y, t) {
  const front = rainBandX(t) + (y - WORLD_H / 2) * 0.35;
  const d = Math.abs(x - front);
  return clamp(1 - d / 520, 0, 1);
}

// Day cycle: 0 dawn, 0.5 noon, 1 dusk, wraps through a short blue night.
export function dayTint(dayT) {
  const sun = Math.sin(dayT * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
  return {
    sun,
    darkness: clamp(0.42 - sun * 0.42, 0, 0.42),
    warmth: clamp(1 - Math.abs(sun - 0.35) * 2.4, 0, 1),
  };
}

export function groundShade(x, y) {
  const cell = 90;
  const cx = Math.floor(x / cell);
  const cy = Math.floor(y / cell);
  const h = hash2(cx, cy);
  const region = regionAt(x, y);
  if (h > 0.82) return region.groundHi;
  if (h > 0.42) return region.ground;
  return region.groundAlt;
}
