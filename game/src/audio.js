// WebAudio synthesis: wind, water, bells and UI chimes. No audio files.
// The context is created only after the first user gesture.

let ctx = null;
let master = null;
let windGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startWind();
  return ctx;
}

function startWind() {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 480;
  filter.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0.05;
  src.connect(filter).connect(windGain).connect(master);
  src.start();
}

export function setWindLevel(level) {
  if (!ctx || !windGain) return;
  windGain.gain.setTargetAtTime(0.03 + level * 0.16, ctx.currentTime, 0.25);
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playChime(kind) {
  if (!ctx || muted) return;
  if (kind === 'fragment') { tone(880, 0.35, 'triangle', 0.14); tone(1318, 0.45, 'triangle', 0.1, 0.09); }
  else if (kind === 'token') { tone(1568, 0.18, 'square', 0.05); tone(2093, 0.28, 'square', 0.04, 0.06); }
  else if (kind === 'quest') { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.13, i * 0.11)); }
  else if (kind === 'discover') { tone(392, 0.7, 'sine', 0.16); tone(587, 0.8, 'sine', 0.12, 0.14); }
  else if (kind === 'beacon') { tone(196, 1.4, 'sine', 0.22); tone(294, 1.2, 'sine', 0.14, 0.05); }
  else if (kind === 'talk') { tone(660, 0.12, 'triangle', 0.07); }
  else if (kind === 'mount') { tone(330, 0.3, 'triangle', 0.1, 0, 494); }
  else if (kind === 'ping') { tone(1175, 0.6, 'sine', 0.1, 0, 880); }
  else if (kind === 'repair') { tone(147, 1.6, 'sawtooth', 0.06, 0, 220); tone(392, 1.2, 'sine', 0.14, 0.3); }
  else if (kind === 'blocked') { tone(185, 0.25, 'square', 0.06); }
  else if (kind === 'complete') { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.9, 'triangle', 0.13, i * 0.14)); }
  else tone(740, 0.15, 'triangle', 0.08);
}

export function playStep(wading) {
  if (!ctx || muted) return;
  tone(wading ? 240 : 150, 0.07, 'sine', 0.025, 0, wading ? 160 : 95);
}
