/* ============================================================
 * noise.js — seeded simplex noise (2D/3D) + fbm helpers
 * Based on the classic Stefan Gustavson / Joseph Terrace
 * implementation, re-written for this project.
 * All randomness is derived from a single integer seed, so a
 * seed fully determines the world.
 * ============================================================ */
'use strict';

function Noise(seed) {
  this.seed = seed | 0;
  this.p = new Uint8Array(512);
  this.perm = new Uint8Array(256);
  this.reseed(this.seed);
}

Noise.prototype.reseed = function (seed) {
  this.seed = seed | 0;
  // xorshift32 PRNG to shuffle the permutation table
  let s = (this.seed ^ 0x9e3779b9) | 0;
  if (s === 0) s = 0x6d2b79f5;
  const rnd = () => {
    s ^= s << 13; s |= 0;
    s ^= s >>> 17;
    s ^= s << 5; s |= 0;
    return (s >>> 0) / 4294967296;
  };
  for (let i = 0; i < 256; i++) this.perm[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = this.perm[i]; this.perm[i] = this.perm[j]; this.perm[j] = t;
  }
  for (let i = 0; i < 512; i++) this.p[i] = this.perm[i & 255];
};

const GRAD3 = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
];

function dot2(g, x, y) { return g[0] * x + g[1] * y; }
function dot3(g, x, y, z) { return g[0] * x + g[1] * y + g[2] * z; }

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;
const F3 = 1 / 3;
const G3 = 1 / 6;

Noise.prototype.simplex2 = function (xin, yin) {
  const p = this.p;
  let n0 = 0, n1 = 0, n2 = 0;
  const s = (xin + yin) * F2;
  const i = Math.floor(xin + s), j = Math.floor(yin + s);
  const t = (i + j) * G2;
  const X0 = i - t, Y0 = j - t;
  const x0 = xin - X0, y0 = yin - Y0;
  let i1, j1;
  if (x0 > y0) { i1 = 1; j1 = 0; } else { i1 = 0; j1 = 1; }
  const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
  const ii = i & 255, jj = j & 255;
  let t0 = 0.5 - x0 * x0 - y0 * y0;
  if (t0 > 0) { t0 *= t0; n0 = t0 * t0 * dot2(GRAD3[p[ii + p[jj]] % 12], x0, y0); }
  let t1 = 0.5 - x1 * x1 - y1 * y1;
  if (t1 > 0) { t1 *= t1; n1 = t1 * t1 * dot2(GRAD3[p[ii + i1 + p[jj + j1]] % 12], x1, y1); }
  let t2 = 0.5 - x2 * x2 - y2 * y2;
  if (t2 > 0) { t2 *= t2; n2 = t2 * t2 * dot2(GRAD3[p[ii + 1 + p[jj + 1]] % 12], x2, y2); }
  return 70 * (n0 + n1 + n2); // ~[-1, 1]
};

Noise.prototype.simplex3 = function (xin, yin, zin) {
  const p = this.p;
  let n0 = 0, n1 = 0, n2 = 0, n3 = 0;
  const s = (xin + yin + zin) * F3;
  const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
  const t = (i + j + k) * G3;
  const X0 = i - t, Y0 = j - t, Z0 = k - t;
  const x0 = xin - X0, y0 = yin - Y0, z0 = zin - Z0;
  let i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) {
    if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
    else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
  } else {
    if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
  }
  const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
  const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
  const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
  const ii = i & 255, jj = j & 255, kk = k & 255;
  let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
  if (t0 > 0) { t0 *= t0; const g = GRAD3[p[ii + p[jj + p[kk]]] % 12]; n0 = t0 * t0 * dot3(g, x0, y0, z0); }
  let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
  if (t1 > 0) { t1 *= t1; const g = GRAD3[p[ii + i1 + p[jj + j1 + p[kk + k1]]] % 12]; n1 = t1 * t1 * dot3(g, x1, y1, z1); }
  let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
  if (t2 > 0) { t2 *= t2; const g = GRAD3[p[ii + i2 + p[jj + j2 + p[kk + k2]]] % 12]; n2 = t2 * t2 * dot3(g, x2, y2, z2); }
  let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
  if (t3 > 0) { t3 *= t3; const g = GRAD3[p[ii + 1 + p[jj + 1 + p[kk + 1]]] % 12]; n3 = t3 * t3 * dot3(g, x3, y3, z3); }
  return 32 * (n0 + n1 + n2 + n3); // ~[-1, 1]
};

/* Fractional Brownian motion: sum of octaves of simplex noise.
 * Returns roughly [-1, 1]. */
Noise.prototype.fbm2 = function (x, y, octaves, lacunarity, gain) {
  octaves = octaves || 4; lacunarity = lacunarity || 2; gain = gain || 0.5;
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * this.simplex2(x * freq, y * freq);
    norm += amp;
    amp *= gain; freq *= lacunarity;
  }
  return sum / norm;
};

Noise.prototype.fbm3 = function (x, y, z, octaves, lacunarity, gain) {
  octaves = octaves || 3; lacunarity = lacunarity || 2; gain = gain || 0.5;
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * this.simplex3(x * freq, y * freq, z * freq);
    norm += amp;
    amp *= gain; freq *= lacunarity;
  }
  return sum / norm;
};

/* Deterministic 2D integer hash -> [0,1). Used for per-block
 * decisions (trees, flowers, ore blobs) so they are stable. */
function hash2(x, z, seed) {
  let h = (x * 374761393 + z * 668265263 + seed * 2246822519) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177) | 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

function hash3(x, y, z, seed) {
  let h = (x * 374761393 + y * 1103515245 + z * 668265263 + seed * 2246822519) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177) | 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}