// ai.js — rival drivers: follow a racing line with personal lane offsets,
// brake for corners they can see coming, drift the hairpin, use items, and
// rubber-band gently so the pack stays a race instead of a parade.

import { TRACK_HALF_WIDTH, frameAt, pointAt } from './track.js';
import { angleDelta, forwardSpeed } from './kart.js';

// Desired lane (lateral offset) for a kart: a slow personal weave, pulled to
// the inside of the corner ahead so rivals visibly take a racing line.
function desiredLane(kart, raceTime) {
  const weave = Math.sin(raceTime * 0.24 + kart.laneSeed) * 30;
  const ahead = frameAt(kart.lastS + 300);
  const here = frameAt(kart.lastS);
  const bend = angleDelta(ahead.angle, here.angle);
  const apex = Math.max(-1, Math.min(1, bend * 1.6)) * -34;
  return Math.max(-TRACK_HALF_WIDTH + 26, Math.min(TRACK_HALF_WIDTH - 26, weave + apex));
}

// How much the track bends in the next stretch; drives braking and drifting.
function cornerSeverity(kart) {
  const here = frameAt(kart.lastS);
  let worst = 0;
  for (const look of [170, 300, 440]) {
    const bend = Math.abs(angleDelta(frameAt(kart.lastS + look).angle, here.angle));
    worst = Math.max(worst, bend / (look / 300));
  }
  return worst;
}

// Returns a driving input for an AI kart (or the autopilot in demo shots).
export function aiInput(kart, karts, raceTime) {
  const speed = Math.max(0, forwardSpeed(kart));
  const lookahead = 120 + speed * 0.62;
  const lane = desiredLane(kart, raceTime);
  const target = pointAt(kart.lastS + lookahead, lane);
  const toTarget = Math.atan2(target.y - kart.y, target.x - kart.x);
  const steerError = angleDelta(toTarget, kart.angle);
  const steer = Math.max(-1, Math.min(1, steerError * 2.1));

  const severity = cornerSeverity(kart);
  // Corner speed target: fast sweepers stay flat, the hairpin needs a lift.
  const cornerSpeed = 390 - Math.min(215, severity * 235);
  let throttle = 1;
  if (speed > cornerSpeed + 26) throttle = -0.55;
  else if (speed > cornerSpeed) throttle = 0.25;

  // Gentle rubber-banding around the player keeps comebacks possible.
  const player = karts[0];
  if (!kart.isPlayer && player) {
    const gap = kart.raceDistance - player.raceDistance;
    if (gap > 900) throttle = Math.min(throttle, 0.82);
    if (gap < -900 && throttle > 0) throttle = 1;
  }

  // Drift the tight stuff when carrying speed, like a player would.
  const drift = severity > 0.62 && speed > 235 && Math.abs(steer) > 0.45;

  // Avoid driving straight into the kart ahead: nudge the lane and lift.
  let avoidSteer = 0;
  for (const other of karts) {
    if (other === kart) continue;
    const dx = other.x - kart.x, dy = other.y - kart.y;
    const aheadDist = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    const sideDist = -dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle);
    if (aheadDist > 8 && aheadDist < 74 && Math.abs(sideDist) < 30) {
      avoidSteer = sideDist > 0 ? -0.55 : 0.55;
      if (aheadDist < 46) throttle = Math.min(throttle, 0.35);
    }
  }

  return {
    throttle,
    steer: Math.max(-1, Math.min(1, steer + avoidSteer)),
    drift,
    useItem: shouldUseItem(kart, karts),
  };
}

// Rivals fire items when they can plausibly connect, not the instant they
// pick one up — that is what makes comebacks read on screen.
function shouldUseItem(kart, karts) {
  if (!kart.item || kart.itemCooldown > 0 || kart.spinTime > 0) return false;
  if (kart.item === 'rocket') return cornerSeverity(kart) < 0.34 && forwardSpeed(kart) > 200;
  if (kart.item === 'shield') return true;
  if (kart.item === 'oil') {
    return karts.some((o) => o !== kart && kart.raceDistance - o.raceDistance > 0 && kart.raceDistance - o.raceDistance < 260);
  }
  if (kart.item === 'comet') {
    return karts.some((o) => {
      if (o === kart) return false;
      const dx = o.x - kart.x, dy = o.y - kart.y;
      const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
      const side = Math.abs(-dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle));
      return ahead > 60 && ahead < 430 && side < 90;
    });
  }
  return false;
}
