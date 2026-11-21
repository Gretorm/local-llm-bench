// ------------------------------------------------------------------
// Procedural sound effects via Web Audio (no audio files).
// ----------------------------------------------------------------------
const AudioSys = (() => {
  let ctx = null, master = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function noiseBurst(dur, filterFreq, filterQ, gainVal) {
    if (!ensure()) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = filterQ;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter).connect(gain).connect(master);
    src.start();
  }

  function tone(freq, dur, type, gainVal, bendEnd) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (bendEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, bendEnd), ctx.currentTime + dur);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  return {
    ensure,
    playBreak() { noiseBurst(0.16, 700, 1.2, 0.5); tone(90, 0.09, 'triangle', 0.35, 55); },
    playPlace() { noiseBurst(0.08, 500, 1.5, 0.32); tone(140, 0.08, 'triangle', 0.24, 85); },
    playJump() { tone(240, 0.18, 'triangle', 0.18, 430); },
    playLand() { noiseBurst(0.09, 320, 1.0, 0.20); },
    playClick() { tone(880, 0.04, 'square', 0.10, 620); },
    playHurt() { tone(160, 0.12, 'sawtooth', 0.28, 60); noiseBurst(0.1, 220, 1, 0.26); },
    playToggle() { tone(520, 0.05, 'square', 0.12, 380); },
    playPickup() { tone(1020, 0.06, 'sine', 0.18, 1520); },
  };
})();
