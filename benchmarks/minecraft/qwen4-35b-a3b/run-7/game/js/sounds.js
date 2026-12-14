/* sounds.js — all sound effects are synthesized at runtime with WebAudio. No audio files. */
"use strict";

const Snd = (() => {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let muted = false;

  function init() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // 1 second of white noise
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) {
      ctx = null;
    }
  }

  function resume() { if (ctx && ctx.state === "suspended") ctx.resume(); }
  function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
  function isMuted() { return muted; }

  const MAT = {
    dirt:   { freq: 320, q: 0.8, type: "lowpass",  dur: 0.11 },
    grass:  { freq: 480, q: 0.7, type: "lowpass",  dur: 0.10 },
    stone:  { freq: 900, q: 1.4, type: "bandpass", dur: 0.09 },
    wood:   { freq: 550, q: 1.6, type: "bandpass", dur: 0.10 },
    sand:   { freq: 700, q: 0.6, type: "lowpass",  dur: 0.12 },
    gravel: { freq: 420, q: 1.0, type: "lowpass",  dur: 0.12 },
    glass:  { freq: 2400, q: 3.0, type: "bandpass", dur: 0.08 },
    snow:   { freq: 600, q: 0.5, type: "lowpass",  dur: 0.10 },
    splash: { freq: 900, q: 0.5, type: "lowpass",  dur: 0.35 },
  };

  function burst(matName, gainVal, durScale, pitch) {
    if (!ctx || muted) return;
    const m = MAT[matName] || MAT.dirt;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = (pitch || 1) * (0.9 + Math.random() * 0.2);
    const filt = ctx.createBiquadFilter();
    filt.type = m.type;
    filt.frequency.value = m.freq * (pitch || 1);
    filt.Q.value = m.q;
    const g = ctx.createGain();
    const dur = m.dur * (durScale || 1);
    const t = ctx.currentTime;
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt).connect(g).connect(master);
    src.start(t, Math.random() * 0.5, dur + 0.05);
    src.stop(t + dur + 0.05);
  }

  function splashSound() {
    if (!ctx || muted) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    const t = ctx.currentTime;
    filt.frequency.setValueAtTime(1600, t);
    filt.frequency.exponentialRampToValueAtTime(180, t + 0.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    src.connect(filt).connect(g).connect(master);
    src.start(t, 0, 0.45);
  }

  function click() {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.setValueAtTime(660, t);
    o.frequency.exponentialRampToValueAtTime(880, t + 0.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.08);
  }

  function hurt() {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(110, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.22);
  }

  return {
    init, resume, toggleMute, isMuted, splashSound, click, hurt,
    dig: (mat) => burst(mat, 0.22, 1, 1),
    breakBlock: (mat) => burst(mat, 0.4, 1.8, 0.85),
    place: (mat) => burst(mat, 0.3, 1.2, 0.8),
    step: (mat) => burst(mat, 0.07, 0.6, 0.9),
  };
})();