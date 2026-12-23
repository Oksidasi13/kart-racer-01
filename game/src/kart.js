// kart.js — one kart's state and driving physics: engine, grip, drift with a
// release boost, off-track slowdown, boost pads, spins and lap progress.

import { START_S, TRACK_LENGTH, TOTAL_LAPS, BOOST_PADS, pointAt, surfaceAt, wrapS } from './track.js';

export const RACERS = [
  { name: 'YOU', color: '#12b5a5', dark: '#0a7a6e', helmet: '#ffe45e' },
  { name: 'Pico', color: '#e2483d', dark: '#9c2b22', helmet: '#ffffff' },
  { name: 'Zara', color: '#f2b134', dark: '#b97e14', helmet: '#e2483d' },
  { name: 'Milo', color: '#2e6fd8', dark: '#1c4c99', helmet: '#ffd166' },
  { name: 'Juno', color: '#9b5de5', dark: '#6836ad', helmet: '#00f5d4' },
  { name: 'Rex', color: '#f15bb5', dark: '#b2337f', helmet: '#ffffff' },
  { name: 'Ivy', color: '#57cc4f', dark: '#35852f', helmet: '#fff3b0' },
  { name: 'Otto', color: '#ff7b33', dark: '#c24e14', helmet: '#2e6fd8' },
];

const BASE_TOP_SPEED = 355;      // world units per second on asphalt
const BOOST_TOP_SPEED = 520;
const GRASS_TOP_SPEED = 150;
const DIRT_TOP_SPEED = 235;

export function createKart(index, gridSlot) {
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  const s = START_S - 84 - row * 58;
  const lateral = col === 0 ? -40 : 40;
  const p = pointAt(s, lateral);
  return {
    index,
    name: RACERS[index].name,
    color: RACERS[index].color,
    dark: RACERS[index].dark,
    helmet: RACERS[index].helmet,
    isPlayer: index === 0,
    x: p.x, y: p.y, angle: p.angle,
    vx: 0, vy: 0,
    steerVisual: 0,
    drifting: false, driftCharge: 0, driftDir: 0,
    boostTime: 0, spinTime: 0, shieldTime: 0, invulnTime: 0,
    item: null, itemCooldown: 0,
    surface: 'asphalt',
    hintIndex: p.frame.index,
    lastS: wrapS(s),
    raceDistance: -84 - row * 58,   // metres relative to the start line
    lap: 1, finished: false, finishTime: 0, place: gridSlot + 1,
    skill: 0.93 + ((index * 37) % 10) * 0.012,  // small per-rival pace spread
    laneSeed: index * 1.73,
    wheelSpin: 0,
  };
}

export function kartSpeed(kart) {
  return Math.hypot(kart.vx, kart.vy);
}

export function forwardSpeed(kart) {
  return kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
}

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// input: { throttle: -1..1, steer: -1..1 (left..right), drift: bool }
// events: array the caller drains for particles/sound ({type, kart, ...}).
export function updateKart(kart, input, dt, raceTime, events) {
  const speed = kartSpeed(kart);
  const fwd = forwardSpeed(kart);

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.angle += dt * 11 * (kart.spinDir || 1);
    kart.vx *= Math.pow(0.12, dt);
    kart.vy *= Math.pow(0.12, dt);
    input = { throttle: 0, steer: 0, drift: false };
  }
  kart.boostTime = Math.max(0, kart.boostTime - dt);
  kart.shieldTime = Math.max(0, kart.shieldTime - dt);
  kart.invulnTime = Math.max(0, kart.invulnTime - dt);
  kart.itemCooldown = Math.max(0, kart.itemCooldown - dt);

  // Steering: sharper while drifting, gentle at a standstill.
  const steerAuthority = Math.min(1, Math.abs(fwd) / 130) * (fwd < -5 ? -1 : 1);
  const wantDrift = input.drift && Math.abs(input.steer) > 0.15 && fwd > 165 && kart.spinTime <= 0;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (!input.drift || fwd < 90) {
      // Release: a charged drift pays out as a boost. Blue tier, then orange.
      if (kart.driftCharge > 0.45) {
        kart.boostTime = Math.max(kart.boostTime, kart.driftCharge > 1.15 ? 1.25 : 0.65);
        events.push({ type: 'driftBoost', kart, tier: kart.driftCharge > 1.15 ? 2 : 1 });
      }
      kart.drifting = false;
      kart.driftCharge = 0;
    } else {
      kart.driftCharge += dt;
      if (Math.random() < 0.75) events.push({ type: 'driftSmoke', kart });
    }
  }
  const turnRate = kart.drifting ? 3.15 : 2.35;
  kart.angle += input.steer * turnRate * steerAuthority * dt;
  kart.steerVisual += (input.steer - kart.steerVisual) * Math.min(1, dt * 10);

  // Grip: kill lateral velocity fast normally, slowly while drifting so the
  // kart slides sideways with intent instead of snapping around.
  const cos = Math.cos(kart.angle), sin = Math.sin(kart.angle);
  let vFwd = kart.vx * cos + kart.vy * sin;
  let vLat = -kart.vx * sin + kart.vy * cos;
  const grip = kart.drifting ? 2.1 : 9.5;
  vLat *= Math.exp(-grip * dt);

  // Engine toward the surface's top speed.
  const surf = surfaceAt(kart.x, kart.y, kart.hintIndex);
  kart.surface = surf.surface;
  kart.hintIndex = surf.near.index;
  let top = BASE_TOP_SPEED * (kart.isPlayer ? 1.025 : kart.skill);
  if (kart.surface === 'grass') top = GRASS_TOP_SPEED;
  if (kart.surface === 'dirt') top = DIRT_TOP_SPEED;
  if (kart.boostTime > 0) top = Math.max(top, BOOST_TOP_SPEED);
  if (input.throttle > 0) {
    const accel = kart.boostTime > 0 ? 460 : 300;
    vFwd += accel * input.throttle * dt * Math.max(0, 1 - vFwd / (top * 1.12));
  } else if (input.throttle < 0) {
    vFwd += (vFwd > 12 ? -520 : -190) * dt;  // brake, then reverse
    vFwd = Math.max(vFwd, -95);
  }
  // Rolling drag pulls any overspeed back to the surface cap.
  if (vFwd > top) vFwd -= (vFwd - top) * Math.min(1, dt * 1.7);
  vFwd -= vFwd * 0.12 * dt;

  kart.vx = vFwd * cos - vLat * sin;
  kart.vy = vFwd * sin + vLat * cos;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += vFwd * dt * 0.09;

  if (kart.boostTime > 0 && Math.random() < 0.9) events.push({ type: 'boostFlame', kart });
  if (kart.surface !== 'asphalt' && speed > 120 && Math.random() < 0.5) {
    events.push({ type: 'dust', kart, dirt: kart.surface === 'dirt' });
  }

  // Boost pads: crossing one lights the kart up.
  const relS = wrapS(surf.near.s - START_S);
  for (const pad of BOOST_PADS) {
    const padRel = wrapS(pad.s - START_S);
    let d = Math.abs(relS - padRel);
    d = Math.min(d, TRACK_LENGTH - d);
    if (d < 34 && Math.abs(surf.near.lateral - pad.lateral) < 52 && kart.surface === 'asphalt') {
      if (kart.boostTime < 0.55) events.push({ type: 'padBoost', kart });
      kart.boostTime = Math.max(kart.boostTime, 0.85);
    }
  }

  updateProgress(kart, surf.near.s, raceTime, events);
}

// Unwrap centreline position into total race distance, laps and finishing.
function updateProgress(kart, s, raceTime, events) {
  const rel = wrapS(s - START_S);
  const prevRel = wrapS(kart.lastS - START_S);
  let delta = rel - prevRel;
  if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
  if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
  // Ignore implausible jumps (shortcut re-entry is gradual; this is a guard).
  if (Math.abs(delta) < 260) kart.raceDistance += delta;
  kart.lastS = s;
  const newLap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(kart.raceDistance / TRACK_LENGTH) + 1));
  if (newLap > kart.lap && !kart.finished) {
    kart.lap = newLap;
    events.push({ type: 'lap', kart, lap: newLap });
  }
  if (!kart.finished && kart.raceDistance >= TOTAL_LAPS * TRACK_LENGTH) {
    kart.finished = true;
    kart.finishTime = raceTime;
    events.push({ type: 'finish', kart });
  }
}

// A hit spins the kart exactly once; a shield eats the hit instead, and brief
// invulnerability afterwards stops chain-spins.
export function hitKart(kart, events, source) {
  if (kart.finished || kart.invulnTime > 0 || kart.spinTime > 0) return false;
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0;
    kart.invulnTime = 1.2;
    events.push({ type: 'shieldBlock', kart, source });
    return true;
  }
  kart.spinTime = 1.05;
  kart.spinDir = Math.random() < 0.5 ? -1 : 1;
  kart.boostTime = 0;
  kart.drifting = false;
  kart.invulnTime = 2.0;
  events.push({ type: 'spin', kart, source });
  return true;
}

// Soft kart-to-kart bumps: push apart and trade a little momentum.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 44;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (min - d) / 2;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.42;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
      }
    }
  }
}

export { angleDelta };
