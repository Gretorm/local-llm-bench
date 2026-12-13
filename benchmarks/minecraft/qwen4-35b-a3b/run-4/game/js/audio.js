/* audio.js — all sounds synthesized with WebAudio. No audio files. */
(function (root) {
  "use strict";

  const A = {
    ctx: null,
    sfxGain: null,
    musicGain: null,
    noiseBuf: null,
    enabled: true,
    musicEnabled: true,
    _musicTimer: null,
    _lastStep: 0,
  };

  A.init = function () {
    if (A.ctx) {
      if (A.ctx.state === "suspended") A.ctx.resume();
      return;
    }
    try {
      A.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      A.enabled = false;
      return;
    }
    A.sfxGain = A.ctx.createGain();
    A.sfxGain.gain.value = 0.5;
    A.sfxGain.connect(A.ctx.destination);
    A.musicGain = A.ctx.createGain();
    A.musicGain.gain.value = A.musicEnabled ? 0.22 : 0;
    // gentle echo for music
    const delay = A.ctx.createDelay(1.0);
    delay.delayTime.value = 0.45;
    const fb = A.ctx.createGain();
    fb.gain.value = 0.35;
    const wet = A.ctx.createGain();
    wet.gain.value = 0.4;
    A.musicGain.connect(A.ctx.destination);
    A.musicGain.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(A.ctx.destination);

    // white noise buffer (1s)
    const len = A.ctx.sampleRate;
    A.noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const data = A.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    A.startMusic();
  };

  A.setMusicEnabled = function (on) {
    A.musicEnabled = on;
    if (A.musicGain) A.musicGain.gain.value = on ? 0.22 : 0;
  };

  A.setSfxVolume = function (v) {
    if (A.sfxGain) A.sfxGain.gain.value = U.clamp(v, 0, 1);
  };

  // ---- sfx primitives ----
  function noiseBurst(opts) {
    if (!A.ctx || !A.enabled) return;
    const t = A.ctx.currentTime;
    const src = A.ctx.createBufferSource();
    src.buffer = A.noiseBuf;
    src.loop = true;
    src.playbackRate.value = opts.rate || 1;
    const filt = A.ctx.createBiquadFilter();
    filt.type = opts.filterType || "lowpass";
    filt.frequency.value = opts.freq || 800;
    filt.Q.value = opts.q || 0.7;
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.vol || 0.3, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (opts.dur || 0.12));
    src.connect(filt); filt.connect(g); g.connect(A.sfxGain);
    src.start(t);
    src.stop(t + (opts.dur || 0.12) + 0.05);
  }

  function tone(opts) {
    if (!A.ctx || !A.enabled) return;
    const t = A.ctx.currentTime;
    const o = A.ctx.createOscillator();
    o.type = opts.type || "sine";
    o.frequency.setValueAtTime(opts.freq, t);
    if (opts.freqEnd) o.frequency.exponentialRampToValueAtTime(opts.freqEnd, t + (opts.dur || 0.2));
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.vol || 0.2, t + (opts.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + (opts.dur || 0.2));
    o.connect(g); g.connect(A.sfxGain);
    o.start(t);
    o.stop(t + (opts.dur || 0.2) + 0.05);
  }

  const MAT_FREQ = {
    stone: 700, wood: 450, grass: 1200, sand: 1600, gravel: 900,
    glass: 2500, wool: 500, snow: 1000, water: 600,
  };

  A.dig = function (material) {
    const f = MAT_FREQ[material] || 800;
    noiseBurst({ freq: f * (0.9 + Math.random() * 0.2), vol: 0.18, dur: 0.07, rate: 0.8 + Math.random() * 0.4 });
  };

  A.breakBlock = function (material) {
    const f = MAT_FREQ[material] || 800;
    noiseBurst({ freq: f, vol: 0.4, dur: 0.25, rate: 0.7 + Math.random() * 0.3 });
    noiseBurst({ freq: f * 0.5, vol: 0.25, dur: 0.3, filterType: "lowpass" });
  };

  A.place = function (material) {
    const f = MAT_FREQ[material] || 800;
    noiseBurst({ freq: f * 0.7, vol: 0.3, dur: 0.1 });
    tone({ type: "sine", freq: 180, freqEnd: 120, vol: 0.15, dur: 0.09 });
  };

  A.step = function (material) {
    const now = performance.now();
    if (now - A._lastStep < 180) return;
    A._lastStep = now;
    const f = MAT_FREQ[material] || 800;
    noiseBurst({ freq: f * 0.6, vol: 0.07, dur: 0.05, rate: 0.6 + Math.random() * 0.3 });
  };

  A.splash = function () {
    noiseBurst({ freq: 900, vol: 0.3, dur: 0.4, filterType: "bandpass", q: 0.5 });
  };

  A.hurt = function () {
    tone({ type: "sawtooth", freq: 300, freqEnd: 140, vol: 0.25, dur: 0.25 });
  };

  A.eat = function () {
    noiseBurst({ freq: 700, vol: 0.2, dur: 0.08 });
    setTimeout(() => noiseBurst({ freq: 600, vol: 0.2, dur: 0.08 }), 140);
  };

  A.click = function () {
    tone({ type: "square", freq: 900, freqEnd: 700, vol: 0.08, dur: 0.06 });
  };

  A.explosion = function () {
    noiseBurst({ freq: 300, vol: 0.6, dur: 0.8, rate: 0.4 });
  };

  A.mobSound = function (type) {
    if (!A.ctx || !A.enabled) return;
    if (type === "pig") {
      tone({ type: "square", freq: 500 + Math.random() * 100, freqEnd: 350, vol: 0.12, dur: 0.18 });
    } else if (type === "cow") {
      tone({ type: "sawtooth", freq: 160 + Math.random() * 20, freqEnd: 120, vol: 0.14, dur: 0.7, attack: 0.08 });
    } else if (type === "sheep") {
      tone({ type: "square", freq: 600 + Math.random() * 80, freqEnd: 500, vol: 0.1, dur: 0.3 });
    } else if (type === "zombie") {
      tone({ type: "sawtooth", freq: 110 + Math.random() * 20, freqEnd: 80, vol: 0.13, dur: 0.6, attack: 0.1 });
      noiseBurst({ freq: 300, vol: 0.06, dur: 0.4 });
    }
  };

  // ---- generative ambient music (C418-style calm piano) ----
  const SCALE = [0, 2, 4, 7, 9]; // major pentatonic semitones
  const BASE = 220; // A3

  function midiToFreq(m) { return BASE * Math.pow(2, m / 12); }

  function playNote(midi, vol, dur) {
    if (!A.ctx) return;
    if (!Number.isFinite(midi)) return; // defensive: never hand NaN to an AudioParam
    const t = A.ctx.currentTime;
    const o = A.ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = midiToFreq(midi);
    const o2 = A.ctx.createOscillator();
    o2.type = "sine";
    o2.frequency.value = midiToFreq(midi) * 2.001;
    const g = A.ctx.createGain();
    const g2 = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.exponentialRampToValueAtTime(vol * 0.3, t + 0.04);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.7);
    const filt = A.ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.value = 1800;
    o.connect(g); g.connect(filt);
    o2.connect(g2); g2.connect(filt);
    filt.connect(A.musicGain);
    o.start(t); o.stop(t + dur + 0.1);
    o2.start(t); o2.stop(t + dur + 0.1);
  }

  function musicPhrase() {
    if (!A.ctx || !A.musicEnabled) return;
    // sparse random walk over the pentatonic scale, 2-5 notes
    let deg = Math.floor(Math.random() * 5);
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const oct = Math.random() < 0.3 ? 12 : 0;
      // JS % keeps the sign: normalize the scale index for negative degrees
      const midi = 12 + SCALE[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5) + oct;
      setTimeout(() => playNote(midi, 0.16 + Math.random() * 0.08, 2.5 + Math.random() * 2), i * (700 + Math.random() * 900));
      deg += Math.floor(Math.random() * 3) - 1;
      deg = U.clamp(deg, -2, 7);
    }
    // occasional bass note
    setTimeout(() => playNote(0, 0.12, 5), Math.random() * 2000);
  }

  A.startMusic = function () {
    if (A._musicTimer) return;
    const loop = () => {
      musicPhrase();
      A._musicTimer = setTimeout(loop, 9000 + Math.random() * 8000);
    };
    A._musicTimer = setTimeout(loop, 3000);
  };

  root.AudioSys = A;
})(typeof window !== "undefined" ? window : globalThis);