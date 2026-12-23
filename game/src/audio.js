// audio.js — tiny procedural WebAudio: engine hum that follows your speed,
// countdown beeps, pickup chimes, boost whooshes and spin thuds. No audio
// files; everything is oscillators and filtered noise, started on the first
// key press or click so browsers allow it.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let engineFilter = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 70;
  engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 520;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();
}

// Called every frame with the player's speed ratio (0..1+) and boost flag.
export function updateEngine(speedRatio, boosting, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const freq = 62 + Math.min(1.35, speedRatio) * 185 + (boosting ? 42 : 0);
  engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
  engineFilter.frequency.setTargetAtTime(420 + speedRatio * 900, t, 0.08);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + speedRatio * 0.02 : 0.012, t, 0.1);
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  countdownBeep(final) { tone(final ? 880 : 440, final ? 0.42 : 0.18, 'square', 0.07); },
  pickup() { tone(880, 0.1, 'sine', 0.1); tone(1318, 0.16, 'sine', 0.1, null, 0.07); },
  boost() { noiseBurst(0.5, 0.16, 1400); tone(220, 0.45, 'sawtooth', 0.05, 660); },
  driftBoost(tier) { noiseBurst(0.35, 0.12, 1100); tone(330, 0.3, 'triangle', 0.09, tier > 1 ? 990 : 740); },
  cometFire() { tone(1180, 0.28, 'sawtooth', 0.05, 320); },
  hit() { noiseBurst(0.22, 0.2, 320); tone(150, 0.3, 'square', 0.09, 60); },
  oilDrop() { tone(300, 0.18, 'sine', 0.08, 140); },
  shield() { tone(660, 0.22, 'sine', 0.09, 990); },
  lap(final) {
    tone(784, 0.14, 'triangle', 0.11);
    tone(1046, 0.2, 'triangle', 0.11, null, 0.12);
    if (final) tone(1318, 0.3, 'triangle', 0.12, null, 0.26);
  },
  finish(win) {
    const notes = win ? [523, 659, 784, 1046] : [392, 370, 349, 311];
    notes.forEach((n, i) => tone(n, 0.34, 'triangle', 0.12, null, i * 0.16));
  },
};
