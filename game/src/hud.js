// hud.js — screen-space interface: lap counter, race position, timer,
// minimap with live kart dots, item slot, speedometer, countdown lights,
// banners, the title card and the finish results table.

import { CENTRELINE, TOTAL_LAPS, WORLD_BOUNDS } from './track.js';
import { ITEM_DEFS } from './items.js';
import { drawItemIcon, roundRect } from './render.js';
import { forwardSpeed } from './kart.js';

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(place) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][place - 1] || `${place}th`;
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.save();
  ctx.fillStyle = `rgba(16,20,34,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.restore();
}

function drawLapAndTimer(ctx, state) {
  const player = state.karts[0];
  panel(ctx, 18, 16, 218, 92);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 15px Arial, sans-serif';
  ctx.fillText(player.lap >= TOTAL_LAPS ? '★ FINAL LAP ★' : 'LAP', 36, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px Arial, sans-serif';
  ctx.fillText(`${player.lap} / ${TOTAL_LAPS}`, 34, 86);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 19px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(formatTime(state.raceTime), 222, 42);
}

function drawPosition(ctx, state, viewW) {
  const player = state.karts[0];
  const cx = viewW / 2;
  panel(ctx, cx - 86, 16, 172, 92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#54d8ff';
  ctx.font = '900 15px Arial, sans-serif';
  ctx.fillText('POSITION', cx, 42);
  ctx.fillStyle = player.place === 1 ? '#ffe45e' : '#ffffff';
  ctx.font = '900 46px Arial, sans-serif';
  ctx.fillText(ordinal(player.place), cx, 88);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillText(`of ${state.karts.length}`, cx + 58, 88);
}

function drawMinimap(ctx, state, viewW) {
  const w = 224, h = 172, x = viewW - w - 18, y = 16;
  panel(ctx, x, y, w, h, 0.58);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 13px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CIRCUIT', x + 14, y + 22);
  const pad = 16, top = 30;
  const sx = (w - pad * 2) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX);
  const sy = (h - top - 12) / (WORLD_BOUNDS.maxY - WORLD_BOUNDS.minY);
  const scale = Math.min(sx, sy);
  const ox = x + w / 2 - ((WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) / 2) * scale;
  const oy = y + top + (h - top - 12) / 2 - ((WORLD_BOUNDS.minY + WORLD_BOUNDS.maxY) / 2) * scale;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  CENTRELINE.forEach((p, i) => {
    const px = ox + p.x * scale, py = oy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#454b59';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  for (const kart of state.karts) {
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.arc(ox + kart.x * scale, oy + kart.y * scale, kart.isPlayer ? 6 : 4.6, 0, 6.29);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawItemSlot(ctx, state, viewH) {
  const player = state.karts[0];
  const x = 18, y = viewH - 132, size = 136;
  panel(ctx, x, y, size, 114, 0.66);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#54d8ff';
  ctx.font = '900 13px Arial, sans-serif';
  ctx.fillText('ITEM', x + size / 2, y + 22);
  if (player.item) {
    const def = ITEM_DEFS[player.item];
    const pulse = 1 + Math.sin(state.time * 6) * 0.06;
    ctx.save();
    ctx.translate(x + size / 2, y + 58);
    ctx.scale(pulse, pulse);
    ctx.translate(-(x + size / 2), -(y + 58));
    drawItemIcon(ctx, x + size / 2, y + 58, 40, player.item);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 15px Arial, sans-serif';
    ctx.fillText(def.label, x + size / 2, y + 104);
  } else if (player.shieldTime > 0) {
    drawItemIcon(ctx, x + size / 2, y + 58, 40, 'shield');
    ctx.fillStyle = '#a8ecff';
    ctx.font = '900 15px Arial, sans-serif';
    ctx.fillText('SHIELD UP', x + size / 2, y + 104);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font = '900 34px Arial, sans-serif';
    ctx.fillText('?', x + size / 2, y + 72);
    ctx.font = '700 13px Arial, sans-serif';
    ctx.fillText('grab a box!', x + size / 2, y + 104);
  }
}

function drawSpeedometer(ctx, state, viewW, viewH) {
  const player = state.karts[0];
  const w = 232, h = 104, x = viewW - w - 18, y = viewH - h - 18;
  panel(ctx, x, y, w, h, 0.62);
  const kmh = Math.max(0, Math.round(forwardSpeed(player) * 0.42));
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boostTime > 0 ? '#ffd166' : '#ffffff';
  ctx.font = '900 46px Arial, sans-serif';
  ctx.fillText(String(kmh), x + w - 62, y + 56);
  ctx.font = '900 16px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('km/h', x + w - 16, y + 56);
  // Drift / boost charge bar: blue tier, then orange.
  const barX = x + 16, barY = y + h - 30, barW = w - 32;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, barX, barY, barW, 14, 7); ctx.fill();
  let frac = 0, color = '#54d8ff';
  if (player.drifting) {
    frac = Math.min(1, player.driftCharge / 1.15);
    color = player.driftCharge > 1.15 ? '#ff8c33' : player.driftCharge > 0.45 ? '#54d8ff' : '#9fb4c8';
  } else if (player.boostTime > 0) {
    frac = Math.min(1, player.boostTime / 2.1);
    color = '#ffd166';
  }
  if (frac > 0) {
    ctx.fillStyle = color;
    roundRect(ctx, barX, barY, Math.max(14, barW * frac), 14, 7); ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '900 12px Arial, sans-serif';
  ctx.fillText(player.boostTime > 0 ? 'BOOST!' : player.drifting ? 'DRIFT CHARGE' : 'DRIFT: SHIFT + STEER', barX, barY - 6);
}

function drawControlsHint(ctx, viewW, viewH) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 15px Arial, sans-serif';
  const text = 'WASD / Arrows drive · SHIFT drift · E or Click use item · R restart';
  const w = ctx.measureText(text).width + 36;
  ctx.fillStyle = 'rgba(16,20,34,0.5)';
  roundRect(ctx, viewW / 2 - w / 2, viewH - 42, w, 30, 15); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(text, viewW / 2, viewH - 21);
  ctx.restore();
}

function drawBanner(ctx, state, viewW, viewH) {
  if (!state.banner || state.bannerTime <= 0) return;
  const alpha = Math.min(1, state.bannerTime / 0.35, (state.bannerMax - state.bannerTime) / 0.2 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = 'center';
  ctx.font = '900 54px Arial, sans-serif';
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(16,20,34,0.85)';
  ctx.strokeText(state.banner, viewW / 2, viewH * 0.30);
  ctx.fillStyle = state.bannerColor || '#ffe45e';
  ctx.fillText(state.banner, viewW / 2, viewH * 0.30);
  ctx.restore();
}

function drawCountdown(ctx, state, viewW, viewH) {
  const t = state.countdown;
  ctx.save();
  ctx.textAlign = 'center';
  // Title card over the grid.
  ctx.font = '900 58px Arial, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(16,20,34,0.85)';
  const title = 'SUNSET SLIPSTREAM';
  ctx.strokeText(title, viewW / 2, 168);
  const grad = ctx.createLinearGradient(viewW / 2 - 320, 0, viewW / 2 + 320, 0);
  grad.addColorStop(0, '#ffd166');
  grad.addColorStop(0.55, '#ff7b33');
  grad.addColorStop(1, '#f15bb5');
  ctx.fillStyle = grad;
  ctx.fillText(title, viewW / 2, 168);
  ctx.font = '900 30px Arial, sans-serif';
  ctx.lineWidth = 7;
  ctx.strokeText('G R A N D   P R I X', viewW / 2, 208);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('G R A N D   P R I X', viewW / 2, 208);
  ctx.font = '700 19px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.fillText('3 laps · 8 karts · drift for boost · grab item boxes · mind the dirt shortcut', viewW / 2, 242);
  ctx.shadowBlur = 0;

  // Start lights: three reds, then green GO. Kept in one compact panel
  // below the grid so the lights and count never hide a kart or the
  // grandstand behind them.
  const lit = t > 2 ? 1 : t > 1 ? 2 : t > 0 ? 3 : 0;
  const cx = viewW / 2, cy = viewH * 0.615;
  panel(ctx, cx - 142, cy - 36, 284, 72, 0.78);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = t <= 0 ? '#57cc4f' : i < lit ? '#e2483d' : 'rgba(255,255,255,0.18)';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = (t <= 0 || i < lit) ? 18 : 0;
    ctx.beginPath();
    ctx.arc(cx - 96 + i * 52, cy, 19, 0, 6.29);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  const label = t > 0 ? String(Math.ceil(t)) : 'GO!';
  ctx.font = '900 52px Arial, sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(16,20,34,0.85)';
  ctx.textBaseline = 'middle';
  ctx.strokeText(label, cx + 88, cy + 2);
  ctx.fillStyle = t > 0 ? '#ffffff' : '#57cc4f';
  ctx.fillText(label, cx + 88, cy + 2);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

function drawResults(ctx, state, viewW, viewH) {
  const player = state.karts[0];
  ctx.save();
  ctx.fillStyle = 'rgba(12,14,28,0.55)';
  ctx.fillRect(0, 0, viewW, viewH);
  const w = 560, h = 520, x = viewW / 2 - w / 2, y = viewH / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.88);
  ctx.textAlign = 'center';
  ctx.font = '900 52px Arial, sans-serif';
  ctx.fillStyle = player.place === 1 ? '#ffe45e' : '#ffffff';
  ctx.fillText(player.place === 1 ? '★ YOU WIN! ★' : `FINISHED ${ordinal(player.place).toUpperCase()}`, viewW / 2, y + 72);
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`Your time  ${formatTime(player.finishTime || state.raceTime)}`, viewW / 2, y + 106);

  const ordered = [...state.karts].sort((a, b) => a.place - b.place);
  ordered.forEach((kart, i) => {
    const ry = y + 140 + i * 40;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,228,94,0.18)';
      roundRect(ctx, x + 28, ry - 27, w - 56, 36, 9); ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 22px Arial, sans-serif';
    ctx.fillText(ordinal(kart.place), x + 48, ry);
    ctx.fillStyle = kart.color;
    roundRect(ctx, x + 118, ry - 20, 34, 22, 6); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = kart.isPlayer ? '900 23px Arial, sans-serif' : '700 22px Arial, sans-serif';
    ctx.fillText(kart.name, x + 168, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '700 19px Arial, sans-serif';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : 'racing…', x + w - 48, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#54d8ff';
  ctx.font = '900 21px Arial, sans-serif';
  ctx.fillText('Press R to race again', viewW / 2, y + h - 26);
  ctx.restore();
}

export function drawHud(ctx, state, viewW, viewH) {
  drawLapAndTimer(ctx, state);
  drawPosition(ctx, state, viewW);
  drawMinimap(ctx, state, viewW);
  drawItemSlot(ctx, state, viewH);
  drawSpeedometer(ctx, state, viewW, viewH);
  drawControlsHint(ctx, viewW, viewH);
  drawBanner(ctx, state, viewW, viewH);
  if (state.phase === 'countdown' || state.phase === 'go') drawCountdown(ctx, state, viewW, viewH);
  if (state.phase === 'results') drawResults(ctx, state, viewW, viewH);
}
