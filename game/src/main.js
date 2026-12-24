// Tideline Atlas — entry point. Wires input, state, rendering and audio
// into one requestAnimationFrame loop. Offline: no network, no assets.

import { VIEW_W, VIEW_H } from './config.js';
import { createState, stepMovement, stepClock, interact, pingQuest } from './state.js';
import { drawWorld, screenToWorld } from './render.js';
import { drawHud, drawTitle, drawPause, drawCompletion } from './hud.js';
import { drawFullMap } from './map.js';
import { createInput } from './input.js';
import { ensureAudio, playChime, playStep, setWindLevel, setMuted } from './audio.js';
import { applyShot, shotFromUrl } from './shots.js';
import { stepBirds } from './world.js';
import { clamp, dist } from './random.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

let state = createState();
const shot = shotFromUrl();
if (shot) applyShot(state, shot);

let audioReady = false;
const input = createInput(canvas, {
  onFirstGesture() {
    if (!audioReady) {
      ensureAudio();
      audioReady = true;
    }
  },
  onClick(x, y) {
    if (state.mode === 'title') {
      startGame();
      return;
    }
    if (state.mode === 'play' && !state.mapOpen) {
      const world = screenToWorld(state, x, y);
      state.waypoint = world;
      pingQuest(state);
      playChime('ping');
    }
  },
});

function startGame() {
  if (state.mode !== 'title') return;
  state.mode = 'play';
  state.stats.startedAt = state.time;
  playChime('quest');
}

function restart() {
  const muted = state.muted;
  state = createState();
  state.muted = muted;
  setMuted(muted);
  state.mode = 'play';
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'fragment') playChime('fragment');
    else if (ev.type === 'token') playChime('token');
    else if (ev.type === 'quest') playChime('quest');
    else if (ev.type === 'discover') playChime('discover');
    else if (ev.type === 'beacon') playChime('beacon');
    else if (ev.type === 'talk') playChime('talk');
    else if (ev.type === 'mount') playChime('mount');
    else if (ev.type === 'repair') playChime('repair');
    else if (ev.type === 'cartBlocked') playChime('blocked');
    else if (ev.type === 'complete') playChime('complete');
    else if (ev.type === 'checkpoint' || ev.type === 'survey') playChime('discover');
  }
}

function handleActions(actions) {
  for (const action of actions) {
    if (action === 'confirm' && state.mode === 'title') startGame();
    else if (action === 'confirm' && state.mode === 'done') restart();
    else if (action === 'restart' && state.mode !== 'title') restart();
    else if (action === 'mute') {
      state.muted = !state.muted;
      setMuted(state.muted);
    } else if (action === 'pause') {
      if (state.mode === 'play') state.mode = 'pause';
      else if (state.mode === 'pause') state.mode = 'play';
      else if (state.mapOpen) state.mapOpen = false;
    } else if (action === 'map' && state.mode === 'play') {
      state.mapOpen = !state.mapOpen;
      playChime('ping');
    } else if (action === 'ping' && state.mode === 'play') {
      pingQuest(state);
      playChime('ping');
    } else if (action === 'interact' && state.mode === 'play' && !state.mapOpen) {
      handleEvents(interact(state));
    }
  }
}

let last = performance.now();
let stepSoundAt = 0;

function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;

  handleActions(input.drain());

  if (state.mode === 'play' && !shot) {
    stepClock(state, dt);
    stepBirds(state.birds, dt, state.time);
    if (!state.mapOpen) {
      const axis = input.axis();
      // Walking away closes dialogue.
      if (state.dialogue && (axis.x !== 0 || axis.y !== 0)) state.dialogue = null;
      handleEvents(stepMovement(state, axis, dt));
      if (state.player.moving && !state.cart.mounted && state.time > stepSoundAt) {
        playStep(state.player.wading);
        stepSoundAt = state.time + (state.player.sprinting ? 0.26 : 0.38);
      }
    }
    // Camera: lead the player, ease toward them, zoom out on the cart.
    const lead = state.cart.mounted ? 130 : 46;
    const tx = state.player.x + Math.cos(state.player.angle) * lead;
    const ty = state.player.y + Math.sin(state.player.angle) * lead;
    state.camera.x += (tx - state.camera.x) * clamp(dt * 4.2, 0, 1);
    state.camera.y += (ty - state.camera.y) * clamp(dt * 4.2, 0, 1);
    const targetZoom = state.cart.mounted ? 0.92 : 1.05;
    state.camera.zoom += (targetZoom - state.camera.zoom) * clamp(dt * 2.4, 0, 1);
    setWindLevel(state.cart.mounted ? state.cart.sail : 0.12);
    if (state.waypoint && dist(state.player.x, state.player.y, state.waypoint.x, state.waypoint.y) < 40) {
      state.waypoint = null;
    }
  } else if (state.mode === 'title' || state.mode === 'done') {
    // Slow pan behind title / completion so the world breathes.
    stepClock(state, dt);
    stepBirds(state.birds, dt, state.time);
    if (!shot) {
      state.camera.x = state.player.x + Math.sin(state.time * 0.07) * 260;
      state.camera.y = state.player.y + Math.cos(state.time * 0.05) * 140;
      state.camera.zoom = 0.95;
    }
  }

  drawWorld(ctx, state);
  if (state.mode === 'title') {
    drawHud(ctx, state);
    drawTitle(ctx, state);
  } else {
    drawHud(ctx, state);
    if (state.mapOpen) drawFullMap(ctx, state);
    if (state.mode === 'pause') drawPause(ctx, state);
    if (state.mode === 'done') drawCompletion(ctx, state);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Exposed for headless playtests and curious cartographers.
window.TIDELINE = {
  get state() { return state; },
  restart,
  startGame,
};
