// HUD: quest tracker, compass tape, region banner, dialogue, title,
// pause and completion screens. Drawn over the world every frame.

import {
  VIEW_W, VIEW_H, GAME_TITLE, GAME_TAGLINE, GAME_COUNTS_LINE,
  CONTROLS, npcById, regionAt,
} from './config.js';
import { INK, PAPER, BRASS, TEAL, roundRect, labelPill } from './render.js';
import { drawMinimap } from './map.js';
import { QUESTS, objectiveTarget, objectiveProgress } from './quests.js';
import { chartPercent, nearestInteractable, gradeRun } from './state.js';
import { clamp, dist, compassName, formatDistance } from './random.js';
import { terrainAt } from './world.js';

function panel(ctx, x, y, w, h, fill = 'rgba(23,38,46,0.78)') {
  ctx.save();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.85)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, state) {
  drawCompass(ctx, state);
  drawQuestPanel(ctx, state);
  drawMinimap(ctx, state);
  drawStatusPanel(ctx, state);
  drawControlsHint(ctx, state);
  if (state.regionBanner) drawRegionBanner(ctx, state);
  if (state.toast) drawToast(ctx, state);
  const near = state.mode === 'play' && !state.dialogue ? nearestInteractable(state) : null;
  if (near) labelPill(ctx, VIEW_W / 2, VIEW_H - 118, near.label, INK, 17, 'rgba(255,217,138,0.97)');
  if (state.dialogue) drawDialogue(ctx, state);
}

function drawCompass(ctx, state) {
  const w = 420;
  const x = VIEW_W / 2 - w / 2;
  const y = 14;
  panel(ctx, x, y, w, 40);
  const heading = state.player.angle;
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x + 6, y + 4, w - 12, 32, 10);
  ctx.clip();
  const points = [
    [0, 'E'], [Math.PI / 4, 'SE'], [Math.PI / 2, 'S'], [(3 * Math.PI) / 4, 'SW'],
    [Math.PI, 'W'], [(-3 * Math.PI) / 4, 'NW'], [-Math.PI / 2, 'N'], [-Math.PI / 4, 'NE'],
  ];
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [ang, name] of points) {
    let d = ang - heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) > 1.25) continue;
    const px = VIEW_W / 2 + (d / 1.25) * (w / 2 - 26);
    ctx.fillStyle = name.length === 1 ? '#ffb84a' : PAPER;
    ctx.fillText(name, px, y + 21);
    ctx.fillRect(px - 1, y + 30, 2, 6);
  }
  // Quest marker on the tape.
  const target = objectiveTarget(state);
  const qAng = Math.atan2(target.y - state.player.y, target.x - state.player.x);
  let qd = qAng - heading;
  while (qd > Math.PI) qd -= Math.PI * 2;
  while (qd < -Math.PI) qd += Math.PI * 2;
  const qx = VIEW_W / 2 + clamp(qd / 1.25, -1, 1) * (w / 2 - 26);
  ctx.fillStyle = '#ffb84a';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('★', qx, y + 20);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 8, y + 2);
  ctx.lineTo(VIEW_W / 2 + 8, y + 2);
  ctx.lineTo(VIEW_W / 2, y + 13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawQuestPanel(ctx, state) {
  const quest = QUESTS[state.questIndex];
  const x = 18;
  const y = 14;
  const w = 392;
  const h = quest ? 128 : 92;
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffb84a';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(
    quest ? 'QUEST ' + (state.questIndex + 1) + ' / 9 · ' + quest.title.toUpperCase() : 'ATLAS COMPLETE',
    x + 16, y + 22,
  );
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 17px Georgia, serif';
  if (quest) {
    wrapText(ctx, quest.text, x + 16, y + 48, w - 32, 21, 2);
    const target = objectiveTarget(state);
    const d = dist(state.player.x, state.player.y, target.x, target.y);
    const prog = objectiveProgress(state);
    ctx.font = '14px Georgia, serif';
    ctx.fillStyle = '#cfe3da';
    ctx.fillText(
      '★ ' + target.label + ' · ' + formatDistance(d) + ' ' +
      compassName(Math.atan2(target.y - state.player.y, target.x - state.player.x)) +
      ' · ' + prog.done + '/' + prog.total,
      x + 16, y + h - 20,
    );
  } else {
    ctx.fillText('The Tideline Atlas is finished. Leave a stone.', x + 16, y + 52);
  }
  ctx.restore();
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return lines;
      line = word;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
  return lines + 1;
}

function drawStatusPanel(ctx, state) {
  const x = 18;
  const y = VIEW_H - 128;
  const w = 330;
  const h = 110;
  panel(ctx, x, y, w, h);
  const region = regionAt(state.player.x, state.player.y);
  const ground = terrainAt(state.player.x, state.player.y);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(region.name, x + 16, y + 22);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#cfe3da';
  ctx.fillText(ground.label + (state.cart.mounted ? ' · aboard wind-cart' : ' · on foot'), x + 16, y + 44);
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(
    '◆ ' + chartPercent(state) + '% charted   ▤ ' + state.fragmentsHeld +
    ' fragments   ◉ ' + state.tokenCount + ' brass',
    x + 16, y + 68,
  );
  // Stamina or cart speed bar.
  const bx = x + 16;
  const by = y + 86;
  const bw = w - 32;
  ctx.fillStyle = 'rgba(246,236,216,0.22)';
  roundRect(ctx, bx, by, bw, 11, 6);
  ctx.fill();
  if (state.cart.mounted) {
    const frac = clamp(state.cart.speed / 520, 0, 1);
    ctx.fillStyle = '#ffb84a';
    roundRect(ctx, bx, by, Math.max(11, bw * frac), 11, 6);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText('WIND-CART ' + Math.round(state.cart.speed / 4) + ' km/h', bx + 8, by + 6);
  } else {
    ctx.fillStyle = state.player.stamina > 0.25 ? '#7fc46e' : '#e58ca8';
    roundRect(ctx, bx, by, Math.max(11, bw * state.player.stamina), 11, 6);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText(state.player.wading ? 'WADING' : 'STAMINA · SHIFT TO SPRINT', bx + 8, by + 6);
  }
  ctx.restore();
}

function drawControlsHint(ctx, state) {
  const text = state.cart.mounted
    ? 'WASD sail · E step off · M map · Space ping · N mute'
    : 'WASD walk · Shift sprint · E interact / board cart · M map · Space ping';
  labelPill(ctx, VIEW_W / 2, VIEW_H - 26, text, PAPER, 14, 'rgba(23,38,46,0.72)');
}

function drawRegionBanner(ctx, state) {
  const banner = state.regionBanner;
  const remain = banner.until - state.time;
  const alpha = clamp(Math.min(remain, 0.8) / 0.8, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  const w = 440;
  const x = VIEW_W / 2 - w / 2;
  const y = 64;
  ctx.fillStyle = 'rgba(246,236,216,0.94)';
  roundRect(ctx, x, y, w, 68, 16);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, 68, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('— NOW CHARTING —', VIEW_W / 2, y + 18);
  ctx.fillStyle = INK;
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText(banner.name, VIEW_W / 2, y + 40);
  ctx.fillStyle = '#5a4a32';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText(banner.motto, VIEW_W / 2, y + 60);
  ctx.restore();
}

function drawToast(ctx, state) {
  const remain = state.toast.until - state.time;
  const alpha = clamp(Math.min(remain, 0.6) / 0.6, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  labelPill(ctx, VIEW_W / 2, VIEW_H - 158, state.toast.text, INK, 17, 'rgba(255,243,214,0.97)');
  ctx.restore();
}

function drawDialogue(ctx, state) {
  const npc = npcById(state.dialogue.npcId);
  const line = npc.lines[state.dialogue.line] || npc.lines[0];
  const w = 820;
  const x = 402;
  const y = VIEW_H - 196;
  const h = 138;
  ctx.save();
  ctx.fillStyle = 'rgba(246,236,216,0.97)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  // Speaker portrait disc.
  ctx.fillStyle = npc.coat;
  ctx.beginPath(); ctx.arc(x + 58, y + 58, 38, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath(); ctx.arc(x + 58, y + 50, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = npc.hat;
  ctx.beginPath(); ctx.ellipse(x + 58, y + 36, 27, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 42, y + 36);
  ctx.quadraticCurveTo(x + 58, y + 10, x + 74, y + 36);
  ctx.closePath(); ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(npc.name, x + 116, y + 34);
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(npc.role.toUpperCase(), x + 116 + ctx.measureText(npc.name).width + 58, y + 35);
  ctx.fillStyle = '#33424c';
  ctx.font = '19px Georgia, serif';
  wrapText(ctx, '\u201C' + line + '\u201D', x + 116, y + 68, w - 150, 25, 2);
  ctx.fillStyle = '#8a5f14';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('E — continue · walk away to close', x + 116, y + h - 18);
  ctx.restore();
}

export function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(15,28,36,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 640;
  const x = 64;
  const y = 78;
  const h = 564;
  ctx.fillStyle = 'rgba(246,236,216,0.97)';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 4;
  roundRect(ctx, x, y, w, h, 20);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('AN OPEN-WORLD CHARTING VOYAGE', x + 36, y + 42);
  ctx.fillStyle = INK;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(GAME_TITLE, x + 34, y + 92);
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#5a4a32';
  ctx.fillText(GAME_TAGLINE, x + 36, y + 134);
  ctx.fillStyle = '#b84a6e';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(GAME_COUNTS_LINE, x + 36, y + 168);
  ctx.fillStyle = '#33424c';
  ctx.font = '17px Georgia, serif';
  wrapText(ctx,
    'The coast drowned in one night. You are the cartographer sent to draw ' +
    'it again: walk the salt pans, sail a wind-cart over the dunes, light ' +
    'the channel beacons and turn the Broken Tidegate before the monsoon ' +
    'band walks the shore.',
    x + 36, y + 202, w - 72, 24, 4);
  let cy = y + 318;
  ctx.font = 'bold 15px Georgia, serif';
  for (const [key, action] of CONTROLS.slice(0, 6)) {
    ctx.fillStyle = TEAL;
    ctx.fillText(key, x + 36, cy);
    ctx.fillStyle = '#33424c';
    ctx.font = '15px Georgia, serif';
    ctx.fillText(action, x + 196, cy);
    ctx.font = 'bold 15px Georgia, serif';
    cy += 27;
  }
  const pulse = 0.75 + Math.sin(state.time * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#b84a6e';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Press ENTER or click to begin charting', x + 36, y + h - 34);
  ctx.restore();
}

export function drawPause(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(15,28,36,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 520;
  const h = 430;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  ctx.fillStyle = 'rgba(246,236,216,0.97)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText('PAUSED', VIEW_W / 2, y + 52);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#5a4a32';
  ctx.fillText(chartPercent(state) + '% charted · quest ' +
    Math.min(state.questIndex + 1, 9) + ' of 9', VIEW_W / 2, y + 92);
  let cy = y + 138;
  ctx.textAlign = 'left';
  for (const [key, action] of CONTROLS) {
    ctx.fillStyle = TEAL;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(key, x + 52, cy);
    ctx.fillStyle = '#33424c';
    ctx.font = '15px Georgia, serif';
    ctx.fillText(action, x + 212, cy);
    cy += 28;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b84a6e';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('P / Esc to resume · R to restart', VIEW_W / 2, y + h - 30);
  ctx.restore();
}

export function drawCompletion(ctx, state) {
  const grade = state.grade || gradeRun(state);
  ctx.save();
  ctx.fillStyle = 'rgba(15,28,36,0.58)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 640;
  const h = 500;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  ctx.fillStyle = 'rgba(246,236,216,0.98)';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 4;
  roundRect(ctx, x, y, w, h, 20);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('THE COAST, DRAWN AGAIN', VIEW_W / 2, y + 44);
  ctx.fillStyle = INK;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('TIDELINE ATLAS COMPLETE', VIEW_W / 2, y + 90);
  // Grade seal.
  ctx.fillStyle = '#b84a6e';
  ctx.beginPath(); ctx.arc(VIEW_W / 2, y + 188, 58, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(grade.letter, VIEW_W / 2, y + 192);
  ctx.fillStyle = '#33424c';
  ctx.font = '19px Georgia, serif';
  const rows = [
    'Chart completion: ' + grade.chart + '%',
    'Landmarks charted: ' + grade.landmarks + ' / 14',
    'Quests finished: ' + grade.quests + ' / 9',
    'Brass tokens: ' + grade.tokens,
    'Walked ' + grade.distanceKm + ' km · sailed the cart ' + grade.cartKm + ' km',
    'Score: ' + grade.score,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW_W / 2, y + 282 + i * 30));
  ctx.fillStyle = '#b84a6e';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Press R to chart a fresh coast', VIEW_W / 2, y + h - 34);
  ctx.restore();
}
