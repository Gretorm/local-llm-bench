/* ============================================================
 * audio.js — all sound effects synthesized with WebAudio.
 * No audio files: footsteps, digging, placing, breaking, hurts,
 * splashes and a soft wind ambience are generated from noise
 * buffers and oscillators.
 * ============================================================ */
'use strict';

const AudioSys = {
  ctx: null,
  master: null,
  noiseBuffer: null,
  muted: false,
  windStarted: false,

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);

    // 1 second of white noise, reused by every sound
    const len = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  },

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  },

  /* one filtered noise burst with an exponential decay envelope */
  noise(opts) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = opts.dur || 0.1;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.playbackRate.value = opts.rate || 1;

    const filter = this.ctx.createBiquadFilter();
    filter.type = opts.filterType || 'bandpass';
    filter.frequency.setValueAtTime(opts.freq || 800, t);
    if (opts.freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), t + dur);
    filter.Q.value = opts.q || 1;

    const gain = this.ctx.createGain();
    const vol = (opts.vol || 0.3);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
  },

  /* short oscillator blip */
  tone(opts) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq || 440, t);
    if (opts.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqEnd), t + (opts.dur || 0.1));
    const gain = this.ctx.createGain();
    const dur = opts.dur || 0.1;
    gain.gain.setValueAtTime(opts.vol || 0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  /* --- material-aware surface sounds --- */

  surfaceNoise(blockId, opts) {
    const s = blockSound(blockId);
    const r = 0.9 + Math.random() * 0.2; // pitch variation
    const o = Object.assign({ rate: r }, opts);
    switch (s) {
      case 'grass':
        o.filterType = 'bandpass'; o.freq = 900 * r; o.q = 0.7; o.dur = o.dur || 0.09;
        break;
      case 'sand':
        o.filterType = 'bandpass'; o.freq = 1400 * r; o.q = 0.5; o.dur = o.dur || 0.12;
        break;
      case 'gravel':
        o.filterType = 'lowpass'; o.freq = 700 * r; o.q = 0.8; o.dur = o.dur || 0.1;
        break;
      case 'wood':
        o.filterType = 'bandpass'; o.freq = 420 * r; o.q = 2.5; o.dur = o.dur || 0.08;
        break;
      case 'glass':
        o.filterType = 'highpass'; o.freq = 2500 * r; o.q = 1; o.dur = o.dur || 0.06;
        break;
      case 'snow':
        o.filterType = 'highpass'; o.freq = 1200 * r; o.q = 0.5; o.dur = o.dur || 0.09;
        break;
      default: // stone
        o.filterType = 'lowpass'; o.freq = 500 * r; o.q = 1; o.dur = o.dur || 0.08;
    }
    this.noise(o);
  },

  step(blockId) {
    this.surfaceNoise(blockId, { vol: 0.12, dur: 0.07 });
  },

  dig(blockId) {
    this.surfaceNoise(blockId, { vol: 0.22, dur: 0.09 });
  },

  breakBlock(blockId) {
    this.surfaceNoise(blockId, { vol: 0.4, dur: 0.22, freqEnd: undefined });
    this.noise({ filterType: 'lowpass', freq: 300, vol: 0.25, dur: 0.18 });
  },

  place(blockId) {
    this.surfaceNoise(blockId, { vol: 0.3, dur: 0.1 });
    this.tone({ type: 'sine', freq: 160, freqEnd: 90, vol: 0.12, dur: 0.08 });
  },

  hurt() {
    this.tone({ type: 'square', freq: 220, freqEnd: 110, vol: 0.15, dur: 0.15 });
    this.noise({ filterType: 'lowpass', freq: 500, vol: 0.2, dur: 0.12 });
  },

  splash() {
    this.noise({ filterType: 'lowpass', freq: 1800, freqEnd: 300, vol: 0.35, dur: 0.4 });
  },

  click() {
    this.tone({ type: 'sine', freq: 1100, freqEnd: 900, vol: 0.08, dur: 0.04 });
  },

  /* soft looping wind ambience */
  startWind() {
    if (!this.ctx || this.windStarted) return;
    this.windStarted = true;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.playbackRate.value = 0.35;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    filter.Q.value = 0.4;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.05;
    // slow LFO so the wind breathes
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start();
    lfo.start();
  },
};