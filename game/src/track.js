// track.js — the Sunset Slipstream circuit: a closed Catmull-Rom centreline with
// S-curves and a hairpin, a slow dirt shortcut that cuts the infield, boost pads,
// item-box rows, and deterministic scenery placed clear of the asphalt.

export const TRACK_HALF_WIDTH = 88;
export const TOTAL_LAPS = 3;

// Control points of the circuit (world units, y down). The start/finish straight
// is along the bottom, running east; the lap then climbs the east side, dives
// through a hairpin in the north-east, sweeps west across the top, and returns
// through an S-bend on the west side.
const CONTROL_POINTS = [
  [-760, 470], [-260, 545], [330, 515], [735, 425], [905, 150],
  [700, -70], [860, -345], [610, -615], [150, -545], [-70, -745],
  [-455, -640], [-560, -345], [-295, -175], [-655, 5], [-865, 255],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

// Sample the closed spline into evenly indexed centreline points, each carrying
// its arc-length position `s`, unit tangent and left-hand normal.
function buildCentreline() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  const perSegment = 42;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i + n - 1) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) pts.push(catmullRom(p0, p1, p2, p3, j / perSegment));
  }
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i + pts.length - 1) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / m; pts[i].ty = dy / m;   // tangent (direction of travel)
    pts[i].nx = -dy / m; pts[i].ny = dx / m;  // left normal
    pts[i].angle = Math.atan2(dy, dx);
  }
  return { pts, length };
}

const centre = buildCentreline();
export const CENTRELINE = centre.pts;
export const TRACK_LENGTH = centre.length;

// The start line sits on the bottom straight, a little east of the first
// control point so the grid has room behind it.
export const START_S = TRACK_LENGTH * 0.11;

export function wrapS(s) {
  return ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
}

// Interpolated centreline frame at arc length s (s may be any real number).
export function frameAt(s) {
  const wrapped = wrapS(s);
  const pts = CENTRELINE;
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (pts[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = pts[lo], b = pts[(lo + 1) % pts.length];
  const segLen = ((b.s - a.s) + TRACK_LENGTH) % TRACK_LENGTH || 1;
  const t = Math.min(1, (wrapped - a.s) / segLen);
  const tx = a.tx + (b.tx - a.tx) * t, ty = a.ty + (b.ty - a.ty) * t;
  const m = Math.hypot(tx, ty) || 1;
  return {
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
    tx: tx / m, ty: ty / m, nx: -ty / m, ny: tx / m,
    angle: Math.atan2(ty, tx), index: lo,
  };
}

export function pointAt(s, lateral = 0) {
  const f = frameAt(s);
  return { x: f.x + f.nx * lateral, y: f.y + f.ny * lateral, angle: f.angle, frame: f };
}

// Nearest centreline sample to (x, y), searching a window around a hint index
// so karts cannot teleport their progress across the infield.
export function nearestOnTrack(x, y, hintIndex = -1) {
  const pts = CENTRELINE, n = pts.length;
  let best = 0, bestD2 = Infinity;
  const consider = (i) => {
    const dx = x - pts[i].x, dy = y - pts[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  };
  if (hintIndex < 0) {
    for (let i = 0; i < n; i++) consider(i);
  } else {
    for (let k = -90; k <= 110; k++) consider(((hintIndex + k) % n + n) % n);
  }
  const p = pts[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, s: p.s, distance: Math.sqrt(bestD2), lateral, point: p };
}

// ---- Dirt shortcut -------------------------------------------------------
// A dirt chord cutting the north-east hairpin: shorter, but the loose surface
// caps your speed, so it only pays with a boost or clean entry.
const shortcutFrom = frameAt(TRACK_LENGTH * 0.395);
const shortcutTo = frameAt(TRACK_LENGTH * 0.505);
export const SHORTCUT = {
  fromS: TRACK_LENGTH * 0.395,
  toS: TRACK_LENGTH * 0.505,
  halfWidth: 46,
  points: (() => {
    const a = { x: shortcutFrom.x, y: shortcutFrom.y };
    const b = { x: shortcutTo.x, y: shortcutTo.y };
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    // Bow the chord toward the infield so it reads as a worn dirt trail.
    const cx = mx + (0 - mx) * 0.18, cy = my + (-80 - my) * 0.18;
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, u = 1 - t;
      pts.push({ x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y });
    }
    return pts;
  })(),
};

export function distanceToShortcut(x, y) {
  let best = Infinity;
  for (const p of SHORTCUT.points) {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < best) best = d;
  }
  return best;
}

// Surface under a point: 'asphalt' | 'dirt' | 'grass'. Grass is slow, dirt is
// in between, asphalt is full speed.
export function surfaceAt(x, y, hintIndex = -1) {
  const near = nearestOnTrack(x, y, hintIndex);
  if (near.distance <= TRACK_HALF_WIDTH) return { surface: 'asphalt', near };
  if (distanceToShortcut(x, y) <= SHORTCUT.halfWidth) return { surface: 'dirt', near };
  return { surface: 'grass', near };
}

// ---- Track furniture -----------------------------------------------------
// Item-box rows across the track and boost pads on corner exits.
export const ITEM_BOX_ROWS = [0.16, 0.42, 0.66, 0.88].map((f) => TRACK_LENGTH * f);
export const BOOST_PADS = [0.255, 0.575, 0.795].map((f) => ({ s: TRACK_LENGTH * f, lateral: 0 }));

export function makeItemBoxes() {
  const boxes = [];
  for (const s of ITEM_BOX_ROWS) {
    for (const lateral of [-54, -18, 18, 54]) {
      const p = pointAt(s, lateral);
      boxes.push({ x: p.x, y: p.y, s, lateral, active: true, respawn: 0, spin: Math.random() * 6.28 });
    }
  }
  return boxes;
}

// Deterministic pseudo-random from an integer seed (stable scenery).
export function seededRandom(seed) {
  let v = seed >>> 0;
  return () => {
    v = (v * 1664525 + 1013904223) >>> 0;
    return v / 4294967296;
  };
}

// Trees, tire stacks and flowers, kept clear of asphalt and the shortcut.
export function buildScenery() {
  const rand = seededRandom(20261223);
  const trees = [], tires = [], flowers = [];
  for (let i = 0; i < 900 && trees.length < 150; i++) {
    const x = -1250 + rand() * 2600, y = -1050 + rand() * 1900;
    const near = nearestOnTrack(x, y);
    if (near.distance < TRACK_HALF_WIDTH + 55) continue;
    if (distanceToShortcut(x, y) < SHORTCUT.halfWidth + 45) continue;
    const stand = pointAt(START_S + 30, TRACK_HALF_WIDTH + 150);
    if (Math.hypot(x - stand.x, y - stand.y) < 270) continue;
    trees.push({ x, y, r: 22 + rand() * 26, hue: rand() });
  }
  for (let i = 0; i < CENTRELINE.length; i += 26) {
    const p = CENTRELINE[i];
    if (rand() < 0.45) continue;
    const side = rand() < 0.5 ? -1 : 1;
    const d = TRACK_HALF_WIDTH + 26 + rand() * 14;
    tires.push({ x: p.x + p.nx * side * d, y: p.y + p.ny * side * d, color: ['#e2483d', '#f5f2ea', '#2e6fd8', '#f2b134'][Math.floor(rand() * 4)] });
  }
  for (let i = 0; i < 500; i++) {
    const x = -1200 + rand() * 2500, y = -1000 + rand() * 1800;
    if (nearestOnTrack(x, y).distance < TRACK_HALF_WIDTH + 16) continue;
    flowers.push({ x, y, color: ['#ffd166', '#ff8fab', '#ffffff', '#c084fc'][Math.floor(rand() * 4)] });
  }
  return { trees, tires, flowers };
}

export const WORLD_BOUNDS = { minX: -1250, maxX: 1250, minY: -1050, maxY: 900 };
