// items.js — item boxes and the four pickups: Rocket Boost, Comet Shot,
// Oil Slick and Bubble Shield. Trailing racers draw stronger items, so a
// bad first lap is never the end of the race.

import { hitKart } from './kart.js';

export const ITEM_DEFS = {
  rocket: { label: 'ROCKET BOOST', short: 'BOOST', color: '#ff7b33' },
  comet: { label: 'COMET SHOT', short: 'COMET', color: '#ffd166' },
  oil: { label: 'OIL SLICK', short: 'OIL', color: '#3b3f6b' },
  shield: { label: 'BUBBLE SHIELD', short: 'SHIELD', color: '#54d8ff' },
};

// Weighted draw by race position (1 = leading). Leaders mostly get defence,
// the back of the pack gets the comeback tools.
export function drawItem(place, fieldSize) {
  const backness = fieldSize <= 1 ? 0 : (place - 1) / (fieldSize - 1); // 0 front, 1 back
  const weights = {
    rocket: 1.1 + backness * 2.4,
    comet: 0.55 + backness * 2.2,
    oil: 1.7 - backness * 0.9,
    shield: 1.6 - backness * 0.7,
  };
  let total = 0;
  for (const k in weights) total += weights[k];
  let roll = Math.random() * total;
  for (const k in weights) {
    roll -= weights[k];
    if (roll <= 0) return k;
  }
  return 'rocket';
}

export function createProjectiles() { return []; }
export function createOilSlicks() { return []; }

// Use the kart's held item. Returns true when something was fired/dropped.
export function useItem(kart, projectiles, oilSlicks, events) {
  if (!kart.item || kart.spinTime > 0 || kart.finished) return false;
  const item = kart.item;
  kart.item = null;
  kart.itemCooldown = 0.8;
  const cos = Math.cos(kart.angle), sin = Math.sin(kart.angle);
  if (item === 'rocket') {
    kart.boostTime = Math.max(kart.boostTime, 2.1);
    events.push({ type: 'rocketBoost', kart });
  } else if (item === 'comet') {
    projectiles.push({
      x: kart.x + cos * 34, y: kart.y + sin * 34,
      vx: cos * 640 + kart.vx * 0.35, vy: sin * 640 + kart.vy * 0.35,
      angle: kart.angle, owner: kart, life: 2.6, trail: [],
    });
    events.push({ type: 'cometFire', kart });
  } else if (item === 'oil') {
    oilSlicks.push({
      x: kart.x - cos * 40, y: kart.y - sin * 40,
      owner: kart, life: 26, armTime: 0.9, wobble: Math.random() * 6.28,
    });
    events.push({ type: 'oilDrop', kart });
  } else if (item === 'shield') {
    kart.shieldTime = 9;
    events.push({ type: 'shieldUp', kart });
  }
  return true;
}

// Comets home gently toward the nearest rival ahead, then spin whoever they
// touch — once, thanks to the victim's invulnerability window.
export function updateProjectiles(projectiles, karts, dt, events) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    let target = null, bestD = 520;
    for (const k of karts) {
      if (k === p.owner || k.finished) continue;
      const d = Math.hypot(k.x - p.x, k.y - p.y);
      if (d < bestD) { bestD = d; target = k; }
    }
    if (target) {
      const want = Math.atan2(target.y - p.y, target.x - p.x);
      let diff = want - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, diff));
    }
    const speed = 660;
    p.vx = Math.cos(p.angle) * speed;
    p.vy = Math.sin(p.angle) * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.trail.push({ x: p.x, y: p.y, life: 0.32 });
    if (p.trail.length > 22) p.trail.shift();
    for (const t of p.trail) t.life -= dt;

    let dead = p.life <= 0;
    for (const k of karts) {
      if (k === p.owner || k.finished) continue;
      if (Math.hypot(k.x - p.x, k.y - p.y) < 34) {
        hitKart(k, events, 'comet');
        events.push({ type: 'cometHit', kart: k, x: p.x, y: p.y });
        dead = true;
        break;
      }
    }
    if (dead) projectiles.splice(i, 1);
  }
}

export function updateOilSlicks(oilSlicks, karts, dt, events) {
  for (let i = oilSlicks.length - 1; i >= 0; i--) {
    const oil = oilSlicks[i];
    oil.life -= dt;
    oil.armTime = Math.max(0, oil.armTime - dt);
    if (oil.life <= 0) { oilSlicks.splice(i, 1); continue; }
    if (oil.armTime > 0) continue;
    for (const k of karts) {
      if (k.finished || k.spinTime > 0) continue;
      if (Math.hypot(k.x - oil.x, k.y - oil.y) < 30) {
        if (hitKart(k, events, 'oil')) {
          events.push({ type: 'oilHit', kart: k, x: oil.x, y: oil.y });
          oilSlicks.splice(i, 1);
          break;
        }
      }
    }
  }
}

// Driving through a box grants an item (only with empty hands, so saving a
// comet for the final lap is a real choice). Boxes respawn for the pack.
export function updateItemBoxes(boxes, karts, dt, events) {
  for (const box of boxes) {
    box.spin += dt * 2.6;
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const k of karts) {
      if (k.item || k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 36) {
        box.active = false;
        box.respawn = 6;
        k.item = drawItem(k.place, karts.length);
        events.push({ type: 'pickup', kart: k, item: k.item, x: box.x, y: box.y });
        break;
      }
    }
  }
}
