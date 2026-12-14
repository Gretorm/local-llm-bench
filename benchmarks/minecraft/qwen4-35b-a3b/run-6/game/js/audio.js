"use strict";
/*
 * audio.js — All sound effects are synthesized at runtime with the Web Audio
 * API (filtered noise bursts and simple envelopes). No audio files are used.
 */

const Sfx = {
  ctx: null,
  master: null,
  muted: false,
  noiseBuffer: null,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);

    // 1 second of white noise, reused by all effects
    const len = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  },

  resume() {
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  },

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  },

  // filtered noise burst
  _burst(opts) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + (opts.delay || 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.playbackRate.value = opts.rate || 1;

    const filter = this.ctx.createBiquadFilter();
    filter.type = opts.filterType || "bandpass";
    filter.frequency.value = opts.freq || 800;
    filter.Q.value = opts.q || 1;

    const gain = this.ctx.createGain();
    const vol = opts.vol || 0.3;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + (opts.attack || 0.005));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (opts.dur || 0.12));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + (opts.dur || 0.12) + 0.05);
  },

  _tone(opts) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + (opts.delay || 0);
    const osc = this.ctx.createOscillator();
    osc.type = opts.type || "sine";
    osc.frequency.setValueAtTime(opts.freq || 220, t);
    if (opts.freqEnd) osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, t + (opts.dur || 0.15));
    const gain = this.ctx.createGain();
    const vol = opts.vol || 0.2;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (opts.dur || 0.15));
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + (opts.dur || 0.15) + 0.05);
  },

  // ---- game events -----------------------------------------------------------

  // material: grass, wood, stone, sand, glass, gravel, snow
  _materialParams(mat) {
    switch (mat) {
      case "grass": return { freq: 520, q: 0.8, dur: 0.09, vol: 0.22, type: "lowpass" };
      case "wood": return { freq: 300, q: 1.4, dur: 0.10, vol: 0.30, type: "bandpass" };
      case "stone": return { freq: 900, q: 1.6, dur: 0.08, vol: 0.30, type: "bandpass" };
      case "sand": return { freq: 640, q: 0.5, dur: 0.11, vol: 0.20, type: "lowpass" };
      case "glass": return { freq: 2400, q: 3.0, dur: 0.09, vol: 0.22, type: "bandpass" };
      case "gravel": return { freq: 420, q: 0.9, dur: 0.10, vol: 0.28, type: "bandpass" };
      case "snow": return { freq: 760, q: 0.4, dur: 0.10, vol: 0.16, type: "lowpass" };
      default: return { freq: 700, q: 1.0, dur: 0.09, vol: 0.25, type: "bandpass" };
    }
  },

  step(mat, inWater) {
    const p = this._materialParams(mat);
    this._burst({
      freq: p.freq * (0.85 + Math.random() * 0.3),
      q: p.q, dur: p.dur * 0.8, vol: p.vol * 0.45,
      filterType: p.type, rate: 0.8 + Math.random() * 0.4,
    });
  },

  dig(mat) {
    const p = this._materialParams(mat);
    this._burst({
      freq: p.freq * (0.8 + Math.random() * 0.4),
      q: p.q, dur: p.dur * 0.7, vol: p.vol * 0.5,
      filterType: p.type, rate: 0.9 + Math.random() * 0.3,
    });
  },

  breakBlock(mat) {
    const p = this._materialParams(mat);
    this._burst({ freq: p.freq, q: p.q * 0.7, dur: p.dur * 2.2, vol: p.vol, filterType: p.type, rate: 0.8 + Math.random() * 0.3 });
    this._burst({ freq: p.freq * 0.6, q: p.q * 0.7, dur: p.dur * 2.6, vol: p.vol * 0.7, filterType: p.type, delay: 0.03, rate: 0.7 });
    if (mat === "glass") {
      this._tone({ type: "triangle", freq: 2600, freqEnd: 1400, dur: 0.12, vol: 0.12 });
      this._burst({ freq: 3800, q: 2, dur: 0.15, vol: 0.18, filterType: "highpass" });
    }
  },

  place(mat) {
    const p = this._materialParams(mat);
    this._burst({ freq: p.freq * 0.8, q: p.q, dur: p.dur * 1.4, vol: p.vol * 0.9, filterType: p.type, rate: 0.75 });
    this._tone({ type: "sine", freq: 140, freqEnd: 90, dur: 0.08, vol: 0.12 });
  },

  jump() {
    this._burst({ freq: 500, q: 0.6, dur: 0.06, vol: 0.10, filterType: "lowpass" });
  },

  splash() {
    this._burst({ freq: 900, q: 0.4, dur: 0.4, vol: 0.3, filterType: "lowpass", rate: 1.2 });
    this._burst({ freq: 1600, q: 0.5, dur: 0.3, vol: 0.18, filterType: "bandpass", delay: 0.04 });
  },

  click() {
    this._tone({ type: "square", freq: 880, freqEnd: 660, dur: 0.05, vol: 0.06 });
  },

  toggle() {
    this._tone({ type: "sine", freq: 520, freqEnd: 780, dur: 0.12, vol: 0.10 });
  },
};

window.Sfx = Sfx;