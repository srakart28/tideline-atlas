// Full route map overlay + minimap. Both draw the same region partition,
// route spine, landmarks and quest target as the world, at two scales.

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, REGIONS, LANDMARKS, ROUTE, SPURS,
  CHANNELS, regionAt,
} from './config.js';
import { INK, PAPER, BRASS, TEAL, roundRect, labelPill } from './render.js';
import { objectiveTarget } from './quests.js';
import { chartPercent } from './state.js';
import { clamp } from './random.js';

function regionRects() {
  // Rectangles matching regionAt() exactly.
  return [
    { region: REGIONS[0], x: 0, y: 0, w: 1150, h: 1150 },
    { region: REGIONS[1], x: 0, y: 1150, w: 1150, h: 1250 },
    { region: REGIONS[2], x: 1150, y: 0, w: 1200, h: 1050 },
    { region: REGIONS[3], x: 2350, y: 0, w: 1250, h: 1450 },
    { region: REGIONS[4], x: 1150, y: 1050, w: 1200, h: 1350 },
    { region: REGIONS[4], x: 2350, y: 1450, w: 1250, h: 950 },
  ];
}

function drawMapBase(ctx, ox, oy, w, h, state, detailed) {
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;
  const px = (x) => ox + x * sx;
  const py = (y) => oy + y * sy;
  ctx.save();
  roundRect(ctx, ox, oy, w, h, detailed ? 14 : 10);
  ctx.clip();
  for (const r of regionRects()) {
    ctx.fillStyle = r.region.ground;
    ctx.fillRect(px(r.x), py(r.y), r.w * sx + 1, r.h * sy + 1);
  }
  // Water channels.
  ctx.strokeStyle = 'rgba(46,127,160,0.85)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const ch of CHANNELS) {
    ctx.lineWidth = Math.max(3, ch.width * sx * 0.8);
    ctx.beginPath();
    ch.pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(px(p.x), py(p.y));
      else ctx.lineTo(px(p.x), py(p.y));
    });
    ctx.stroke();
  }
  // Spurs then main route.
  ctx.strokeStyle = 'rgba(216,196,154,0.9)';
  for (const spur of SPURS) {
    ctx.lineWidth = detailed ? 5 : 3;
    ctx.beginPath();
    spur.forEach((p, i) => {
      if (i === 0) ctx.moveTo(px(p.x), py(p.y));
      else ctx.lineTo(px(p.x), py(p.y));
    });
    ctx.stroke();
  }
  ctx.strokeStyle = '#e8d7ae';
  ctx.lineWidth = detailed ? 8 : 4;
  ctx.beginPath();
  ROUTE.forEach((p, i) => {
    if (i === 0) ctx.moveTo(px(p.x), py(p.y));
    else ctx.lineTo(px(p.x), py(p.y));
  });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,90,40,0.9)';
  ctx.lineWidth = detailed ? 2.5 : 1.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ROUTE.forEach((p, i) => {
    if (i === 0) ctx.moveTo(px(p.x), py(p.y));
    else ctx.lineTo(px(p.x), py(p.y));
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // Quest route: dashed brass line from player to objective.
  const target = objectiveTarget(state);
  ctx.strokeStyle = '#ffb84a';
  ctx.lineWidth = detailed ? 4 : 2.5;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.moveTo(px(state.player.x), py(state.player.y));
  ctx.lineTo(px(target.x), py(target.y));
  ctx.stroke();
  ctx.setLineDash([]);
  // Region names.
  if (detailed) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const region of REGIONS) {
      const x = px(region.labelAt.x);
      const y = py(region.labelAt.y);
      ctx.font = 'bold 19px Georgia, serif';
      const tw = ctx.measureText(region.name.toUpperCase()).width;
      ctx.fillStyle = 'rgba(246,236,216,0.82)';
      roundRect(ctx, x - tw / 2 - 10, y - 15, tw + 20, 30, 15);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillText(region.name.toUpperCase(), x, y + 1);
    }
  }
  // Landmarks.
  for (const lm of LANDMARKS) {
    const x = px(lm.x);
    const y = py(lm.y);
    const found = state.discovered[lm.id];
    ctx.fillStyle = found ? BRASS : 'rgba(246,236,216,0.85)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const r = detailed ? 8 : 4.5;
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (detailed) {
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const label = lm.name;
      const tw = ctx.measureText(label).width;
      const lx = clamp(x + 12, ox + 6, ox + w - tw - 16);
      ctx.fillStyle = 'rgba(246,236,216,0.88)';
      roundRect(ctx, lx - 4, y - 10, tw + 8, 20, 9);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillText(label, lx, y + 1);
    }
  }
  // Cart marker.
  if (!state.cart.mounted) {
    const x = px(state.cart.x);
    const y = py(state.cart.y);
    ctx.fillStyle = PAPER;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y - (detailed ? 11 : 7));
    ctx.lineTo(x + (detailed ? 9 : 6), y + (detailed ? 8 : 5));
    ctx.lineTo(x - (detailed ? 9 : 6), y + (detailed ? 8 : 5));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Objective star.
  const tx = px(target.x);
  const ty = py(target.y);
  const pulse = 1 + Math.sin(state.time * 4) * 0.18;
  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ffb84a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const R = detailed ? 15 : 10;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? R : R * 0.45;
    const vx = Math.cos(a) * rr;
    const vy = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Player arrow.
  const pxx = px(state.player.x);
  const pyy = py(state.player.y);
  ctx.save();
  ctx.translate(pxx, pyy);
  ctx.rotate(state.player.angle);
  ctx.fillStyle = TEAL;
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 2.5;
  const pr = detailed ? 15 : 10;
  ctx.beginPath();
  ctx.moveTo(pr, 0);
  ctx.lineTo(-pr * 0.7, -pr * 0.62);
  ctx.lineTo(-pr * 0.35, 0);
  ctx.lineTo(-pr * 0.7, pr * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  // Frame.
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = detailed ? 4 : 3;
  roundRect(ctx, ox, oy, w, h, detailed ? 14 : 10);
  ctx.stroke();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 1.6;
  roundRect(ctx, ox + 5, oy + 5, w - 10, h - 10, detailed ? 11 : 8);
  ctx.stroke();
  ctx.restore();
  return { px, py };
}

export function drawMinimap(ctx, state) {
  const w = 264;
  const h = 176;
  const ox = VIEW_W - w - 18;
  const oy = 64;
  ctx.save();
  ctx.fillStyle = 'rgba(23,38,46,0.55)';
  roundRect(ctx, ox - 6, oy - 30, w + 12, h + 42, 14);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROUTE MAP · M', ox + 2, oy - 15);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffb84a';
  ctx.fillText(chartPercent(state) + '% charted', ox + w - 2, oy - 15);
  ctx.restore();
  drawMapBase(ctx, ox, oy, w, h, state, false);
  // North arrow.
  ctx.save();
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(23,38,46,0.65)';
  roundRect(ctx, ox + w - 44, oy + 6, 38, 22, 11);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.fillText('N ↑', ox + w - 25, oy + 18);
  ctx.restore();
}

export function drawFullMap(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(18,30,38,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const panelX = 56;
  const panelY = 34;
  const panelW = VIEW_W - 112;
  const panelH = VIEW_H - 68;
  ctx.fillStyle = PAPER;
  roundRect(ctx, panelX, panelY, panelW, panelH, 18);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 4;
  roundRect(ctx, panelX, panelY, panelW, panelH, 18);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TIDELINE ATLAS — ROUTE MAP', panelX + 26, panelY + 34);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#5a4a32';
  const found = Object.keys(state.discovered).length;
  ctx.fillText(
    '5 regions · 14 landmarks (' + found + ' charted) · ' + chartPercent(state) +
    '% complete · dashed gold = quest route · M / Tab to close',
    panelX + 26, panelY + 64,
  );
  const mapX = panelX + 26;
  const mapY = panelY + 86;
  const mapW = panelW - 52;
  const mapH = panelH - 86 - 58;
  drawMapBase(ctx, mapX, mapY, mapW, mapH, state, true);
  // Legend row.
  const ly = panelY + panelH - 30;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textBaseline = 'middle';
  const items = [
    ['◆', BRASS, 'landmark charted'],
    ['◇', INK, 'landmark rumoured'],
    ['★', '#d98a1d', 'quest objective'],
    ['▲', TEAL, 'you'],
    ['△', INK, 'wind-cart'],
    ['━', '#a05a28', 'chart route'],
  ];
  let lx = panelX + 26;
  for (const [glyph, col, text] of items) {
    ctx.fillStyle = col;
    ctx.textAlign = 'left';
    ctx.fillText(glyph, lx, ly);
    lx += 22;
    ctx.fillStyle = INK;
    ctx.fillText(text, lx, ly);
    lx += ctx.measureText(text).width + 30;
  }
  const target = objectiveTarget(state);
  labelPill(ctx, VIEW_W - 230, panelY + 36, '★ ' + target.label, INK, 15, 'rgba(255,217,138,0.97)');
  ctx.restore();
}

export function regionNameAtPlayer(state) {
  return regionAt(state.player.x, state.player.y).name;
}
