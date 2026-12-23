// main.js — Sunset Slipstream Grand Prix game loop: race state, keyboard and
// mouse input, camera, countdown/lap/finish flow, and the ?shot= demo states
// used to photograph real gameplay (grid, race, items, finish).

import { START_S, TRACK_LENGTH, TOTAL_LAPS, buildScenery, makeItemBoxes, pointAt, wrapS } from './track.js';
import { createKart, updateKart, collideKarts, forwardSpeed } from './kart.js';
import { aiInput } from './ai.js';
import { useItem, updateItemBoxes, updateProjectiles, updateOilSlicks, ITEM_DEFS } from './items.js';
import { drawWorld, createParticles, emitParticles, updateParticles } from './render.js';
import { drawHud, ordinal } from './hud.js';
import { initAudio, updateEngine, sfx } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
let viewW = 1280, viewH = 720;

function resize() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = viewW;
  canvas.height = viewH;
}
window.addEventListener('resize', resize);
resize();

// Player starts mid-grid (slot 5 of 8) so the first lap is a fight forward.
const GRID_SLOTS = [4, 0, 1, 2, 3, 5, 6, 7];

function createRace() {
  const karts = GRID_SLOTS.map((slot, index) => createKart(index, slot));
  return {
    phase: 'countdown',           // countdown -> go -> racing -> results
    countdown: 2.99,
    lastBeep: 3,
    goTimer: 0,
    resultsTimer: -1,
    raceTime: 0,
    time: 0,
    karts,
    boxes: makeItemBoxes(),
    projectiles: [],
    oilSlicks: [],
    particles: createParticles(),
    scenery: buildScenery(),
    banner: '',
    bannerColor: '#ffe45e',
    bannerTime: 0,
    bannerMax: 1,
    camera: { x: karts[0].x, y: karts[0].y, zoom: 0.9, shake: 0 },
    frozen: false,
    autopilotPlayer: false,
  };
}

let state = createRace();

function showBanner(text, color = '#ffe45e', seconds = 1.7) {
  state.banner = text;
  state.bannerColor = color;
  state.bannerTime = seconds;
  state.bannerMax = seconds;
}

function updatePlaces() {
  const ordered = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.raceDistance - a.raceDistance;
  });
  ordered.forEach((kart, i) => { kart.place = i + 1; });
}

function handleEvents(events) {
  for (const event of events) {
    emitParticles(state.particles, event);
    const k = event.kart;
    if (event.type === 'pickup' && k.isPlayer) {
      showBanner(ITEM_DEFS[event.item].label + '!', '#54d8ff', 1.25);
      sfx.pickup();
    } else if (event.type === 'rocketBoost' && k.isPlayer) sfx.boost();
    else if (event.type === 'padBoost' && k.isPlayer) sfx.boost();
    else if (event.type === 'driftBoost' && k.isPlayer) sfx.driftBoost(event.tier);
    else if (event.type === 'cometFire' && k.isPlayer) sfx.cometFire();
    else if (event.type === 'oilDrop' && k.isPlayer) sfx.oilDrop();
    else if (event.type === 'shieldUp' && k.isPlayer) sfx.shield();
    else if (event.type === 'spin' && k.isPlayer) {
      showBanner('SPUN OUT!', '#ff8fab', 1.3);
      state.camera.shake = 9;
      sfx.hit();
    } else if (event.type === 'shieldBlock' && k.isPlayer) {
      showBanner('SHIELD BLOCKED IT!', '#a8ecff', 1.3);
      sfx.shield();
    } else if (event.type === 'lap' && k.isPlayer) {
      if (event.lap >= TOTAL_LAPS) { showBanner('★ FINAL LAP! ★', '#ffe45e', 2.1); sfx.lap(true); }
      else { showBanner(`LAP ${event.lap}`, '#ffffff', 1.5); sfx.lap(false); }
    } else if (event.type === 'finish' && k.isPlayer) {
      showBanner(k.place === 1 ? '★ FINISH — YOU WIN! ★' : `FINISH — ${ordinal(k.place).toUpperCase()}`, '#ffe45e', 2.4);
      state.resultsTimer = 1.6;
      sfx.finish(k.place === 1);
    }
  }
}

// ---- Input ---------------------------------------------------------------
const keys = new Set();
let itemQueued = false;

window.addEventListener('keydown', (e) => {
  initAudio();
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  if ((key === 'e' || key === 'control') && !e.repeat) itemQueued = true;
  if (key === 'r' && !e.repeat) restartRace();
  keys.add(key);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', () => {
  initAudio();
  itemQueued = true;   // mouse click fires the held item
});

function playerInput() {
  const up = keys.has('w') || keys.has('arrowup');
  const down = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: keys.has('shift') || keys.has(' '),
    useItem: itemQueued,
  };
}

function restartRace() {
  const shot = new URLSearchParams(window.location.search).get('shot');
  state = createRace();
  if (shot) setupShot(shot);
}

// ---- Simulation step ------------------------------------------------------
function stepRace(dt) {
  state.time += dt;
  state.bannerTime = Math.max(0, state.bannerTime - dt);
  const events = [];

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const beep = Math.ceil(state.countdown);
    if (beep !== state.lastBeep && beep >= 1) { state.lastBeep = beep; sfx.countdownBeep(false); }
    if (state.countdown <= 0) {
      state.phase = 'go';
      state.goTimer = 0.75;
      sfx.countdownBeep(true);
    }
    updateParticles(state.particles, dt);
    updateCamera(dt);
    return;
  }

  if (state.phase === 'go') {
    state.goTimer -= dt;
    if (state.goTimer <= 0) state.phase = 'racing';
  }
  state.raceTime += dt;

  for (const kart of state.karts) {
    let input;
    if (kart.isPlayer && !state.autopilotPlayer && !kart.finished) {
      input = playerInput();
    } else {
      input = aiInput(kart, state.karts, state.raceTime);
      if (kart.isPlayer) input.useItem = false;  // demo driver saves its item for the camera
    }
    if (input.useItem) useItem(kart, state.projectiles, state.oilSlicks, events);
    updateKart(kart, input, dt, state.raceTime, events);
  }
  itemQueued = false;
  collideKarts(state.karts);
  updateItemBoxes(state.boxes, state.karts, dt, events);
  updateProjectiles(state.projectiles, state.karts, dt, events);
  updateOilSlicks(state.oilSlicks, state.karts, dt, events);
  updatePlaces();
  handleEvents(events);
  updateParticles(state.particles, dt);

  if (state.resultsTimer > 0) {
    state.resultsTimer -= dt;
    if (state.resultsTimer <= 0) state.phase = 'results';
  }
  updateCamera(dt);
  const player = state.karts[0];
  updateEngine(Math.abs(forwardSpeed(player)) / 380, player.boostTime > 0, state.phase !== 'countdown');
}

function updateCamera(dt) {
  const player = state.karts[0];
  const cam = state.camera;
  let targetX, targetY, targetZoom;
  if (state.phase === 'countdown') {
    // Frame the whole grid and the gantry ahead of it.
    const ahead = pointAt(START_S - 90, 0);
    targetX = ahead.x;
    targetY = ahead.y + 30;
    targetZoom = Math.min(0.92, viewW / 1450);
  } else {
    targetX = player.x + player.vx * 0.34;
    targetY = player.y + player.vy * 0.34;
    const speedRatio = Math.min(1, Math.abs(forwardSpeed(player)) / 520);
    targetZoom = 1.04 - speedRatio * 0.17;
  }
  const ease = state.frozen ? 1 : Math.min(1, dt * 4.2);
  cam.x += (targetX - cam.x) * ease;
  cam.y += (targetY - cam.y) * ease;
  cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 2.5);
  cam.shake = Math.max(0, cam.shake - dt * 26);
}

// ---- Demo states for screenshots (?shot=grid|race|items|finish) -----------
// Each places the field in a real race situation, simulates it with every
// kart autopiloted, then freezes — the photograph is the game's own render.
function placeKart(kart, relS, lateral, speed) {
  const p = pointAt(START_S + relS, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.raceDistance = relS;
  kart.lap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(relS / TRACK_LENGTH) + 1));
  kart.lastS = wrapS(START_S + relS);
  kart.hintIndex = p.frame.index;
  kart.finished = false;
}

function simulate(seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) stepRace(1 / 60);
}

function setupShot(shot) {
  state.autopilotPlayer = true;
  const L = TRACK_LENGTH;
  const [player, pico, zara, milo, juno, rex, ivy, otto] = state.karts;

  if (shot === 'grid') {
    state.phase = 'countdown';
    state.countdown = 1.6;
    state.time = 4.2;
  } else if (shot === 'race') {
    // Lap 2, fighting for 3rd, item boxes dead ahead, comet in hand.
    state.phase = 'racing';
    state.raceTime = 84.3;
    const base = L + L * 0.26;
    placeKart(pico, base + 150, -30, 338);
    placeKart(zara, base + 72, 34, 342);
    placeKart(player, base, -8, 348);
    placeKart(milo, base - 64, 42, 340);
    placeKart(juno, base - 128, -44, 336);
    placeKart(rex, base - 205, 18, 332);
    placeKart(ivy, base - 292, -26, 328);
    placeKart(otto, base - 385, 40, 324);
    player.item = 'comet';
    milo.item = 'shield';  // an oil drop here would hide the player's kart
    simulate(0.85);
  } else if (shot === 'items') {
    // Boosting past a spun rival, comet away toward the leader's shield.
    state.phase = 'racing';
    state.raceTime = 132.7;
    const base = L + L * 0.52;
    placeKart(zara, base + 315, -22, 340);
    placeKart(player, base, -14, 452);
    placeKart(pico, base - 78, 46, 120);
    placeKart(milo, base - 168, -40, 338);
    placeKart(juno, base - 252, 30, 334);
    placeKart(rex, base - 345, -18, 330);
    placeKart(ivy, base - 450, 44, 326);
    placeKart(otto, base - 560, -34, 322);
    player.boostTime = 1.7;
    player.item = 'rocket';
    zara.shieldTime = 6;
    pico.spinTime = 0.85;
    pico.spinDir = 1;
    const ahead = pointAt(START_S + base + 128, -18);
    state.projectiles.push({
      x: ahead.x, y: ahead.y,
      vx: Math.cos(ahead.angle) * 660, vy: Math.sin(ahead.angle) * 660,
      angle: ahead.angle, owner: player, life: 2.2,
      trail: Array.from({ length: 12 }, (_, i) => {
        const back = pointAt(START_S + base + 128 - i * 13, -18 + i * 0.6);
        return { x: back.x, y: back.y, life: 0.32 - i * 0.02 };
      }),
    });
    const oilSpot = pointAt(START_S + base - 128, 26);
    state.oilSlicks.push({ x: oilSpot.x, y: oilSpot.y, owner: milo, life: 20, armTime: 0, wobble: 2.1 });
    showBanner('ROCKET BOOST!', '#ffd166', 1.6);
    simulate(0.22);
    state.bannerTime = 1.4;
  } else if (shot === 'finish') {
    // Final lap, leading, gantry and chequered line in sight.
    state.phase = 'racing';
    state.raceTime = 176.4;
    const base = TOTAL_LAPS * L - 300;
    placeKart(player, base, -10, 372);
    placeKart(pico, base - 96, 38, 356);
    placeKart(zara, base - 182, -42, 350);
    placeKart(milo, base - 278, 22, 344);
    placeKart(juno, base - 380, -30, 338);
    placeKart(rex, base - 495, 46, 332);
    placeKart(ivy, base - 620, -20, 326);
    placeKart(otto, base - 760, 34, 320);
    player.boostTime = 0.9;
    player.item = 'shield';
    showBanner('★ FINAL LAP! ★', '#ffe45e', 2.0);
    simulate(0.34);
    state.bannerTime = 1.7;
  } else {
    state.autopilotPlayer = false;
    return;
  }
  updatePlaces();
  state.camera.x = state.karts[0].x;
  state.camera.y = state.karts[0].y;
  updateCamera(10);  // snap framing for the frozen frame
  if (shot === 'items') {
    // The boost run heads north-east, so plain lookahead leaves the top
    // half of the frame empty grass. Pull the camera back over the pack
    // and push in a little so track, boxes and rivals fill the shot.
    state.camera.y += 118;
    state.camera.x -= 36;
    state.camera.zoom = Math.min(1.08, state.camera.zoom * 1.14);
  }
  state.frozen = true;
}

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) setupShot(shotParam);
else updateCamera(10);

// ---- Frame loop ------------------------------------------------------------
let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!state.frozen && dt > 0) stepRace(dt);
  ctx.save();
  if (state.camera.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.camera.shake, (Math.random() - 0.5) * state.camera.shake);
  }
  drawWorld(ctx, state, state.camera, viewW, viewH);
  ctx.restore();
  drawHud(ctx, state, viewW, viewH);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
