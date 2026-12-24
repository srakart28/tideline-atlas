// World rendering: terrain, water, roads, props, landmarks, people, cart,
// weather and day tint. All vector-drawn on one canvas; no image assets.

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, ROUTE, SPURS, CHANNELS,
  LANDMARKS, NPCS, BEACONS, CHECKPOINTS, regionAt,
} from './config.js';
import { hash2, clamp, dist } from './random.js';
import { groundShade, rainAt, dayTint } from './world.js';
import { npcPosition } from './state.js';
import { objectiveTarget } from './quests.js';

export const INK = '#17262e';
export const PAPER = '#f6ecd8';
export const BRASS = '#d9a441';
export const TEAL = '#147d74';

export function worldToScreen(state, x, y) {
  const z = state.camera.zoom;
  return {
    x: (x - state.camera.x) * z + VIEW_W / 2,
    y: (y - state.camera.y) * z + VIEW_H / 2,
  };
}

export function screenToWorld(state, x, y) {
  const z = state.camera.zoom;
  return {
    x: (x - VIEW_W / 2) / z + state.camera.x,
    y: (y - VIEW_H / 2) / z + state.camera.y,
  };
}

function viewBounds(state) {
  const z = state.camera.zoom;
  const hw = VIEW_W / 2 / z + 160;
  const hh = VIEW_H / 2 / z + 160;
  return {
    x0: state.camera.x - hw, x1: state.camera.x + hw,
    y0: state.camera.y - hh, y1: state.camera.y + hh,
  };
}

export function drawWorld(ctx, state) {
  const b = viewBounds(state);
  drawGround(ctx, state, b);
  drawChannels(ctx, state);
  drawRoads(ctx, state);
  drawCollectibles(ctx, state, b);
  drawBeaconsAndCheckpoints(ctx, state);
  drawProps(ctx, state, b);
  drawLandmarks(ctx, state, b);
  drawNpcs(ctx, state);
  drawCartAndPlayer(ctx, state);
  drawBirds(ctx, state);
  drawWeather(ctx, state);
  drawDayTint(ctx, state);
  drawVignette(ctx);
}

function drawGround(ctx, state, b) {
  const cell = 90;
  const x0 = Math.max(0, Math.floor(b.x0 / cell) * cell);
  const y0 = Math.max(0, Math.floor(b.y0 / cell) * cell);
  const x1 = Math.min(WORLD_W, b.x1);
  const y1 = Math.min(WORLD_H, b.y1);
  // Base wash so off-world edges never show.
  ctx.fillStyle = '#274b57';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let y = y0; y < y1; y += cell) {
    for (let x = x0; x < x1; x += cell) {
      const s = worldToScreen(state, x, y);
      const size = cell * state.camera.zoom + 1;
      ctx.fillStyle = groundShade(x + 1, y + 1);
      ctx.fillRect(s.x, s.y, size, size);
      // Contour flecks keep big flat regions readable as terrain.
      const h = hash2(x / cell, y / cell);
      if (h > 0.55) {
        ctx.fillStyle = 'rgba(23,38,46,0.10)';
        const fx = s.x + (h * 61) % size;
        const fy = s.y + (h * 97) % size;
        ctx.beginPath();
        ctx.ellipse(fx, fy, 14 * state.camera.zoom, 5 * state.camera.zoom, h * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  drawRegionSeams(ctx, state);
}

function drawRegionSeams(ctx, state) {
  // Dashed chart lines where regions meet — the atlas being drawn, live.
  ctx.save();
  ctx.strokeStyle = 'rgba(246,236,216,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  const seams = [
    [{ x: 1150, y: 0 }, { x: 1150, y: 2400 }],
    [{ x: 0, y: 1150 }, { x: 1150, y: 1150 }],
    [{ x: 1150, y: 1050 }, { x: 2350, y: 1050 }],
    [{ x: 2350, y: 0 }, { x: 2350, y: 1450 }],
    [{ x: 2350, y: 1450 }, { x: 3600, y: 1450 }],
  ];
  for (const [a, c] of seams) {
    const sa = worldToScreen(state, a.x, a.y);
    const sc = worldToScreen(state, c.x, c.y);
    ctx.beginPath();
    ctx.moveTo(sa.x, sa.y);
    ctx.lineTo(sc.x, sc.y);
    ctx.stroke();
  }
  ctx.restore();
}

function strokePolyline(ctx, state, pts, width, style, dash = null) {
  ctx.save();
  ctx.strokeStyle = style;
  ctx.lineWidth = width * state.camera.zoom;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  pts.forEach((p, i) => {
    const s = worldToScreen(state, p.x, p.y);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawChannels(ctx, state) {
  for (const ch of CHANNELS) {
    strokePolyline(ctx, state, ch.pts, ch.width, 'rgba(38,110,140,0.55)');
    strokePolyline(ctx, state, ch.pts, ch.width * 0.62, 'rgba(46,127,160,0.75)');
    strokePolyline(ctx, state, ch.pts, 3, 'rgba(220,245,250,0.5)', [16, 22]);
  }
  // Flooded street glints in the ruins.
  const b = viewBounds(state);
  ctx.save();
  ctx.fillStyle = 'rgba(120,190,215,0.35)';
  for (let y = Math.floor(b.y0 / 180) * 180; y < b.y1; y += 180) {
    for (let x = Math.floor(b.x0 / 180) * 180; x < b.x1; x += 180) {
      if (x < 0 || y < 0 || x > WORLD_W || y > WORLD_H) continue;
      if (regionAt(x, y).id !== 'ruins') continue;
      if (hash2(x / 180, y / 180) <= 0.45) continue;
      const s = worldToScreen(state, x + 90, y + 90);
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 78 * state.camera.zoom, 34 * state.camera.zoom, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawRoads(ctx, state) {
  // Raised causeway: pale stone ribbon with brass edge ticks.
  strokePolyline(ctx, state, ROUTE, 74, 'rgba(23,38,46,0.28)');
  strokePolyline(ctx, state, ROUTE, 62, '#d8c49a');
  strokePolyline(ctx, state, ROUTE, 50, '#e8d7ae');
  for (const spur of SPURS) {
    strokePolyline(ctx, state, spur, 52, 'rgba(23,38,46,0.22)');
    strokePolyline(ctx, state, spur, 42, '#cdb586');
  }
  strokePolyline(ctx, state, ROUTE, 4, 'rgba(160,90,40,0.85)', [26, 20]);
  // Route stones every ~180px so direction reads at a glance.
  ctx.save();
  ctx.fillStyle = BRASS;
  for (let i = 0; i + 1 < ROUTE.length; i++) {
    const a = ROUTE[i];
    const c = ROUTE[i + 1];
    const len = dist(a.x, a.y, c.x, c.y);
    const steps = Math.floor(len / 180);
    for (let sIdx = 1; sIdx < steps; sIdx++) {
      const t = sIdx / steps;
      const s = worldToScreen(state, a.x + (c.x - a.x) * t, a.y + (c.y - a.y) * t);
      if (s.x < -20 || s.x > VIEW_W + 20 || s.y < -20 || s.y > VIEW_H + 20) continue;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5 * state.camera.zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCollectibles(ctx, state, b) {
  const t = state.time;
  for (const f of state.fragments) {
    if (f.taken || f.x < b.x0 || f.x > b.x1 || f.y < b.y0 || f.y > b.y1) continue;
    const s = worldToScreen(state, f.x, f.y + Math.sin(t * 2.4 + f.id) * 4);
    const z = state.camera.zoom;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.sin(t * 1.7 + f.id) * 0.18);
    ctx.fillStyle = 'rgba(217,164,65,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, 30 * z, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAPER;
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.rect(-16 * z, -20 * z, 32 * z, 40 * z); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10 * z, 8 * z);
    ctx.quadraticCurveTo(0, -10 * z, 10 * z, 4 * z);
    ctx.stroke();
    ctx.fillStyle = '#b84a6e';
    ctx.beginPath(); ctx.arc(6 * z, -10 * z, 4 * z, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const tok of state.tokens) {
    if (tok.taken || tok.x < b.x0 || tok.x > b.x1 || tok.y < b.y0 || tok.y > b.y1) continue;
    const s = worldToScreen(state, tok.x, tok.y + Math.sin(t * 3 + tok.id * 1.3) * 3);
    const z = state.camera.zoom;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = BRASS;
    ctx.strokeStyle = '#8a5f14';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 13 * z, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a5f14';
    ctx.font = `bold ${15 * z}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('T', 0, 1);
    ctx.restore();
  }
}

function drawBeaconsAndCheckpoints(ctx, state) {
  const quest = state.questIndex;
  for (const b of BEACONS) {
    const s = worldToScreen(state, b.x, b.y);
    if (s.x < -80 || s.x > VIEW_W + 80 || s.y < -80 || s.y > VIEW_H + 80) continue;
    const lit = state.beaconsLit[b.id];
    const z = state.camera.zoom;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = '#4a4038';
    ctx.beginPath();
    ctx.moveTo(-16 * z, 26 * z); ctx.lineTo(16 * z, 26 * z);
    ctx.lineTo(9 * z, -22 * z); ctx.lineTo(-9 * z, -22 * z);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = lit ? '#ffb84a' : '#6b5a44';
    ctx.beginPath(); ctx.arc(0, -30 * z, 12 * z, 0, Math.PI * 2); ctx.fill();
    if (lit) {
      const flick = 1 + Math.sin(state.time * 11 + b.x) * 0.16;
      ctx.fillStyle = 'rgba(255,150,50,0.85)';
      ctx.beginPath();
      ctx.moveTo(-9 * z, -30 * z);
      ctx.quadraticCurveTo(0, -66 * z * flick, 9 * z, -30 * z);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,90,0.28)';
      ctx.beginPath(); ctx.arc(0, -34 * z, 44 * z, 0, Math.PI * 2); ctx.fill();
    }
    if (quest === 3) labelPill(ctx, 0, -84 * z, b.name + (lit ? ' ✓' : ''), lit ? '#7a4a10' : INK, 13);
    ctx.restore();
  }
  if (quest === 6) {
    CHECKPOINTS.forEach((cp, i) => {
      const s = worldToScreen(state, cp.x, cp.y);
      if (s.x < -120 || s.x > VIEW_W + 120 || s.y < -120 || s.y > VIEW_H + 120) return;
      const z = state.camera.zoom;
      const active = i === state.checkpointIndex;
      const done = i < state.checkpointIndex;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.strokeStyle = done ? '#2e9e6b' : active ? '#ffb84a' : 'rgba(246,236,216,0.7)';
      ctx.lineWidth = active ? 6 : 3;
      ctx.setLineDash(active ? [] : [10, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, (active ? 78 + Math.sin(state.time * 4) * 8 : 64) * z, 0, Math.PI * 2);
      ctx.stroke();
      labelPill(ctx, 0, 122 * z, cp.name + (done ? ' ✓' : ''), INK, 13);
      ctx.restore();
    });
  }
}

export function labelPill(ctx, x, y, text, ink = INK, size = 14, fill = 'rgba(246,236,216,0.94)') {
  ctx.save();
  ctx.font = `bold ${size}px Georgia, serif`;
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(23,38,46,0.55)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x - w / 2, y - size * 0.85, w, size * 1.7, size * 0.8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
  return w;
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawProps(ctx, state, b) {
  const z = state.camera.zoom;
  for (const p of state.props) {
    if (p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1) continue;
    const s = worldToScreen(state, p.x, p.y);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(z * p.scale, z * p.scale);
    drawProp(ctx, p, state.time);
    ctx.restore();
  }
}

function drawProp(ctx, p, t) {
  const sway = Math.sin(t * 1.6 + p.seed * 9) * 2;
  ctx.fillStyle = 'rgba(23,38,46,0.18)';
  ctx.beginPath(); ctx.ellipse(4, 4, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  switch (p.kind) {
    case 'mangrove': {
      ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(0, 6);
        ctx.quadraticCurveTo(i * 9, -8, i * 13, 8); ctx.stroke();
      }
      ctx.fillStyle = '#1f7a5c';
      ctx.beginPath(); ctx.arc(sway, -30, 27, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a9a72';
      ctx.beginPath(); ctx.arc(sway - 12, -40, 17, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sway + 14, -42, 15, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'reed': {
      ctx.strokeStyle = '#3f9a6e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * 5, 8);
        ctx.quadraticCurveTo(i * 5 + sway, -16, i * 7 + sway * 1.6, -34 - Math.abs(i) * -3);
        ctx.stroke();
      }
      break;
    }
    case 'rootarch': {
      ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 8, 26, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#2a8571';
      ctx.beginPath(); ctx.arc(-20, -16, 12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(20, -16, 12, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'crystal': {
      const cols = ['#f6e8ee', '#e58ca8', '#ffffff'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = cols[i];
        ctx.strokeStyle = 'rgba(160,90,120,0.6)'; ctx.lineWidth = 1.5;
        const bx = (i - 1) * 13;
        const h = 34 - Math.abs(i - 1) * 10;
        ctx.beginPath();
        ctx.moveTo(bx - 8, 8); ctx.lineTo(bx, -h); ctx.lineTo(bx + 8, 8);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      break;
    }
    case 'saltmound': {
      ctx.fillStyle = '#fbf3e8';
      ctx.beginPath(); ctx.ellipse(0, 2, 30, 13, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#e8b7c8';
      ctx.beginPath(); ctx.ellipse(6, -4, 15, 7, 0, Math.PI, 0); ctx.fill();
      break;
    }
    case 'brinepool': {
      ctx.fillStyle = 'rgba(229,140,168,0.75)';
      ctx.beginPath(); ctx.ellipse(0, 2, 34, 14, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(-6, 0, 16, 6, 0.15, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'basalt': {
      ctx.fillStyle = '#232120';
      for (let i = 0; i < 3; i++) {
        const bx = (i - 1) * 14;
        const h = 46 - Math.abs(i - 1) * 14 + p.seed * 10;
        ctx.fillRect(bx - 7, -h, 14, h + 8);
        ctx.fillStyle = '#3d3835';
        ctx.fillRect(bx - 7, -h, 5, h + 8);
        ctx.fillStyle = '#232120';
      }
      break;
    }
    case 'ember': {
      ctx.fillStyle = '#2a2726';
      ctx.beginPath(); ctx.ellipse(0, 2, 26, 11, 0, 0, Math.PI * 2); ctx.fill();
      const glow = 0.6 + Math.sin(t * 3 + p.seed * 8) * 0.4;
      ctx.fillStyle = `rgba(255,110,40,${0.75 * glow})`;
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 5, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,190,80,${0.8 * glow})`;
      ctx.beginPath(); ctx.ellipse(-3, -1, 6, 2.5, 0.2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'obsidian': {
      ctx.fillStyle = '#15181c';
      ctx.beginPath();
      ctx.moveTo(-18, 8); ctx.lineTo(-4, -26); ctx.lineTo(12, -12); ctx.lineTo(20, 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(180,220,240,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-4, -26); ctx.lineTo(4, 6); ctx.stroke();
      break;
    }
    case 'dunegrass': {
      ctx.strokeStyle = '#a8742c'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * 4, 8);
        ctx.quadraticCurveTo(i * 4 + sway * 2, -12, i * 8 + sway * 3, -26);
        ctx.stroke();
      }
      break;
    }
    case 'dune': {
      ctx.strokeStyle = 'rgba(150,95,35,0.65)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 16, 38, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,225,170,0.8)';
      ctx.beginPath(); ctx.arc(0, 12, 38, Math.PI * 1.2, Math.PI * 1.7); ctx.stroke();
      break;
    }
    case 'shell': {
      ctx.fillStyle = '#f2e2c8';
      ctx.beginPath(); ctx.arc(0, 2, 13, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#c98a5a'; ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(i * 6, -9); ctx.stroke();
      }
      break;
    }
    case 'driftwood': {
      ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-26, 6); ctx.quadraticCurveTo(0, -6, 28, 2); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(18, -16); ctx.stroke();
      break;
    }
    case 'pillar': {
      ctx.fillStyle = '#9db4bd';
      ctx.fillRect(-9, -44, 18, 52);
      ctx.fillStyle = '#7d97a3';
      ctx.fillRect(-13, -52, 26, 10);
      ctx.fillRect(-13, 4, 26, 8);
      ctx.strokeStyle = 'rgba(46,111,146,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(9, -8); ctx.stroke();
      break;
    }
    case 'arch': {
      ctx.strokeStyle = '#8aa6b2'; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(0, 10, 30, Math.PI, 0); ctx.stroke();
      ctx.strokeStyle = '#6d8a97'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 10, 30, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
      break;
    }
    case 'rubble': {
      ctx.fillStyle = '#7d97a3';
      ctx.fillRect(-20, -4, 18, 12);
      ctx.fillRect(-2, -12, 20, 14);
      ctx.fillStyle = '#9db4bd';
      ctx.fillRect(6, -20, 13, 11);
      break;
    }
    case 'statue': {
      ctx.fillStyle = '#8aa6b2';
      ctx.fillRect(-10, 0, 20, 10);
      ctx.beginPath(); ctx.arc(0, -26, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-7, -18, 14, 20);
      ctx.fillStyle = 'rgba(46,111,146,0.75)';
      ctx.fillRect(-7, -6, 14, 4);
      break;
    }
    default: {
      ctx.fillStyle = '#888';
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawLandmarks(ctx, state, b) {
  const sorted = [...LANDMARKS].sort((a, c) => a.y - c.y);
  for (const lm of sorted) {
    if (lm.x < b.x0 - 80 || lm.x > b.x1 + 80 || lm.y < b.y0 - 80 || lm.y > b.y1 + 80) continue;
    const s = worldToScreen(state, lm.x, lm.y);
    const z = state.camera.zoom;
    const found = state.discovered[lm.id];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(z, z);
    ctx.fillStyle = 'rgba(23,38,46,0.22)';
    ctx.beginPath(); ctx.ellipse(8, 34, 74, 18, 0, 0, Math.PI * 2); ctx.fill();
    drawLandmarkArt(ctx, lm, state);
    ctx.restore();
    // Name label above the art, in screen space so it stays crisp.
    const labelY = s.y - (lm.kind === 'tidegate' ? 168 : 128) * z;
    labelPill(ctx, s.x, labelY, (found ? '◆ ' : '◇ ') + lm.name, INK, 16);
  }
}

function drawLandmarkArt(ctx, lm, state) {
  const t = state.time;
  switch (lm.kind) {
    case 'tidegate': {
      // The iconic broken arch: two stone towers, cracked lintel, crank wheel.
      ctx.fillStyle = '#7d97a3';
      ctx.fillRect(-104, -128, 44, 162);
      ctx.fillRect(60, -128, 44, 162);
      ctx.fillStyle = '#637f8c';
      ctx.fillRect(-104, -128, 14, 162);
      ctx.fillRect(90, -128, 14, 162);
      ctx.fillStyle = '#8aa6b2';
      ctx.beginPath();
      ctx.moveTo(-116, -128); ctx.lineTo(-6, -158); ctx.lineTo(4, -122);
      ctx.lineTo(-70, -104); ctx.lineTo(-116, -104);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(116, -128); ctx.lineTo(30, -150); ctx.lineTo(18, -118);
      ctx.lineTo(70, -104); ctx.lineTo(116, -104);
      ctx.closePath(); ctx.fill();
      // Fallen lintel chunk in the channel.
      ctx.fillStyle = '#6d8a97';
      ctx.save(); ctx.translate(2, 22); ctx.rotate(0.28);
      ctx.fillRect(-34, -12, 68, 24); ctx.restore();
      // Water pouring through the gap.
      ctx.fillStyle = 'rgba(120,200,225,0.55)';
      const wob = Math.sin(t * 3) * 4;
      ctx.beginPath();
      ctx.moveTo(-58, -100); ctx.lineTo(58, -100);
      ctx.lineTo(44 + wob, 34); ctx.lineTo(-44 - wob, 34);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(235,250,255,0.85)'; ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 20, -96);
        ctx.quadraticCurveTo(i * 20 + wob, -30, i * 16, 30);
        ctx.stroke();
      }
      // Crank wheel at the base — turns once repaired.
      ctx.save();
      ctx.translate(0, 62);
      ctx.rotate(state.tidegateTurned ? t * 0.7 : 0.4);
      ctx.strokeStyle = BRASS; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#4a3423';
      ctx.fillRect(-6, 30, 12, 34);
      break;
    }
    case 'spire': {
      ctx.fillStyle = '#fbf3e8';
      ctx.beginPath();
      ctx.moveTo(-38, 34); ctx.lineTo(0, -132); ctx.lineTo(38, 34);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e58ca8';
      ctx.beginPath();
      ctx.moveTo(0, -132); ctx.lineTo(38, 34); ctx.lineTo(8, 34);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b84a6e';
      ctx.beginPath(); ctx.arc(0, -138, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillRect(-9, -52, 18, 30);
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(-6, -48, 12, 10);
      break;
    }
    case 'shrine': {
      ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 13; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 34); ctx.quadraticCurveTo(-6, -30, 0, -78); ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(0, 30);
        ctx.quadraticCurveTo(i * 26, 6, i * 38, 34); ctx.stroke();
      }
      ctx.fillStyle = '#1f7a5c';
      ctx.beginPath(); ctx.arc(0, -104, 58, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a9a72';
      ctx.beginPath(); ctx.arc(-38, -84, 36, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(40, -88, 34, 0, Math.PI * 2); ctx.fill();
      // Tide bell hanging in the roots.
      ctx.fillStyle = BRASS;
      ctx.beginPath();
      ctx.moveTo(-13, -34); ctx.lineTo(13, -34); ctx.lineTo(17, -8); ctx.lineTo(-17, -8);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'reeds': {
      ctx.strokeStyle = '#3f9a6e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (let i = -6; i <= 6; i++) {
        const sway = Math.sin(t * 2 + i) * 6;
        ctx.beginPath(); ctx.moveTo(i * 13, 34);
        ctx.quadraticCurveTo(i * 13 + sway, -30, i * 16 + sway * 1.8, -78 - (6 - Math.abs(i)) * 6);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(27,127,140,0.6)';
      ctx.beginPath(); ctx.ellipse(0, 34, 96, 18, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'market': {
      const stalls = [[-72, '#b84a6e'], [0, '#d9a441'], [72, '#147d74']];
      for (const [ox, col] of stalls) {
        ctx.fillStyle = '#6b4a2f';
        ctx.fillRect(ox - 34, -6, 8, 42);
        ctx.fillRect(ox + 26, -6, 8, 42);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(ox - 46, -8); ctx.lineTo(ox, -52); ctx.lineTo(ox + 46, -8);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(246,236,216,0.9)';
        ctx.beginPath();
        ctx.moveTo(ox - 16, -26); ctx.lineTo(ox, -52); ctx.lineTo(ox + 16, -26);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8a5f3a';
        ctx.fillRect(ox - 32, 12, 64, 16);
        ctx.fillStyle = '#e58ca8';
        ctx.beginPath(); ctx.arc(ox - 14, 8, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7fc46e';
        ctx.beginPath(); ctx.arc(ox + 10, 8, 8, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'ford': {
      ctx.fillStyle = 'rgba(122,45,29,0.8)';
      ctx.beginPath(); ctx.ellipse(0, 14, 104, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#15181c';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.ellipse(i * 30, 10 + (i % 2) * 12, 17, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#232120';
      ctx.fillRect(-92, -84, 20, 96);
      ctx.fillRect(72, -64, 20, 76);
      break;
    }
    case 'observatory': {
      // Whale-keel ribs arcing over a brass sight ring.
      ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const ox = (i - 2) * 30;
        const h = 96 - Math.abs(i - 2) * 16;
        ctx.beginPath();
        ctx.moveTo(ox - 24, 34);
        ctx.quadraticCurveTo(ox, -h, ox + 24, 34);
        ctx.stroke();
      }
      ctx.strokeStyle = BRASS; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, -64, 30, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-30, -64); ctx.lineTo(30, -64); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -94); ctx.lineTo(0, -34); ctx.stroke();
      ctx.fillStyle = '#3a6ea8';
      ctx.beginPath(); ctx.arc(0, -64, 7, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bell': {
      ctx.fillStyle = '#3d3835';
      ctx.fillRect(-34, -118, 68, 152);
      ctx.fillStyle = '#2a2726';
      ctx.fillRect(-34, -118, 20, 152);
      ctx.fillStyle = '#b84a3a';
      ctx.beginPath();
      ctx.moveTo(-46, -118); ctx.lineTo(0, -156); ctx.lineTo(46, -118);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#17141a';
      ctx.beginPath(); ctx.arc(0, -84, 24, Math.PI, 0); ctx.fill();
      ctx.fillRect(-24, -84, 48, 30);
      ctx.fillStyle = BRASS;
      const swing = Math.sin(t * 1.8) * 5;
      ctx.save(); ctx.translate(swing, -78);
      ctx.beginPath();
      ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.lineTo(20, 28); ctx.lineTo(-20, 28);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(-8, -30, 16, 22);
      break;
    }
    case 'yard': {
      ctx.fillStyle = '#8a5f3a';
      ctx.fillRect(-84, -44, 168, 78);
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(-84, -44, 168, 14);
      ctx.fillStyle = '#c97b2d';
      ctx.beginPath();
      ctx.moveTo(-96, -44); ctx.lineTo(0, -92); ctx.lineTo(96, -44);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillRect(-26, -18, 52, 52);
      // A spare sail on a mast beside the shed.
      ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(104, 34); ctx.lineTo(104, -96); ctx.stroke();
      ctx.fillStyle = PAPER;
      ctx.beginPath();
      ctx.moveTo(104, -96);
      ctx.quadraticCurveTo(150, -50, 104, -6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = BRASS; ctx.lineWidth = 3; ctx.stroke();
      break;
    }
    case 'lighthouse': {
      ctx.fillStyle = '#f2e2c8';
      ctx.beginPath();
      ctx.moveTo(-30, 34); ctx.lineTo(-20, -118); ctx.lineTo(20, -118); ctx.lineTo(30, 34);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b84a3a';
      ctx.beginPath();
      ctx.moveTo(-26, -28); ctx.lineTo(26, -28); ctx.lineTo(24, -62); ctx.lineTo(-24, -62);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillRect(-22, -140, 44, 24);
      const beam = 0.35 + Math.sin(t * 0.9) * 0.2;
      ctx.fillStyle = `rgba(255,220,130,${beam})`;
      ctx.beginPath();
      ctx.moveTo(0, -128); ctx.lineTo(190, -168); ctx.lineTo(190, -88);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(0, -128, 12, 0, Math.PI * 2); ctx.fill();
      // Gullwing stone sails.
      ctx.fillStyle = '#d8c49a';
      ctx.beginPath();
      ctx.moveTo(-30, 34); ctx.quadraticCurveTo(-96, -30, -104, -96);
      ctx.quadraticCurveTo(-56, -40, -24, -6);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'causeway': {
      ctx.fillStyle = 'rgba(120,200,225,0.65)';
      ctx.beginPath(); ctx.ellipse(0, 16, 118, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 16, 40 + i * 30, 12 + i * 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#9db4bd';
      ctx.fillRect(-104, -56, 16, 72);
      ctx.fillRect(88, -56, 16, 72);
      ctx.fillStyle = BRASS;
      ctx.beginPath(); ctx.arc(-96, -64, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(96, -64, 9, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'library': {
      ctx.fillStyle = '#7d97a3';
      ctx.fillRect(-88, -84, 176, 118);
      ctx.fillStyle = '#637f8c';
      ctx.beginPath();
      ctx.moveTo(-100, -84); ctx.lineTo(0, -128); ctx.lineTo(100, -84);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9db4bd';
      for (let i = -3; i <= 3; i++) ctx.fillRect(i * 24 - 6, -72, 12, 82);
      ctx.fillStyle = 'rgba(46,127,160,0.8)';
      ctx.fillRect(-88, -6, 176, 40);
      ctx.strokeStyle = 'rgba(220,245,250,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-88, -6);
      for (let x = -88; x <= 88; x += 22) ctx.lineTo(x, -6 + Math.sin(t * 2.4 + x * 0.08) * 3);
      ctx.stroke();
      ctx.fillStyle = '#b84a6e';
      ctx.fillRect(-14, -58, 28, 36);
      ctx.fillStyle = PAPER;
      ctx.fillRect(-11, -54, 22, 28);
      break;
    }
    case 'watch': {
      ctx.fillStyle = '#6d8a97';
      ctx.fillRect(-26, -108, 52, 142);
      ctx.fillStyle = '#526f7e';
      ctx.fillRect(-26, -108, 16, 142);
      ctx.fillStyle = '#4a5a8c';
      ctx.beginPath();
      ctx.moveTo(-40, -108); ctx.lineTo(0, -148); ctx.lineTo(40, -108);
      ctx.closePath(); ctx.fill();
      // Weather vane + rain drum.
      ctx.strokeStyle = BRASS; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -148); ctx.lineTo(0, -172); ctx.stroke();
      ctx.fillStyle = BRASS;
      const va = Math.sin(t * 0.7) * 0.6;
      ctx.save(); ctx.translate(0, -172); ctx.rotate(va);
      ctx.beginPath();
      ctx.moveTo(-26, 0); ctx.lineTo(18, -7); ctx.lineTo(30, 0); ctx.lineTo(18, 7);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(-10, -88, 20, 24);
      ctx.fillRect(-10, -44, 20, 24);
      break;
    }
    case 'cairn': {
      const stones = [
        [64, 16, '#637f8c'], [52, 14, '#7d97a3'], [42, 13, '#8aa6b2'],
        [32, 12, '#9db4bd'], [22, 11, '#b8ccd4'],
      ];
      let y = 34;
      for (const [w, h, col] of stones) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.ellipse(0, y - h / 2, w / 2 + 14, h, 0, 0, Math.PI * 2); ctx.fill();
        y -= h * 1.55;
      }
      // Planted chart flag.
      ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, y + 8); ctx.lineTo(0, y - 52); ctx.stroke();
      ctx.fillStyle = '#b84a6e';
      const flap = Math.sin(t * 5) * 5;
      ctx.beginPath();
      ctx.moveTo(0, y - 52);
      ctx.quadraticCurveTo(26, y - 46 + flap, 48, y - 38 + flap);
      ctx.quadraticCurveTo(24, y - 32, 0, y - 28);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = PAPER;
      ctx.beginPath(); ctx.arc(16, y - 40 + flap * 0.5, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = '#888';
      ctx.fillRect(-30, -60, 60, 94);
    }
  }
}

export function drawPerson(ctx, opts) {
  // opts: x,y screen, scale, coat, hat, angle, walkPhase, seated, label
  const { x, y, scale = 1, coat, hat, angle = 0, walkPhase = 0, seated = false } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(23,38,46,0.25)';
  ctx.beginPath(); ctx.ellipse(3, 4, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  const bob = seated ? 0 : Math.abs(Math.sin(walkPhase)) * 3;
  const legSwing = seated ? 0 : Math.sin(walkPhase) * 11;
  ctx.strokeStyle = '#2d3757';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  if (seated) {
    ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(14, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -16); ctx.lineTo(20, -4); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-4, -20 - bob); ctx.lineTo(-4 + legSwing, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5, -20 - bob); ctx.lineTo(5 - legSwing, 0); ctx.stroke();
  }
  // Coat: a flared trapezoid so the silhouette reads at thumbnail size.
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-15, -14 - bob);
  ctx.lineTo(-10, -52 - bob);
  ctx.quadraticCurveTo(0, -60 - bob, 11, -52 - bob);
  ctx.lineTo(16, -14 - bob);
  ctx.quadraticCurveTo(0, -8 - bob, -15, -14 - bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(23,38,46,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Belt + brass buckle.
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(-13, -30 - bob, 27, 6);
  ctx.fillStyle = BRASS;
  ctx.fillRect(-4, -30 - bob, 8, 6);
  // Arm toward facing.
  const ax = Math.cos(angle) * 18;
  const ay = Math.sin(angle) * 8;
  ctx.strokeStyle = coat;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(8, -46 - bob);
  ctx.lineTo(8 + ax, -32 - bob + ay);
  ctx.stroke();
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath(); ctx.arc(8 + ax, -32 - bob + ay, 5.5, 0, Math.PI * 2); ctx.fill();
  // Head + hat.
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath(); ctx.arc(0, -66 - bob, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.ellipse(0, -76 - bob, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-12, -76 - bob);
  ctx.quadraticCurveTo(0, -96 - bob, 12, -76 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = BRASS;
  ctx.fillRect(-12, -79 - bob, 24, 4);
  ctx.restore();
}

function drawNpcs(ctx, state) {
  for (const npc of NPCS) {
    const pos = npcPosition(npc);
    const s = worldToScreen(state, pos.x, pos.y);
    if (s.x < -90 || s.x > VIEW_W + 90 || s.y < -120 || s.y > VIEW_H + 60) continue;
    const z = state.camera.zoom;
    const bob = Math.sin(state.time * 2 + pos.x * 0.01) * 0.04;
    drawPerson(ctx, {
      x: s.x, y: s.y, scale: z * (1.05 + bob),
      coat: npc.coat, hat: npc.hat, angle: Math.PI * 0.75, walkPhase: 0,
    });
    labelPill(ctx, s.x, s.y - 112 * z, npc.name + ' · ' + npc.role, INK, 14,
      'rgba(255,243,214,0.96)');
    // Quest giver marker.
    const questNpc = [0, 2, 4, 8].includes(state.questIndex);
    if (questNpc && objectiveTarget(state).label.startsWith(npc.name)) {
      const bounce = Math.sin(state.time * 4) * 5;
      ctx.save();
      ctx.fillStyle = '#ffb84a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 148 * z + bounce, 13, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = 'bold 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', s.x, s.y - 147 * z + bounce);
      ctx.restore();
    }
  }
}

export function drawWindCart(ctx, state, x, y, angle, scale, sailAmount) {
  const t = state.time;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(23,38,46,0.28)';
  ctx.beginPath(); ctx.ellipse(6, 16, 62, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(angle);
  // Hull.
  ctx.fillStyle = '#8a5f3a';
  ctx.beginPath();
  ctx.moveTo(-52, -20); ctx.lineTo(38, -20);
  ctx.quadraticCurveTo(62, 0, 38, 20);
  ctx.lineTo(-52, 20);
  ctx.quadraticCurveTo(-64, 0, -52, -20);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#a8742c';
  ctx.fillRect(-46, -14, 78, 28);
  ctx.strokeStyle = 'rgba(90,61,34,0.7)'; ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(-46, i * 9); ctx.lineTo(32, i * 9); ctx.stroke();
  }
  // Wheels with spokes, spin by speed.
  const spin = t * (2 + sailAmount * 14);
  for (const wy of [-30, 30]) {
    ctx.save();
    ctx.translate(-24, wy);
    ctx.fillStyle = '#4a3423';
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = BRASS; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = spin + (i / 4) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle = '#4a3423';
  ctx.beginPath(); ctx.arc(44, 0, 11, 0, Math.PI * 2); ctx.fill();
  // Mast + billowing sail (drawn upright relative to cart heading).
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const billow = 14 + sailAmount * 30 + Math.sin(t * 3.2) * 4;
  ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-6, -118); ctx.stroke();
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(-6, -118);
  ctx.quadraticCurveTo(38 + billow, -84, 30, -18);
  ctx.quadraticCurveTo(8, -34, -6, -18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 3; ctx.stroke();
  // Teal chart stripe + compass rose on the sail.
  ctx.strokeStyle = TEAL; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-2, -100);
  ctx.quadraticCurveTo(30 + billow * 0.8, -74, 24, -30);
  ctx.stroke();
  ctx.fillStyle = '#b84a6e';
  ctx.save();
  ctx.translate(14 + billow * 0.45, -66);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(4, 0); ctx.lineTo(-4, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Pennant.
  ctx.fillStyle = '#b84a6e';
  const flap = Math.sin(t * 7) * 4;
  ctx.beginPath();
  ctx.moveTo(-6, -118);
  ctx.quadraticCurveTo(16, -124 + flap, 34, -114 + flap);
  ctx.quadraticCurveTo(14, -108, -6, -106);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCartAndPlayer(ctx, state) {
  const z = state.camera.zoom;
  const p = state.player;
  const cart = state.cart;
  // Dust / wake trail.
  for (const d of cart.dust) {
    const s = worldToScreen(state, d.x, d.y);
    const a = clamp(d.life / d.max, 0, 1);
    ctx.fillStyle = d.water
      ? `rgba(220,245,250,${0.55 * a})`
      : `rgba(232,215,174,${0.5 * a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, (10 + (1 - a) * 22) * z, 0, Math.PI * 2);
    ctx.fill();
  }
  const cs = worldToScreen(state, cart.x, cart.y);
  const ps = worldToScreen(state, p.x, p.y);
  if (cart.mounted) {
    drawWindCart(ctx, state, cs.x, cs.y, cart.angle, z * 1.12, Math.max(0.25, cart.sail));
    drawPerson(ctx, {
      x: cs.x - 22 * z, y: cs.y - 8 * z, scale: z * 1.18,
      coat: TEAL, hat: '#0f4f4a', angle: cart.angle, seated: true,
    });
    drawAstrolabe(ctx, cs.x - 22 * z, cs.y - 58 * z, z, state.time);
  } else {
    drawWindCart(ctx, state, cs.x, cs.y, cart.angle, z * 1.12, 0.18);
    labelPill(ctx, cs.x, cs.y - 150 * z, 'Wind-cart', INK, 14);
    drawPerson(ctx, {
      x: ps.x, y: ps.y, scale: z * 1.32,
      coat: TEAL, hat: '#0f4f4a', angle: p.angle,
      walkPhase: p.moving ? p.walkPhase : 0,
    });
    drawAstrolabe(ctx, ps.x + 26 * z, ps.y - 62 * z, z, state.time);
    drawMapTube(ctx, ps.x - 24 * z, ps.y - 66 * z, z);
  }
  // Quest direction arrow at the player's feet.
  const target = objectiveTarget(state);
  const ang = Math.atan2(target.y - p.y, target.x - p.x);
  const ax = ps.x + Math.cos(ang) * 62 * z;
  const ay = ps.y + Math.sin(ang) * 62 * z;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.fillStyle = '#ffb84a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-10, -9); ctx.lineTo(-4, 0); ctx.lineTo(-10, 9);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  if (state.ping) {
    const remain = state.ping.until - state.time;
    const r = (2.2 - remain) * 160;
    ctx.strokeStyle = `rgba(255,184,74,${clamp(remain / 2.2, 0, 1)})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(ps.x, ps.y - 30 * z, r, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawAstrolabe(ctx, x, y, z, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.rotate(t * 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#b84a6e';
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMapTube(ctx, x, y, z) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  ctx.rotate(0.5);
  ctx.fillStyle = '#8a5f3a';
  roundRect(ctx, -7, -26, 14, 52, 7);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.beginPath(); ctx.ellipse(0, -26, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = BRASS;
  ctx.fillRect(-7, -4, 14, 6);
  ctx.restore();
}

function drawBirds(ctx, state) {
  ctx.save();
  ctx.strokeStyle = 'rgba(23,38,46,0.75)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const b of state.birds) {
    const s = worldToScreen(state, b.x, b.y);
    if (s.x < -40 || s.x > VIEW_W + 40 || s.y < -40 || s.y > VIEW_H + 40) continue;
    const flap = Math.sin(b.flap) * b.size * 0.55;
    ctx.beginPath();
    ctx.moveTo(s.x - b.size, s.y - flap);
    ctx.quadraticCurveTo(s.x - b.size * 0.3, s.y + 2, s.x, s.y);
    ctx.quadraticCurveTo(s.x + b.size * 0.3, s.y + 2, s.x + b.size, s.y - flap);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWeather(ctx, state) {
  const p = state.player;
  const rain = rainAt(p.x, p.y, state.time);
  if (rain < 0.04) return;
  ctx.save();
  ctx.fillStyle = `rgba(70,95,120,${rain * 0.22})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = `rgba(210,235,250,${0.25 + rain * 0.5})`;
  ctx.lineWidth = 2;
  const drops = Math.floor(rain * 130);
  for (let i = 0; i < drops; i++) {
    const seed = hash2(i, Math.floor(state.time * 9));
    const x = seed * VIEW_W;
    const y = ((hash2(i, 7) * VIEW_H + state.time * 620) % VIEW_H);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDayTint(ctx, state) {
  const tint = dayTint(state.dayT);
  if (tint.darkness > 0.01) {
    ctx.fillStyle = `rgba(18,28,58,${tint.darkness})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (tint.warmth > 0.05) {
    ctx.fillStyle = `rgba(255,150,70,${tint.warmth * 0.10})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawVignette(ctx) {
  const grad = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.55,
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95,
  );
  grad.addColorStop(0, 'rgba(23,38,46,0)');
  grad.addColorStop(1, 'rgba(23,38,46,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
