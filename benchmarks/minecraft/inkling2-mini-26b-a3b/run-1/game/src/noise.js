// Deterministic noise utilities (hash + value noise + fbm).
// No external assets; everything is derived from the seed.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smooth(t) { return t * t * (3 - 2 * t); }

function hashInt(x, y, z, seed) {
  let h = (x | 0) * 0x27d4eb2d + (y | 0) * 0x165667b1 + (z | 0) * 0x9e3779b1 + (seed | 0) * 0x85ebca6b;
  h = (h ^ (h >>> 15)) * 0x8c2d05c3 | 0;
  h = (h ^ (h >>> 13)) * 0x1b94c0e5 | 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

// Value noise in [0,1)
export function noise2(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = hashInt(ix, iz, 0, seed);
  const b = hashInt(ix + 1, iz, 0, seed);
  const c = hashInt(ix, iz + 1, 0, seed);
  const d = hashInt(ix + 1, iz + 1, 0, seed);
  const ux = smooth(fx), uz = smooth(fz);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function noise3(x, y, z, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = smooth(fx), uy = smooth(fy), uz = smooth(fz);
  const c000 = hashInt(ix, iy, iz, seed);
  const c100 = hashInt(ix + 1, iy, iz, seed);
  const c010 = hashInt(ix, iy + 1, iz, seed);
  const c110 = hashInt(ix + 1, iy + 1, iz, seed);
  const c001 = hashInt(ix, iy, iz + 1, seed);
  const c101 = hashInt(ix + 1, iy, iz + 1, seed);
  const c011 = hashInt(ix, iy + 1, iz + 1, seed);
  const c111 = hashInt(ix + 1, iy + 1, iz + 1, seed);
  const x00 = c000 + (c100 - c000) * ux;
  const x10 = c010 + (c110 - c010) * ux;
  const x01 = c001 + (c101 - c001) * ux;
  const x11 = c011 + (c111 - c011) * ux;
  const y0 = x00 + (x10 - x00) * uy;
  const y1 = x01 + (x11 - x01) * uy;
  return y0 + (y1 - y0) * uz;
}

export function fbm2(x, z, octaves, seed = 0) {
  let sum = 0, amp = 0.5, freq = 1, total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x * freq, z * freq, seed + i * 977) * amp;
    total += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / total; // 0..1
}

export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
