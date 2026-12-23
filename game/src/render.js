// render.js — all canvas drawing of the race world: sunset grass, kerbed
// asphalt with a dirt shortcut, boost pads, item boxes, scenery, the start
// gantry, detailed karts, projectiles and particles. HUD lives in hud.js.

import { CENTRELINE, TRACK_HALF_WIDTH, START_S, SHORTCUT, BOOST_PADS, frameAt, pointAt } from './track.js';
import { ITEM_DEFS } from './items.js';

function traceCentreline(ctx, lateralOffset = 0) {
  ctx.beginPath();
  for (let i = 0; i < CENTRELINE.length; i++) {
    const p = CENTRELINE[i];
    const x = p.x + p.nx * lateralOffset;
    const y = p.y + p.ny * lateralOffset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function strokeTrack(ctx, width, style, dash = null, dashOffset = 0) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = dashOffset; }
  traceCentreline(ctx);
  ctx.stroke();
  ctx.restore();
}

function drawGrass(ctx, camera, viewW, viewH) {
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, '#67b354');
  grad.addColorStop(1, '#4c9440');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);
  // Mow stripes in world space so they sweep past as you drive.
  const halfW = viewW / 2 / camera.zoom, halfH = viewH / 2 / camera.zoom;
  const minX = camera.x - halfW - 160, maxX = camera.x + halfW + 160;
  const minY = camera.y - halfH - 160, maxY = camera.y + halfH + 160;
  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  ctx.fillStyle = 'rgba(255,255,220,0.07)';
  const stripe = 150;
  for (let x = Math.floor(minX / stripe) * stripe; x < maxX; x += stripe * 2) {
    ctx.fillRect(x, minY, stripe, maxY - minY);
  }
  // Deterministic grass speckles on a coarse grid.
  ctx.fillStyle = 'rgba(30,90,35,0.35)';
  const cell = 46;
  for (let gx = Math.floor(minX / cell); gx * cell < maxX; gx++) {
    for (let gy = Math.floor(minY / cell); gy * cell < maxY; gy++) {
      const h = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
      const fx = h - Math.floor(h);
      const h2 = Math.sin(gx * 269.5 + gy * 183.3) * 28001.8;
      const fy = h2 - Math.floor(h2);
      ctx.fillRect(gx * cell + fx * cell, gy * cell + fy * cell, 5, 2.4);
    }
  }
  ctx.restore();
}

function drawShortcut(ctx) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const trace = () => {
    ctx.beginPath();
    SHORTCUT.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  };
  ctx.lineWidth = SHORTCUT.halfWidth * 2 + 16;
  ctx.strokeStyle = '#a97c50';
  trace(); ctx.stroke();
  ctx.lineWidth = SHORTCUT.halfWidth * 2;
  ctx.strokeStyle = '#c49a68';
  trace(); ctx.stroke();
  // Tire tracks worn into the dirt.
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(120,82,45,0.55)';
  ctx.setLineDash([26, 18]);
  trace(); ctx.stroke();
  ctx.restore();
  // Wooden sign at the shortcut entry so racers can find it by trying.
  const entry = SHORTCUT.points[2];
  ctx.save();
  ctx.translate(entry.x, entry.y - SHORTCUT.halfWidth - 16);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(3, 16, 44, 8, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-4, 0, 8, 18);
  ctx.fillStyle = '#9c6b3f';
  roundRect(ctx, -46, -26, 92, 28, 5); ctx.fill();
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 15px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT', 0, -11);
  ctx.restore();
}

function drawBoostPads(ctx, time) {
  for (const pad of BOOST_PADS) {
    const p = pointAt(pad.s, pad.lateral);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const pulse = 0.75 + Math.sin(time * 6 + pad.s) * 0.25;
    ctx.fillStyle = `rgba(20,60,90,${0.55 * pulse})`;
    roundRect(ctx, -42, -46, 84, 92, 10); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 1 ? '#ffd166' : '#39d5f0';
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      const x = -26 + i * 24;
      ctx.moveTo(x, -30); ctx.lineTo(x + 20, 0); ctx.lineTo(x, 30);
      ctx.lineTo(x + 9, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawStartLine(ctx) {
  const f = frameAt(START_S);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.angle);
  const cols = 8, rows = 2, cellW = (TRACK_HALF_WIDTH * 2) / cols, cellH = 15;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8f8f8' : '#191c22';
      ctx.fillRect(-cellH + r * cellH, -TRACK_HALF_WIDTH + c * cellW, cellH, cellW);
    }
  }
  ctx.restore();
}

function drawGridSlots(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3.5;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2;
    const p = pointAt(START_S - 84 - row * 58, col === 0 ? -40 : 40);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.strokeRect(-30, -22, 60, 44);
    ctx.restore();
  }
  ctx.restore();
}

function drawItemBox(ctx, box, time) {
  if (!box.active) return;
  const bob = Math.sin(time * 3.2 + box.spin) * 4;
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 24 - bob, 20, 7, 0, 0, 6.29); ctx.fill();
  ctx.rotate(Math.sin(box.spin) * 0.35);
  const grad = ctx.createLinearGradient(-20, -20, 20, 20);
  grad.addColorStop(0, '#54d8ff');
  grad.addColorStop(0.55, '#9b5de5');
  grad.addColorStop(1, '#f15bb5');
  ctx.shadowColor = '#54d8ff';
  ctx.shadowBlur = 18;
  ctx.fillStyle = grad;
  roundRect(ctx, -21, -21, 42, 42, 10); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3;
  roundRect(ctx, -21, -21, 42, 42, 10); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 2);
  ctx.restore();
}

function drawOil(ctx, oil, time) {
  ctx.save();
  ctx.translate(oil.x, oil.y);
  ctx.fillStyle = 'rgba(16,16,34,0.88)';
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = 24 + Math.sin(a * 3 + oil.wobble) * 6;
    const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.72;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(120,90,220,${0.35 + Math.sin(time * 4 + oil.wobble) * 0.15})`;
  ctx.beginPath(); ctx.ellipse(-7, -5, 11, 5, -0.5, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawTree(ctx, tree) {
  ctx.save();
  ctx.translate(tree.x, tree.y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(tree.r * 0.35, tree.r * 0.4, tree.r * 0.95, tree.r * 0.5, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#6e4525';
  ctx.beginPath(); ctx.arc(0, 0, tree.r * 0.18, 0, 6.29); ctx.fill();
  const greens = ['#2e7d32', '#388e3c', '#43a047', '#2f6b2f'];
  const base = greens[Math.floor(tree.hue * greens.length) % greens.length];
  ctx.fillStyle = base;
  ctx.beginPath(); ctx.arc(0, 0, tree.r, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath(); ctx.arc(-tree.r * 0.32, -tree.r * 0.36, tree.r * 0.55, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath(); ctx.arc(tree.r * 0.4, tree.r * 0.42, tree.r * 0.5, 0, 6.29); ctx.fill();
  if (tree.hue > 0.82) { // a few sunset-orange trees for the theme
    ctx.fillStyle = 'rgba(242,140,40,0.75)';
    ctx.beginPath(); ctx.arc(-tree.r * 0.2, -tree.r * 0.25, tree.r * 0.6, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawTireStack(ctx, tire) {
  ctx.save();
  ctx.translate(tire.x, tire.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(3, 5, 17, 9, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = tire.color;
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#22252c';
  ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, 12.5, -2.4, -0.7); ctx.stroke();
  ctx.restore();
}

function drawGrandstand(ctx) {
  const p = pointAt(START_S + 30, TRACK_HALF_WIDTH + 150);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, -168, -52, 350, 116, 10); ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  roundRect(ctx, -175, -60, 350, 116, 10); ctx.fill();
  const crowd = ['#e2483d', '#2e6fd8', '#f2b134', '#57cc4f', '#f15bb5', '#ffffff'];
  for (let row = 0; row < 5; row++) {
    ctx.fillStyle = row % 2 ? '#cfd6e4' : '#bcc6da';
    ctx.fillRect(-168, -48 + row * 19, 336, 16);
    for (let i = 0; i < 42; i++) {
      const h = Math.sin(row * 91.7 + i * 47.3) * 10000;
      ctx.fillStyle = crowd[Math.floor((h - Math.floor(h)) * crowd.length)];
      ctx.beginPath();
      ctx.arc(-160 + i * 7.8, -40 + row * 19, 3.1, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#c73e54';
  roundRect(ctx, -182, 48, 364, 18, 6); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET SLIPSTREAM GRAND PRIX', 0, 58);
  ctx.restore();
}

function drawGantry(ctx, time) {
  // Sit the banner just past the line so the chequered start/finish strip
  // itself stays visible as karts cross it, instead of hiding underneath.
  const f = frameAt(START_S + 74);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.angle);
  // Posts either side of the track.
  for (const side of [-1, 1]) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(6, side * (TRACK_HALF_WIDTH + 18) + 6, 16, 10, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#39404f';
    ctx.beginPath(); ctx.arc(0, side * (TRACK_HALF_WIDTH + 18), 13, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, side * (TRACK_HALF_WIDTH + 18), 6, 0, 6.29); ctx.fill();
  }
  // Banner spanning the track, with a soft shadow on the asphalt.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  roundRect(ctx, -16, -TRACK_HALF_WIDTH - 14, 46, TRACK_HALF_WIDTH * 2 + 28, 8); ctx.fill();
  const grad = ctx.createLinearGradient(0, -TRACK_HALF_WIDTH, 0, TRACK_HALF_WIDTH);
  grad.addColorStop(0, '#ff7b33');
  grad.addColorStop(0.5, '#e2483d');
  grad.addColorStop(1, '#9b5de5');
  ctx.fillStyle = grad;
  roundRect(ctx, -24, -TRACK_HALF_WIDTH - 20, 46, TRACK_HALF_WIDTH * 2 + 40, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  roundRect(ctx, -24, -TRACK_HALF_WIDTH - 20, 46, TRACK_HALF_WIDTH * 2 + 40, 8); ctx.stroke();
  ctx.save();
  ctx.translate(-1, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 4;
  ctx.fillText('★ SUNSET SLIPSTREAM ★', 0, 1);
  ctx.restore();
  // Bunting flags fluttering off the banner ends.
  const flagColors = ['#ffd166', '#54d8ff', '#f15bb5', '#57cc4f'];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const y = side * (TRACK_HALF_WIDTH + 24 + i * 22);
      const sway = Math.sin(time * 5 + i * 1.3 + side) * 4;
      ctx.fillStyle = flagColors[i % flagColors.length];
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(20 + sway, y + side * 8);
      ctx.lineTo(0, y + side * 16);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A chunky top-down kart: wheels, side pods, nose cone, rear wing, driver
// helmet with visor, racing number. Distinct colour per racer.
export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(4, 7, 30, 19, kart.angle, 0, 6.29); ctx.fill();
  ctx.rotate(kart.angle);

  // Boost flames behind the exhausts.
  if (kart.boostTime > 0) {
    const flicker = 1 + Math.sin(time * 46 + kart.index * 2) * 0.35;
    for (const side of [-9, 9]) {
      const grad = ctx.createLinearGradient(-26, side, -26 - 46 * flicker, side);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, '#ffd166');
      grad.addColorStop(0.65, '#ff7b33');
      grad.addColorStop(1, 'rgba(226,72,61,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-25, side - 6);
      ctx.lineTo(-26 - 48 * flicker, side);
      ctx.lineTo(-25, side + 6);
      ctx.closePath(); ctx.fill();
    }
  }

  // Wheels (front pair steers).
  const wheel = (x, y, steer) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(steer);
    ctx.fillStyle = '#17191f';
    roundRect(ctx, -9, -5.5, 18, 11, 4); ctx.fill();
    ctx.fillStyle = '#454b59';
    roundRect(ctx, -3.5, -3.5, 7, 7, 2); ctx.fill();
    ctx.restore();
  };
  wheel(17, -19, kart.steerVisual * 0.45);
  wheel(17, 19, kart.steerVisual * 0.45);
  wheel(-18, -20, 0);
  wheel(-18, 20, 0);

  // Rear wing.
  ctx.fillStyle = kart.dark;
  roundRect(ctx, -30, -21, 9, 42, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-29, -21, 3, 42);

  // Body: tapered nose to wide rear.
  const bodyGrad = ctx.createLinearGradient(0, -18, 0, 18);
  bodyGrad.addColorStop(0, kart.color);
  bodyGrad.addColorStop(1, kart.dark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(28, -11, 14, -13);
  ctx.lineTo(-6, -17);
  ctx.quadraticCurveTo(-24, -18, -25, -9);
  ctx.lineTo(-25, 9);
  ctx.quadraticCurveTo(-24, 18, -6, 17);
  ctx.lineTo(14, 13);
  ctx.quadraticCurveTo(28, 11, 30, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Nose stripe and side pods.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.moveTo(29, 0); ctx.lineTo(10, -4.5); ctx.lineTo(10, 4.5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.dark;
  roundRect(ctx, -14, -19, 22, 7, 3); ctx.fill();
  roundRect(ctx, -14, 12, 22, 7, 3); ctx.fill();

  // Cockpit and driver helmet.
  ctx.fillStyle = '#22252c';
  ctx.beginPath(); ctx.ellipse(-6, 0, 13, 10.5, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-5, 0, 8.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(-5, 0, 8.6, -0.65, 0.65); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.ellipse(0.5, 0, 4.4, 6.4, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(140,220,255,0.8)';
  ctx.beginPath(); ctx.ellipse(1.6, -2, 1.8, 2.6, 0, 0, 6.29); ctx.fill();

  // Racing number on the nose.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(17, 0, 7, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#22252c';
  ctx.font = '900 10px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.index + 1), 17, 0.5);

  ctx.restore();

  // Shield bubble and spin stars draw unrotated around the kart.
  if (kart.shieldTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.fillStyle = 'rgba(84,216,255,0.20)';
    ctx.strokeStyle = 'rgba(160,235,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 38 + Math.sin(time * 6) * 2, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-14, -16, 10, 5, -0.7, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  if (kart.spinTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 34);
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 17px Arial, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 7 + i * 2.09;
      ctx.fillText('★', Math.cos(a) * 17, Math.sin(a) * 6);
    }
    ctx.restore();
  }
  if (kart.isPlayer) {
    // A bouncing marker so you never lose your own kart in the pack.
    const bobY = Math.sin(time * 5) * 3;
    ctx.save();
    ctx.translate(kart.x, kart.y - 52 + bobY);
    ctx.fillStyle = '#ffe45e';
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(-10, -4); ctx.lineTo(10, -4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawComet(ctx, p) {
  for (const t of p.trail) {
    if (t.life <= 0) continue;
    ctx.fillStyle = `rgba(255,180,80,${t.life * 1.6})`;
    ctx.beginPath(); ctx.arc(t.x, t.y, 4 + t.life * 16, 0, 6.29); ctx.fill();
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 22;
  const grad = ctx.createRadialGradient(4, 0, 2, 0, 0, 17);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, '#ffd166');
  grad.addColorStop(1, '#ff7b33');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, 6.29); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#7a3b12';
  ctx.font = '900 15px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★', 1, 1);
  ctx.restore();
}

// Small item glyph used by the HUD slot and pickup popups.
export function drawItemIcon(ctx, x, y, size, item) {
  const def = ITEM_DEFS[item];
  if (!def) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = def.color;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  if (item === 'rocket') {
    ctx.beginPath();
    ctx.moveTo(size * 0.55, 0); ctx.lineTo(-size * 0.1, -size * 0.34);
    ctx.lineTo(-size * 0.42, -size * 0.55); ctx.lineTo(-size * 0.3, 0);
    ctx.lineTo(-size * 0.42, size * 0.55); ctx.lineTo(-size * 0.1, size * 0.34);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(size * 0.12, 0, size * 0.16, 0, 6.29); ctx.fill();
  } else if (item === 'comet') {
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 ${size * 1.25}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, size * 0.05);
    ctx.strokeStyle = 'rgba(255,140,50,0.9)';
    ctx.lineWidth = 3.5;
    for (const off of [-0.32, 0, 0.32]) {
      ctx.beginPath();
      ctx.moveTo(-size * 0.28, off * size);
      ctx.lineTo(-size * 0.72, off * size * 1.5);
      ctx.stroke();
    }
  } else if (item === 'oil') {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.58);
    ctx.quadraticCurveTo(size * 0.5, size * 0.05, size * 0.36, size * 0.34);
    ctx.quadraticCurveTo(size * 0.2, size * 0.62, 0, size * 0.62);
    ctx.quadraticCurveTo(-size * 0.42, size * 0.55, -size * 0.36, size * 0.2);
    ctx.quadraticCurveTo(-size * 0.28, -size * 0.12, 0, -size * 0.58);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(170,140,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-size * 0.13, size * 0.22, size * 0.13, size * 0.2, 0.4, 0, 6.29); ctx.fill();
  } else if (item === 'shield') {
    ctx.fillStyle = 'rgba(84,216,255,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, size * 0.58, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(-size * 0.2, -size * 0.24, size * 0.2, size * 0.1, -0.7, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

// ---- Particles ------------------------------------------------------------
export function createParticles() { return []; }

export function emitParticles(particles, event) {
  const k = event.kart;
  const push = (p) => { if (particles.length < 420) particles.push(p); };
  if (event.type === 'driftSmoke' && k) {
    push({ x: k.x - Math.cos(k.angle) * 20, y: k.y - Math.sin(k.angle) * 20,
      vx: -k.vx * 0.15 + (Math.random() - 0.5) * 30, vy: -k.vy * 0.15 + (Math.random() - 0.5) * 30,
      life: 0.55, maxLife: 0.55, size: 8 + k.driftCharge * 7,
      color: k.driftCharge > 1.15 ? '255,150,60' : k.driftCharge > 0.45 ? '90,200,255' : '235,235,235' });
  } else if (event.type === 'boostFlame' && k) {
    push({ x: k.x - Math.cos(k.angle) * 30, y: k.y - Math.sin(k.angle) * 30,
      vx: -Math.cos(k.angle) * 130, vy: -Math.sin(k.angle) * 130,
      life: 0.3, maxLife: 0.3, size: 9, color: '255,170,70' });
  } else if (event.type === 'dust' && k) {
    push({ x: k.x, y: k.y, vx: -k.vx * 0.2, vy: -k.vy * 0.2,
      life: 0.6, maxLife: 0.6, size: 10, color: event.dirt ? '196,154,104' : '110,175,90' });
  } else if (event.type === 'pickup') {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.29;
      push({ x: event.x, y: event.y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130,
        life: 0.45, maxLife: 0.45, size: 5, color: '120,230,255' });
    }
  } else if (event.type === 'cometHit' || event.type === 'oilHit' || event.type === 'shieldBlock') {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * 6.29, sp = 70 + Math.random() * 190;
      push({ x: event.x ?? k.x, y: event.y ?? k.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.5, maxLife: 0.5, size: 5.5, color: event.type === 'shieldBlock' ? '140,230,255' : '255,205,90' });
    }
  } else if (event.type === 'finish' && k) {
    const colors = ['226,72,61', '255,209,102', '84,216,255', '87,204,79', '241,91,181'];
    for (let i = 0; i < 70; i++) {
      push({ x: k.x + (Math.random() - 0.5) * 120, y: k.y - 30,
        vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 190,
        life: 1.5, maxLife: 1.5, size: 5, color: colors[i % colors.length], gravity: 260 });
    }
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.gravity) p.vy += p.gravity * dt;
    p.vx *= Math.pow(0.25, dt);
    p.vy *= Math.pow(0.25, dt);
  }
}

// ---- Whole world ----------------------------------------------------------
export function drawWorld(ctx, state, camera, viewW, viewH) {
  const time = state.time;
  drawGrass(ctx, camera, viewW, viewH);
  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // Flowers under everything else.
  for (const f of state.scenery.flowers) {
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.arc(f.x, f.y, 3.4, 0, 6.29); ctx.fill();
  }

  drawShortcut(ctx);
  drawGrandstand(ctx);

  // Sand runoff, red/white kerbs, asphalt, edge lines, centre dashes.
  strokeTrack(ctx, TRACK_HALF_WIDTH * 2 + 44, '#e3c184');
  strokeTrack(ctx, TRACK_HALF_WIDTH * 2 + 20, '#f5f2ea');
  strokeTrack(ctx, TRACK_HALF_WIDTH * 2 + 20, '#d63a30', [48, 48]);
  strokeTrack(ctx, TRACK_HALF_WIDTH * 2, '#3d424f');
  strokeTrack(ctx, TRACK_HALF_WIDTH * 2 - 34, 'rgba(255,255,255,0.045)');
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    traceCentreline(ctx, side * (TRACK_HALF_WIDTH - 8));
    ctx.stroke();
    ctx.restore();
  }
  strokeTrack(ctx, 5, 'rgba(255,224,130,0.75)', [34, 30]);

  drawBoostPads(ctx, time);
  drawGridSlots(ctx);
  drawStartLine(ctx);

  for (const tire of state.scenery.tires) drawTireStack(ctx, tire);
  for (const oil of state.oilSlicks) drawOil(ctx, oil, time);
  for (const box of state.boxes) drawItemBox(ctx, box, time);

  // Particles under karts, then karts sorted by depth.
  for (const p of state.particles) {
    ctx.fillStyle = `rgba(${p.color},${Math.max(0, p.life / p.maxLife) * 0.75})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.maxLife), 0, 6.29); ctx.fill();
  }
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);
  for (const p of state.projectiles) drawComet(ctx, p);

  // Trees last so canopies overhang the kerbs like a real circuit.
  const viewR = Math.max(viewW, viewH) / camera.zoom;
  for (const tree of state.scenery.trees) {
    if (Math.abs(tree.x - camera.x) > viewR || Math.abs(tree.y - camera.y) > viewR) continue;
    drawTree(ctx, tree);
  }

  drawGantry(ctx, time);
  ctx.restore();

  // Warm sunset wash + vignette.
  const wash = ctx.createLinearGradient(0, 0, viewW, viewH);
  wash.addColorStop(0, 'rgba(255,150,60,0.10)');
  wash.addColorStop(0.55, 'rgba(255,120,90,0.02)');
  wash.addColorStop(1, 'rgba(70,40,120,0.10)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, viewW, viewH);
  const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewH * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(20,10,30,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);
}
