// Procedural sound effects, fully synthesized with WebAudio. No audio files.

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.5;
    this._noiseBuf = null;
  }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    // pre-render a noise buffer
    const len = this.ctx.sampleRate * 1;
    this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this._noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  _noise(duration, filterType, freq, q, gain, rate = 1) {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    src.playbackRate.value = rate;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q || 1;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + duration + 0.05);
  }

  _tone(freq, duration, gain, type = 'sine', slideTo = null) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    const t = this.ctx.currentTime;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g); g.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  // material: stone|grass|wood|sand|glass|wool|gravel
  step(material, alt = false) {
    if (!this.ctx) return;
    const r = 0.9 + Math.random() * 0.2;
    switch (material) {
      case 'stone': this._noise(0.09, 'bandpass', 900 * r, 2, 0.25); break;
      case 'grass': this._noise(0.11, 'lowpass', 700 * r, 1, 0.22); break;
      case 'wood': this._tone(140 * r, 0.09, 0.2, 'triangle'); this._noise(0.07, 'bandpass', 500 * r, 3, 0.12); break;
      case 'sand': this._noise(0.13, 'lowpass', 500 * r, 1, 0.2); break;
      case 'glass': this._tone(1200 * r, 0.06, 0.1, 'square'); break;
      case 'wool': this._noise(0.08, 'lowpass', 300 * r, 1, 0.15); break;
      case 'gravel': this._noise(0.1, 'bandpass', 600 * r, 1.5, 0.25); break;
      default: this._noise(0.1, 'lowpass', 600, 1, 0.2);
    }
  }

  dig(material) {
    if (!this.ctx) return;
    const r = 0.85 + Math.random() * 0.3;
    this._noise(0.12, 'bandpass', 400 * r + 200, 2, 0.3);
    if (material === 'wood') this._tone(90 * r, 0.1, 0.15, 'triangle');
    if (material === 'stone') this._tone(200 * r, 0.08, 0.1, 'square');
  }

  breakBlock(material) {
    if (!this.ctx) return;
    this._noise(0.25, 'lowpass', 800, 1, 0.5);
    this._tone(160, 0.15, 0.25, 'triangle', 60);
    if (material === 'glass') {
      this._tone(2500, 0.2, 0.15, 'square');
      this._noise(0.2, 'highpass', 3000, 1, 0.3);
    }
  }

  place(material) {
    if (!this.ctx) return;
    this._noise(0.12, 'lowpass', 600, 1, 0.4);
    this._tone(110, 0.1, 0.2, 'triangle', 70);
  }

  jump() { this._noise(0.08, 'lowpass', 400, 1, 0.15); }
  fall() { this._noise(0.15, 'lowpass', 250, 1, 0.5); this._tone(80, 0.15, 0.3, 'sine', 40); }
  splash() {
    this._noise(0.4, 'lowpass', 1200, 0.7, 0.5);
    this._noise(0.3, 'highpass', 800, 0.5, 0.2);
  }
  swim() { this._noise(0.2, 'lowpass', 600, 1, 0.15); }
  click() { this._tone(800, 0.05, 0.15, 'square'); }
  hurt() { this._tone(300, 0.2, 0.3, 'sawtooth', 120); }
  death() { this._tone(400, 0.8, 0.35, 'sawtooth', 60); }
}

export const audio = new AudioEngine();