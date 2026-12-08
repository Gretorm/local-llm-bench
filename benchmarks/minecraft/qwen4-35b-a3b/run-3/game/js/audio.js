/* ============ audio.js : procedural sound effects + generative music (WebAudio) ============ */
"use strict";

const AudioSys = {
  ctx: null,
  master: null, sfxGain: null, musicGain: null,
  sfxOn: true, musicOn: true, muted: false,
  noiseBuf: null,
  musicTimer: null,

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.8;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(c.destination);
    this.sfxGain = c.createGain(); this.sfxGain.connect(this.master);
    this.musicGain = c.createGain(); this.musicGain.gain.value = 0.5;
    // simple feedback delay for music space
    this.delay = c.createDelay(2); this.delay.delayTime.value = 0.45;
    this.delayFb = c.createGain(); this.delayFb.gain.value = 0.35;
    this.delayWet = c.createGain(); this.delayWet.gain.value = 0.4;
    this.musicGain.connect(this.delay); this.delay.connect(this.delayFb); this.delayFb.connect(this.delay);
    this.delay.connect(this.delayWet); this.delayWet.connect(this.master);
    // white noise buffer
    const len = c.sampleRate * 1;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.startMusic();
  },

  resume() { if (this.ctx && this.ctx.state === "suspended") this.ctx.resume(); },
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.8; },

  /* ---------- helpers ---------- */
  _noise(dur, filterFreq, vol, q, type) {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.7 + Math.random() * 0.6;
    const f = c.createBiquadFilter(); f.type = type || "lowpass"; f.frequency.value = filterFreq; f.Q.value = q || 1;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t); src.stop(t + dur + 0.05);
  },
  _tone(freq, dur, vol, type, slideTo, attack) {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    const g = c.createGain();
    const a = attack || 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  },

  /* ---------- public sfx ---------- */
  play(name, opt) {
    if (!this.ctx || this.muted) return;
    opt = opt || {};
    const vol = opt.vol !== undefined ? opt.vol : 1;
    switch (name) {
      case "dig": {
        const freqs = { stone: 900, wood: 550, grass: 1400, sand: 1100, glass: 1600 };
        this._noise(0.09, (freqs[opt.mat] || 800) * (0.9 + Math.random() * 0.2), 0.25 * vol, 2);
        break;
      }
      case "break": {
        const freqs = { stone: 700, wood: 450, grass: 1100, sand: 900, glass: 1500 };
        this._noise(0.22, (freqs[opt.mat] || 700), 0.4 * vol, 1.5);
        this._tone(160, 0.15, 0.15 * vol, "triangle", 60);
        break;
      }
      case "place":
        this._noise(0.07, 600, 0.3 * vol, 1);
        this._tone(140, 0.09, 0.2 * vol, "sine", 90);
        break;
      case "step":
        this._noise(0.05, 350 + Math.random() * 150, 0.07 * vol, 1);
        break;
      case "hurt":
        this._tone(280, 0.18, 0.3, "square", 140);
        this._noise(0.1, 900, 0.12);
        break;
      case "death":
        this._tone(300, 0.7, 0.35, "square", 60);
        break;
      case "eat":
        this._noise(0.08, 800 + Math.random() * 400, 0.2, 2);
        break;
      case "pop":
        this._tone(700 + Math.random() * 200, 0.06, 0.15, "sine", 1100);
        break;
      case "click":
        this._tone(1000, 0.04, 0.12, "square");
        break;
      case "splash":
        this._noise(0.35, 1000, 0.25 * vol, 0.7);
        break;
      case "swim":
        this._noise(0.2, 700, 0.1 * vol, 0.8);
        break;
      case "fizz": // torch in water? not used much
        this._noise(0.5, 3000, 0.15, 0.5, "highpass");
        break;
      case "zombie": {
        if (!this.ctx || !this.sfxOn) return;
        const c = this.ctx, t = c.currentTime;
        const o = c.createOscillator(); o.type = "sawtooth";
        o.frequency.setValueAtTime(95 + Math.random() * 30, t);
        o.frequency.linearRampToValueAtTime(70, t + 0.7);
        const lfo = c.createOscillator(); lfo.frequency.value = 7 + Math.random() * 4;
        const lfoG = c.createGain(); lfoG.gain.value = 18;
        lfo.connect(lfoG); lfoG.connect(o.frequency);
        const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 500;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.22 * vol, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
        o.connect(f); f.connect(g); g.connect(this.sfxGain);
        o.start(t); lfo.start(t); o.stop(t + 0.8); lfo.stop(t + 0.8);
        break;
      }
      case "cow": {
        if (!this.ctx || !this.sfxOn) return;
        const c = this.ctx, t = c.currentTime;
        const o = c.createOscillator(); o.type = "sawtooth";
        const f0 = 120 + Math.random() * 30;
        o.frequency.setValueAtTime(f0, t);
        o.frequency.linearRampToValueAtTime(f0 * 0.8, t + 0.8);
        const f = c.createBiquadFilter(); f.type = "lowpass";
        f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(300, t + 0.8);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16 * vol, t + 0.1);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
        o.connect(f); f.connect(g); g.connect(this.sfxGain);
        o.start(t); o.stop(t + 0.9);
        break;
      }
      case "pig":
        this._tone(220, 0.12, 0.14 * vol, "square", 180);
        setTimeout(() => this._tone(190, 0.1, 0.1 * vol, "square", 150), 140);
        break;
      case "tool_break":
        this._noise(0.15, 2000, 0.3, 3, "highpass");
        this._tone(400, 0.2, 0.2, "square", 100);
        break;
      case "levelup":
        this._tone(520, 0.12, 0.2, "sine");
        setTimeout(() => this._tone(780, 0.2, 0.2, "sine"), 110);
        break;
    }
  },

  /* ---------- generative ambient music ---------- */
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const schedule = () => {
      this.musicTimer = setTimeout(() => {
        if (this.musicOn && !this.muted && Game.state === "game") this._musicNote();
        schedule();
      }, 6000 + Math.random() * 12000);
    };
    schedule();
  },
  _musicNote() {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    // A minor pentatonic, few octaves
    const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784];
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const freq = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.3 ? 0.5 : 1);
      const o = c.createOscillator(); o.type = "sine"; o.frequency.value = freq;
      const o2 = c.createOscillator(); o2.type = "triangle"; o2.frequency.value = freq * 2.01;
      const g = c.createGain(), g2 = c.createGain();
      const t0 = t + i * (0.4 + Math.random() * 0.8);
      const dur = 3 + Math.random() * 3;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.04, t0 + 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.exponentialRampToValueAtTime(0.012, t0 + 0.8);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.7);
      o.connect(g); g.connect(this.musicGain);
      o2.connect(g2); g2.connect(this.musicGain);
      o.start(t0); o.stop(t0 + dur); o2.start(t0); o2.stop(t0 + dur);
    }
  }
};