// Game state and rules: movement, mounting, discovery, interaction, grading.
// No DOM here — the playtest imports this file and drives it headlessly.

import {
  WORLD_W, WORLD_H, PLAYER_START, CART_START, SPEEDS,
  LANDMARKS, NPCS, FRAGMENT_SPOTS, TOKEN_SPOTS, BEACONS,
  CHECKPOINTS, SURVEY_POINTS, landmarkById, regionAt,
} from './config.js';
import { QUESTS } from './quests.js';
import { terrainAt, buildProps, buildBirds } from './world.js';
import { clamp, dist, angleLerp } from './random.js';

export function createState() {
  return {
    mode: 'title', // title | play | pause | done
    time: 0,
    dayT: 0.32,
    player: {
      x: PLAYER_START.x, y: PLAYER_START.y,
      vx: 0, vy: 0, angle: 0.4, walkPhase: 0,
      stamina: 1, moving: false, sprinting: false, wading: false,
    },
    cart: {
      x: CART_START.x, y: CART_START.y,
      vx: 0, vy: 0, angle: 0.4, speed: 0, mounted: false,
      sail: 0, dust: [],
    },
    camera: { x: PLAYER_START.x, y: PLAYER_START.y, zoom: 1 },
    questIndex: 0,
    fragmentsHeld: 0,
    fragments: FRAGMENT_SPOTS.map((f, i) => ({ ...f, id: i, taken: false })),
    tokens: TOKEN_SPOTS.map((t, i) => ({ ...t, id: i, taken: false })),
    tokenCount: 0,
    beaconsLit: {},
    checkpointIndex: 0,
    surveyIndex: 0,
    hasCrankHandle: false,
    tidegateTurned: false,
    discovered: {},
    regionsSeen: {},
    currentRegion: null,
    regionBanner: null, // {name, motto, until}
    toast: null, // {text, until}
    dialogue: null, // {npcId, line}
    mapOpen: false,
    waypoint: null,
    ping: null,
    muted: false,
    stats: { distance: 0, cartDistance: 0, talks: 0, startedAt: 0 },
    props: buildProps(),
    birds: buildBirds(),
    particles: [],
    grade: null,
  };
}

export function chartPercent(state) {
  const found = Object.keys(state.discovered).length;
  const questPart = state.questIndex / QUESTS.length;
  const fragPart = state.fragments.filter((f) => f.taken).length / state.fragments.length;
  const pct = (found / LANDMARKS.length) * 55 + questPart * 35 + fragPart * 10;
  return Math.round(clamp(pct, 0, 100));
}

export function toast(state, text, seconds = 3.4) {
  state.toast = { text, until: state.time + seconds };
}

export function completeQuest(state, events) {
  const quest = QUESTS[state.questIndex];
  if (!quest) return;
  events.push({ type: 'quest', id: quest.id, title: quest.title, reward: quest.reward });
  toast(state, 'Quest complete: ' + quest.title + ' — ' + quest.reward, 4.2);
  if (quest.id === 'q3-widow') state.tokenCount += 4;
  if (quest.id === 'q5-crank') state.hasCrankHandle = true;
  if (quest.id === 'q6-repair') state.tidegateTurned = true;
  state.questIndex++;
  if (state.questIndex >= QUESTS.length) {
    state.mode = 'done';
    state.grade = gradeRun(state);
    events.push({ type: 'complete', grade: state.grade });
  }
}

export function gradeRun(state) {
  const chart = chartPercent(state);
  const tokens = state.tokenCount;
  const found = Object.keys(state.discovered).length;
  const score = chart * 10 + tokens * 25 + found * 15;
  let letter = 'C';
  if (score >= 1150) letter = 'S';
  else if (score >= 950) letter = 'A';
  else if (score >= 750) letter = 'B';
  return {
    letter, score, chart, tokens,
    landmarks: found,
    quests: Math.min(state.questIndex, QUESTS.length),
    distanceKm: (state.stats.distance / 4000).toFixed(1),
    cartKm: (state.stats.cartDistance / 4000).toFixed(1),
  };
}

export function npcPosition(npc) {
  const lm = landmarkById(npc.landmark);
  return { x: lm.x + npc.dx, y: lm.y + npc.dy };
}

export function nearestInteractable(state) {
  const p = state.player;
  const quest = QUESTS[state.questIndex];
  if (state.cart.mounted) {
    return { kind: 'dismount', label: 'E — Step off the wind-cart', x: p.x, y: p.y };
  }
  if (quest && quest.objective.type === 'beacons') {
    for (const b of BEACONS) {
      if (!state.beaconsLit[b.id] && dist(p.x, p.y, b.x, b.y) < 80) {
        return { kind: 'beacon', beacon: b, label: 'E — Light the ' + b.name, x: b.x, y: b.y };
      }
    }
  }
  if (quest && quest.objective.type === 'repair') {
    const lm = landmarkById('tidegate');
    if (dist(p.x, p.y, lm.x, lm.y + 60) < 95) {
      return { kind: 'repair', label: 'E — Fit the handle, turn the Tidegate crank', x: lm.x, y: lm.y + 60 };
    }
  }
  if (quest && quest.objective.type === 'survey') {
    const sp = SURVEY_POINTS[state.surveyIndex];
    if (sp && dist(p.x, p.y, sp.x, sp.y) < 90) {
      return { kind: 'survey', point: sp, label: 'E — Take the bearing: ' + sp.name, x: sp.x, y: sp.y };
    }
  }
  for (const npc of NPCS) {
    const pos = npcPosition(npc);
    if (dist(p.x, p.y, pos.x, pos.y) < 78) {
      return { kind: 'talk', npc, label: 'E — Talk to ' + npc.name + ', ' + npc.role, x: pos.x, y: pos.y };
    }
  }
  // Boarding the cart is offered last, so talking / quest actions nearby
  // always win over the cart parked beside an NPC.
  if (dist(p.x, p.y, state.cart.x, state.cart.y) < 86) {
    return { kind: 'mount', label: 'E — Board the wind-cart', x: state.cart.x, y: state.cart.y };
  }
  return null;
}

export function interact(state) {
  const events = [];
  const target = nearestInteractable(state);
  if (!target) return events;
  const quest = QUESTS[state.questIndex];
  if (target.kind === 'mount') {
    state.cart.mounted = true;
    state.player.x = state.cart.x;
    state.player.y = state.cart.y;
    toast(state, 'Aboard the wind-cart — WASD to sail, E to step off');
    events.push({ type: 'mount' });
    return events;
  }
  if (target.kind === 'dismount') {
    state.cart.mounted = false;
    state.player.x = state.cart.x + Math.cos(state.cart.angle + Math.PI / 2) * 52;
    state.player.y = state.cart.y + Math.sin(state.cart.angle + Math.PI / 2) * 52;
    state.cart.speed = 0;
    events.push({ type: 'dismount' });
    return events;
  }
  if (target.kind === 'talk') {
    const npc = target.npc;
    state.stats.talks++;
    const current = state.dialogue && state.dialogue.npcId === npc.id ? state.dialogue.line : -1;
    const line = Math.min(current + 1, npc.lines.length - 1);
    state.dialogue = { npcId: npc.id, line };
    events.push({ type: 'talk', npc: npc.id, line });
    if (quest && quest.objective.type === 'talk' && quest.objective.npc === npc.id) {
      if (quest.id === 'q3-widow' && state.fragmentsHeld < 3) {
        toast(state, 'Ibo shakes her head: three fragments, cartographer.');
      } else {
        if (quest.id === 'q3-widow') state.fragmentsHeld = 0;
        completeQuest(state, events);
      }
    }
    return events;
  }
  if (target.kind === 'beacon') {
    state.beaconsLit[target.beacon.id] = true;
    toast(state, target.beacon.name + ' lit — the channel brightens');
    events.push({ type: 'beacon', id: target.beacon.id });
    const lit = BEACONS.filter((b) => state.beaconsLit[b.id]).length;
    if (quest && lit >= quest.objective.count) completeQuest(state, events);
    return events;
  }
  if (target.kind === 'repair') {
    if (!state.hasCrankHandle) {
      toast(state, 'The crank socket is empty. Fetch a handle first.');
      return events;
    }
    events.push({ type: 'repair' });
    completeQuest(state, events);
    return events;
  }
  if (target.kind === 'survey') {
    state.surveyIndex++;
    toast(state, 'Bearing taken: ' + target.point.name);
    events.push({ type: 'survey', index: state.surveyIndex });
    if (quest && state.surveyIndex >= quest.objective.count) completeQuest(state, events);
    return events;
  }
  return events;
}

function collectNear(state, events) {
  const p = state.player;
  const quest = QUESTS[state.questIndex];
  for (const f of state.fragments) {
    if (!f.taken && dist(p.x, p.y, f.x, f.y) < 52) {
      f.taken = true;
      state.fragmentsHeld++;
      toast(state, 'Chart fragment recovered (' + state.fragmentsHeld + ' held)');
      events.push({ type: 'fragment', id: f.id, held: state.fragmentsHeld });
      if (quest && quest.objective.type === 'fragments' &&
          state.fragmentsHeld >= quest.objective.count) {
        completeQuest(state, events);
      }
    }
  }
  for (const t of state.tokens) {
    if (!t.taken && dist(p.x, p.y, t.x, t.y) < 46) {
      t.taken = true;
      state.tokenCount++;
      toast(state, 'Brass token pocketed (' + state.tokenCount + ')');
      events.push({ type: 'token', id: t.id });
    }
  }
}

function discoverNear(state, events) {
  const p = state.player;
  for (const lm of LANDMARKS) {
    if (!state.discovered[lm.id] && dist(p.x, p.y, lm.x, lm.y) < 240) {
      state.discovered[lm.id] = true;
      toast(state, 'Landmark charted: ' + lm.name + ' — ' + chartPercent(state) + '% charted', 4);
      events.push({ type: 'discover', id: lm.id, name: lm.name });
    }
  }
  const region = regionAt(p.x, p.y);
  if (state.currentRegion !== region.id) {
    const first = !state.regionsSeen[region.id];
    state.currentRegion = region.id;
    state.regionsSeen[region.id] = true;
    state.regionBanner = {
      name: region.name, motto: region.motto,
      until: state.time + (first ? 4.2 : 2.6),
    };
    events.push({ type: 'region', id: region.id, name: region.name });
  }
}

function checkpointNear(state, events) {
  const quest = QUESTS[state.questIndex];
  if (!quest || quest.objective.type !== 'checkpoints') return;
  const cp = CHECKPOINTS[state.checkpointIndex];
  if (!cp) return;
  const p = state.player;
  if (dist(p.x, p.y, cp.x, cp.y) < 110) {
    state.checkpointIndex++;
    toast(state, cp.name + ' reached (' + state.checkpointIndex + '/4)');
    events.push({ type: 'checkpoint', index: state.checkpointIndex });
    if (state.checkpointIndex >= quest.objective.count) completeQuest(state, events);
  }
}

// input: {x, y} desired direction in [-1,1], sprint boolean.
export function stepMovement(state, input, dt) {
  const events = [];
  const p = state.player;
  const len = Math.hypot(input.x, input.y);
  const dirX = len > 0.01 ? input.x / Math.max(len, 1) : 0;
  const dirY = len > 0.01 ? input.y / Math.max(len, 1) : 0;
  p.moving = len > 0.01;

  if (state.cart.mounted) {
    const cart = state.cart;
    const ground = terrainAt(cart.x, cart.y);
    let top = ground.road ? SPEEDS.cartRoad : SPEEDS.cartOffroad;
    if (ground.region.id === 'dunes' && !ground.road) top = SPEEDS.cartSand;
    if (ground.depth === 1) top = Math.min(top, 190);
    if (p.moving) {
      const targetAngle = Math.atan2(dirY, dirX);
      cart.angle = angleLerp(cart.angle, targetAngle, dt * 3.2);
      cart.speed = Math.min(top, cart.speed + 420 * dt);
    } else {
      cart.speed = Math.max(0, cart.speed - 300 * dt);
    }
    const nx = cart.x + Math.cos(cart.angle) * cart.speed * dt;
    const ny = cart.y + Math.sin(cart.angle) * cart.speed * dt;
    const ahead = terrainAt(nx, ny);
    if (ahead.depth === 2) {
      // Deep water stops the cart cold — find a causeway.
      if (cart.speed > 60) toast(state, 'Deep water — the wind-cart refuses. Find a causeway.');
      cart.speed = 0;
      events.push({ type: 'cartBlocked' });
    } else {
      state.stats.cartDistance += dist(cart.x, cart.y, nx, ny);
      cart.x = clamp(nx, 40, WORLD_W - 40);
      cart.y = clamp(ny, 40, WORLD_H - 40);
    }
    cart.sail = clamp(cart.speed / SPEEDS.cartRoad, 0, 1);
    p.x = cart.x;
    p.y = cart.y;
    p.angle = cart.angle;
    p.wading = false;
    p.sprinting = false;
    if (cart.speed > 90 && Math.random() < 0.7) {
      cart.dust.push({
        x: cart.x - Math.cos(cart.angle) * 46 + (Math.random() - 0.5) * 22,
        y: cart.y - Math.sin(cart.angle) * 46 + (Math.random() - 0.5) * 22,
        life: 0.9, max: 0.9, water: ground.depth > 0,
      });
    }
  } else {
    const ground = terrainAt(p.x, p.y);
    p.wading = ground.depth > 0;
    const wantSprint = input.sprint && p.moving && !p.wading && p.stamina > 0.02;
    p.sprinting = wantSprint;
    if (wantSprint) p.stamina = clamp(p.stamina - dt * 0.32, 0, 1);
    else p.stamina = clamp(p.stamina + dt * 0.2, 0, 1);
    let speed = p.wading ? SPEEDS.wade : SPEEDS.walk;
    if (wantSprint) speed = SPEEDS.sprint;
    if (ground.road && !p.wading) speed *= 1.12;
    const nx = clamp(p.x + dirX * speed * dt, 36, WORLD_W - 36);
    const ny = clamp(p.y + dirY * speed * dt, 36, WORLD_H - 36);
    state.stats.distance += dist(p.x, p.y, nx, ny);
    p.x = nx;
    p.y = ny;
    if (p.moving) {
      p.angle = angleLerp(p.angle, Math.atan2(dirY, dirX), dt * 10);
      p.walkPhase += dt * (wantSprint ? 13 : 9);
    }
  }

  // Dust / wake particles age out.
  for (const d of state.cart.dust) d.life -= dt;
  state.cart.dust = state.cart.dust.filter((d) => d.life > 0);

  collectNear(state, events);
  discoverNear(state, events);
  checkpointNear(state, events);
  return events;
}

export function stepClock(state, dt) {
  state.time += dt;
  state.dayT = (state.dayT + dt / 300) % 1;
  if (state.toast && state.time > state.toast.until) state.toast = null;
  if (state.regionBanner && state.time > state.regionBanner.until) state.regionBanner = null;
  if (state.ping && state.time > state.ping.until) state.ping = null;
}

export function pingQuest(state) {
  state.ping = { until: state.time + 2.2 };
  return state.ping;
}
