/* ============ util.js : math, seeded RNG, noise ============ */
"use strict";

const U = {
  clamp: (v, a, b) => v < a ? a : (v > b ? b : v),
  lerp: (a, b, t) => a + (b - a) * t,
  smoothstep: (a, b, x) => { const t = U.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); },
  // 32-bit integer hash -> [0,1)
  hash2: function (x, y, seed) {
    let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    h = (h ^ (h >> 13)) | 0; h = Math.imul(h, 1274126177); h = (h ^ (h >> 16)) | 0;
    return (h >>> 0) / 4294967296;
  },
  hash3: function (x, y, z, seed) {
    let h = (x * 374761393 + y * 668265263 + z * 2147483423 + seed * 1442695041) | 0;
    h = (h ^ (h >> 13)) | 0; h = Math.imul(h, 1274126177); h = (h ^ (h >> 16)) | 0;
    return (h >>> 0) / 4294967296;
  },
  // Deterministic PRNG (mulberry32)
  rng: function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
  hashString: function (s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
};

/* ---- Value noise with smootherstep interpolation (fast, tileable enough) ---- */
function makeNoise2D(seed) {
  const S = seed | 0;
  function val(x, y) { return U.hash2(x, y, S); }
  return function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const a = val(xi, yi), b = val(xi + 1, yi), c = val(xi, yi + 1), d = val(xi + 1, yi + 1);
    return U.lerp(U.lerp(a, b, u), U.lerp(c, d, u), v); // [0,1]
  };
}
function makeNoise3D(seed) {
  const S = seed | 0;
  function val(x, y, z) { return U.hash3(x, y, z, S); }
  return function (x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const w = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
    const c000 = val(xi, yi, zi), c100 = val(xi + 1, yi, zi), c010 = val(xi, yi + 1, zi), c110 = val(xi + 1, yi + 1, zi);
    const c001 = val(xi, yi, zi + 1), c101 = val(xi + 1, yi, zi + 1), c011 = val(xi, yi + 1, zi + 1), c111 = val(xi + 1, yi + 1, zi + 1);
    const x00 = U.lerp(c000, c100, u), x10 = U.lerp(c010, c110, u), x01 = U.lerp(c001, c101, u), x11 = U.lerp(c011, c111, u);
    return U.lerp(U.lerp(x00, x10, v), U.lerp(x01, x11, v), w); // [0,1]
  };
}

/* fractal brownian motion, returns [0,1] */
function fbm2(noise, x, y, octaves, lac, gain) {
  lac = lac || 2; gain = gain || 0.5;
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * freq, y * freq);
    norm += amp; amp *= gain; freq *= lac;
  }
  return sum / norm;
}
function fbm3(noise, x, y, z, octaves, lac, gain) {
  lac = lac || 2; gain = gain || 0.5;
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * freq, y * freq, z * freq);
    norm += amp; amp *= gain; freq *= lac;
  }
  return sum / norm;
}

/* Simple 1D value noise for flicker etc. */
function noise1(seed) {
  const n = makeNoise2D(seed);
  return x => n(x, 0.5);
}