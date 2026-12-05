// Seeded noise utilities: value noise, Perlin-style gradient noise, fBm.
// Everything is deterministic for a given seed.

export function hashSeed(seed) {
  seed = seed | 0;
  let h = seed ^ 0x1f123bb5;
  h = (h ^ 0x6f4c1b17) >>> 0;
  return h >>> 0;
}

export class RNG {
  constructor(seed) { this.s = hashSeed(seed); }
  next() { // xorshift32
    let s = this.s;
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17; s >>>= 0;
    s ^= s << 5; s >>>= 0;
    this.s = s;
    return s / 4294967296;
  }
  int(max) { return Math.floor(this.next() * max); }
  range(a, b) { return a + this.next() * (b - a); }
}

// Deterministic per-coordinate hash in [0,1)
export function hash2(x, z, seed) {
  let h = (x | 0) * 374761329 + (z | 0) * 668265263 + (seed | 0) * 982451653;
  h = (h ^ (h >> 13)) >>> 0;
  h = (h * 1274126177) >>> 0;
  h = (h ^ (h >> 16)) >>> 0;
  return h / 4294967296;
}

export function hash3(x, y, z, seed) {
  let h = (x | 0) * 374761329 + (y | 0) * 2246822519 + (z | 0) * 668265263 + (seed | 0) * 982451653;
  h = (h ^ (h >> 13)) >>> 0;
  h = (h * 1274126177) >>> 0;
  h = (h ^ (h >> 16)) >>> 0;
  return h / 4294967296;
}

const GRAD3 = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
];

export class Perlin {
  constructor(seed) {
    const rng = new RNG(seed);
    this.perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = rng.int(i + 1);
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
  }

  fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }

  noise3(x, y, z) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const p = this.perm;
    const u = this.fade(x), v = this.fade(y), w = this.fade(z);
    const A = p[X] + Y, B = p[X + 1] + Y;
    const g = (gi, dx, dy, dz) => {
      const g3 = GRAD3[gi % 12];
      return g3[0] * dx + g3[1] * dy + g3[2] * dz;
    };
    const AA = p[A] & 15, AB = p[A + 1] & 15, BA = p[B] & 15, BB = p[B + 1] & 15;
    const lerp = (a, b, t) => a + t * (b - a);
    const n000 = g(AA, x, y, z);
    const n100 = g(BA, x - 1, y, z);
    const n010 = g(AB, x, y - 1, z);
    const n110 = g(BB, x - 1, y - 1, z);
    const n001 = g(p[A + 256] & 15, x, y, z - 1);
    const n101 = g(p[B + 256] & 15, x - 1, y, z - 1);
    const n011 = g(p[A + 257] & 15, x, y - 1, z - 1);
    const n111 = g(p[B + 257] & 15, x - 1, y - 1, z - 1);
    return lerp(
      lerp(lerp(n000, n100, u), lerp(n010, n110, u), v),
      lerp(lerp(n001, n101, u), lerp(n011, n111, u), v),
      w
    ); // roughly in [-1,1]
  }

  noise2(x, y) { return this.noise3(x, y, 0.5); }

  fbm2(x, y, octaves, lacunarity = 2, gain = 0.5) {
    let sum = 0, amp = 1, freq = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += this.noise2(x * freq, y * freq) * amp;
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }

  fbm3(x, y, z, octaves, lacunarity = 2, gain = 0.5) {
    let sum = 0, amp = 1, freq = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += this.noise3(x * freq, y * freq, z * freq) * amp;
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }
}

// Smooth step / clamp helpers used by terrain code
export const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}