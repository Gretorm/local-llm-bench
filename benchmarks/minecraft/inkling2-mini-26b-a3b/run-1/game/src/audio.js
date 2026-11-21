// Procedural sound effects (WebAudio noise bursts + blips).
let actx = null;
let master = null;

function ensure() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
    master = actx.createGain();
    master.gain.value = 0.5;
    master.connect(actx.destination);
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}

function noiseBuffer(ctx, seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function playTone(freq, freqEnd, duration, type, volume) {
  const ctx = ensure(); if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), ctx.currentTime + duration);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(gain).connect(master);
  osc.start();
  osc.stop(ctx.currentTime + duration + 0.02);
}

function playNoise(filterFreq, duration, volume, type = 'bandpass') {
  const ctx = ensure(); if (!ctx || !master) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, duration);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  filter.Q.value = 1.1;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  src.stop(ctx.currentTime + duration + 0.02);
}

export function digSound() {
  playNoise(950, 0.09, 0.35);
}

export function placeSound() {
  playTone(300, 180, 0.10, 'square', 0.28);
  playNoise(480, 0.05, 0.15);
}

export function breakSound() {
  playNoise(420, 0.16, 0.42, 'lowpass');
  playTone(180, 90, 0.14, 'triangle', 0.25);
}

export function hurtSound() {
  playTone(140, 90, 0.18, 'sawtooth', 0.35);
  playNoise(300, 0.12, 0.2, 'lowpass');
}

export function jumpSound() {
  playTone(240, 380, 0.10, 'sine', 0.12);
}

export function stepSound() {
  playNoise(720, 0.035, 0.07, 'bandpass');
}

export function toggleAudio() {
  const ctx = ensure();
  if (!ctx) return;
  master.gain.value = master.gain.value > 0 ? 0 : 0.5;
}

export function resumeAudio() { ensure(); }
