// Deterministic screenshot staging via ?shot=cover|map|quest|cart.
// Each scene sets a real game state; the normal renderer draws it.

import { LANDMARKS } from './config.js';
import { toast } from './state.js';

function discoverSome(state, ids) {
  for (const id of ids) state.discovered[id] = true;
}

export function applyShot(state, shot) {
  state.mode = 'play';
  state.time = 42;
  state.dayT = 0.34;
  if (shot === 'cover') {
    // Player + wind-cart large centre-left, Broken Tidegate arch ahead,
    // route road running to it, quest HUD + minimap lit, region banner up.
    state.questIndex = 5; // Turn the Tidegate
    state.hasCrankHandle = true;
    state.fragmentsHeld = 1;
    state.tokenCount = 7;
    state.player.x = 1505;
    state.player.y = 1530;
    state.player.angle = -0.18;
    state.player.moving = true;
    state.player.walkPhase = 1.2;
    state.cart.x = 1410;
    state.cart.y = 1590;
    state.cart.angle = -0.1;
    state.cart.mounted = false;
    state.camera.x = 1600;
    state.camera.y = 1440;
    state.camera.zoom = 1.15;
    state.currentRegion = 'ruins';
    state.regionsSeen = { mangrove: true, salt: true, ruins: true };
    state.regionBanner = {
      name: 'Flooded Ruins',
      motto: 'Streets the sea kept for itself',
      until: state.time + 30,
    };
    discoverSome(state, ['market', 'widow', 'causeway', 'tidegate', 'reeds']);
    state.beaconsLit = { 'beacon-reeds': true, 'beacon-ford': true };
    toast(state, 'Landmark charted: Broken Tidegate', 30);
  } else if (shot === 'map') {
    state.questIndex = 6; // Checkpoint route
    state.checkpointIndex = 1;
    state.tokenCount = 9;
    state.fragmentsHeld = 2;
    state.player.x = 1780;
    state.player.y = 1480;
    state.player.angle = 0.5;
    state.cart.x = 1700;
    state.cart.y = 1540;
    state.camera.x = 1780;
    state.camera.y = 1480;
    state.camera.zoom = 1;
    state.mapOpen = true;
    state.currentRegion = 'ruins';
    discoverSome(state, LANDMARKS.slice(0, 11).map((l) => l.id));
    state.beaconsLit = { 'beacon-reeds': true, 'beacon-ford': true, 'beacon-gull': true };
  } else if (shot === 'quest') {
    // Dialogue moment with Mara Venn at the Tidal Market, quest tracker lit.
    state.questIndex = 0;
    state.tokenCount = 2;
    state.player.x = 800;
    state.player.y = 1140;
    state.player.angle = -0.9;
    state.cart.x = 725;
    state.cart.y = 1240;
    state.cart.angle = 0.3;
    state.camera.x = 880;
    state.camera.y = 1075;
    state.camera.zoom = 1.12;
    state.currentRegion = 'mangrove';
    state.regionBanner = {
      name: 'Mangrove Reach',
      motto: 'Roots hold the tide at arm\u2019s length',
      until: state.time + 30,
    };
    state.dialogue = { npcId: 'mara', line: 1 };
    discoverSome(state, ['market', 'reeds']);
  } else if (shot === 'cart') {
    // Driving the wind-cart across the Amber Dunes toward the Gullwing
    // Lighthouse on the checkpoint route, sail billowing, speed HUD lit.
    state.questIndex = 6; // Checkpoint route
    state.checkpointIndex = 3;
    state.tokenCount = 11;
    state.fragmentsHeld = 1;
    state.cart.mounted = true;
    state.cart.x = 2860;
    state.cart.y = 1210;
    state.cart.angle = -0.12;
    state.cart.speed = 480;
    state.cart.sail = 0.95;
    state.player.x = 2860;
    state.player.y = 1210;
    state.player.angle = -0.12;
    state.camera.x = 3130;
    state.camera.y = 1160;
    state.camera.zoom = 0.95;
    state.currentRegion = 'dunes';
    state.regionBanner = {
      name: 'Amber Dunes',
      motto: 'Wind writes, carts erase',
      until: state.time + 30,
    };
    for (let i = 0; i < 16; i++) {
      state.cart.dust.push({
        x: 2860 - (50 + i * 16),
        y: 1210 + (i % 4 - 1.5) * 11,
        life: 0.9 - i * 0.04, max: 0.9, water: false,
      });
    }
    discoverSome(state, ['market', 'widow', 'causeway', 'tidegate', 'bell', 'observatory', 'cartwright', 'lighthouse']);
    state.beaconsLit = { 'beacon-reeds': true, 'beacon-ford': true, 'beacon-gull': true };
    toast(state, 'Checkpoint 4 \u00b7 Gullwing Lighthouse ahead \u2014 full sail', 30);
  }
  return state;
}

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  return ['cover', 'map', 'quest', 'cart'].includes(shot) ? shot : null;
}
