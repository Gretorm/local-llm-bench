/* Procedural sound effects with WebAudio: footsteps, breaking, placing, splashes. */
(function () {
  'use strict';

  const AudioSys = {
    ctx: null,
    master: null,
    noiseBuf: null,
    enabled: true,

    init() {
      if (this.ctx) return;
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
        // 1s of white noise, reused by all effects
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) {
        this.enabled = false;
      }
    },

    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },

    // noise burst through a filter
    noise(opts) {
      if (!this.enabled || !this.ctx) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.playbackRate.value = opts.rate || 1;
      const filt = this.ctx.createBiquadFilter();
      filt.type = opts.filterType || 'lowpass';
      filt.frequency.value = opts.freq;
      filt.Q.value = opts.q || 0.8;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(opts.gain, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + opts.dur);
      src.connect(filt); filt.connect(gain); gain.connect(this.master);
      src.start(t, Math.random() * 0.5, opts.dur + 0.05);
      src.stop(t + opts.dur + 0.05);
    },

    // simple oscillator tone
    tone(opts) {
      if (!this.enabled || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.freq, t);
      if (opts.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freq + opts.slide), t + opts.dur);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(opts.gain, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + opts.dur);
      osc.connect(gain); gain.connect(this.master);
      osc.start(t); osc.stop(t + opts.dur + 0.02);
    },

    step(material) {
      const cfg = {
        grass:  { freq: 900,  gain: 0.12, dur: 0.09, rate: 1.0 },
        gravel: { freq: 1400, gain: 0.14, dur: 0.08, rate: 1.2 },
        stone:  { freq: 2200, gain: 0.10, dur: 0.06, rate: 0.9 },
        sand:   { freq: 700,  gain: 0.12, dur: 0.10, rate: 1.1 },
        wood:   { freq: 1200, gain: 0.12, dur: 0.07, rate: 0.8 },
      }[material] || { freq: 900, gain: 0.12, dur: 0.09, rate: 1.0 };
      this.noise(Object.assign({ filterType: 'bandpass', q: 0.6 }, cfg));
    },

    breakBlock(material) {
      this.noise({ freq: 1600, gain: 0.35, dur: 0.18, rate: 0.7, filterType: 'bandpass', q: 0.5 });
      this.tone({ freq: 90, slide: -40, gain: 0.2, dur: 0.12, type: 'triangle' });
    },

    place(material) {
      this.noise({ freq: 1000, gain: 0.25, dur: 0.08, rate: 0.9, filterType: 'bandpass', q: 0.7 });
      this.tone({ freq: 140, slide: -60, gain: 0.15, dur: 0.08, type: 'triangle' });
    },

    splash() {
      this.noise({ freq: 2500, gain: 0.3, dur: 0.35, rate: 1.4, filterType: 'highpass' });
    },

    click() {
      this.tone({ freq: 800, gain: 0.08, dur: 0.04, type: 'square' });
    },
  };

  window.AudioSys = AudioSys;
})();