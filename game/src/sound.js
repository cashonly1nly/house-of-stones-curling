// Tiny WebAudio sound kit — no audio files, everything synthesized.
// Stone rumble while sliding, a clack on contact, brush swishes while
// sweeping, and a soft chime when points are scored.

let ctx = null;
let muted = false;
let rumble = null;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m) { muted = m; if (m) stopRumble(); }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, filterFreq, gain = 0.15) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = filterFreq; filter.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  release() { noiseBurst(0.18, 900, 0.08); },
  clack(strength = 0.5) {
    noiseBurst(0.07, 2400, 0.1 + strength * 0.22);
    tone(190 + strength * 120, 0.09, 'triangle', 0.08 + strength * 0.1);
  },
  sweepTick() { noiseBurst(0.09, 3400, 0.045); },
  score(points) {
    for (let i = 0; i < Math.min(points, 4); i++) {
      setTimeout(() => tone(523 * Math.pow(1.335, i), 0.28, 'sine', 0.1), i * 110);
    }
  },
  hogged() { tone(220, 0.3, 'sawtooth', 0.05, 140); },
  ui() { tone(660, 0.06, 'sine', 0.05); },
};

export function startRumble() {
  if (muted || rumble || !ensure()) return;
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { // brownish noise
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.0;
  g.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.25);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start();
  rumble = { src, g };
}

export function stopRumble() {
  if (!rumble || !ctx) { rumble = null; return; }
  const { src, g } = rumble;
  rumble = null;
  g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
  setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 380);
}
