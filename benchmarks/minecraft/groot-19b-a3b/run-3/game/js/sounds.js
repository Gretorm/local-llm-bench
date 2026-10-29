// sounds.js - Procedural sounds using Web Audio API (no original assets)

export class MinecraftSounds {
  constructor() {
    this.ctx = null;
  }

  start() {
    try {
      const W = window;
      const ActxCls = W.AudioContext || W.webkitAudioContext;
      if (!ActxCls) return;
      this.ctx = new ActxCls();
      if (this.ctx.resume) this.ctx.resume();
    } catch (e) {
      console.log('audio init failed', e);
    }
  }

  playWalk() {
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      osc.type = 'oscillator';
      osc.frequency.value = 120 + Math.random() * 60;
      const g = this.ctx.createGain();
      const t = this.ctx.now ? this.ctx.now() : 0;
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(g);
      g.connect(this.ctx);
      osc.start(t);
      osc.stop(t + 0.12);
    } catch (e) {}
  }

  playWater() {
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      osc.frequency.value = 300 + Math.random() * 100;
      const g = this.ctx.createGain();
      const t = this.ctx.now ? this.ctx.now() : 0;
      g.gain.setValueAtTime(0.04, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(this.ctx);
      osc.start(t);
      osc.stop(t + 0.18);
    } catch (e) {}
  }
}
