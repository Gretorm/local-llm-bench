/* util.js — math, noise, RNG, matrix helpers. No DOM dependencies. */
(function (root) {
  "use strict";

  const U = {};

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smoothstep = (t) => t * t * (3 - 2 * t);

  // Deterministic 32-bit integer hash (murmur-ish finalizer)
  U.hashI = function (x, y, z, seed) {
    let h = seed | 0;
    h = Math.imul(h ^ (x | 0), 0x27d4eb2d);
    h = Math.imul(h ^ (y | 0), 0x85ebca77);
    h = Math.imul(h ^ (z | 0), 0xc2b2ae3d);
    h ^= h >>> 15;
    h = Math.imul(h, 0x27d4eb2d);
    h ^= h >>> 13;
    return h;
  };

  // Deterministic float in [0,1)
  U.hashF = function (x, y, z, seed) {
    return (U.hashI(x, y, z, seed) >>> 0) / 4294967296;
  };

  U.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // String -> 32-bit seed
  U.seedFromString = function (s) {
    s = String(s);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  // ---- Value noise (2D / 3D), deterministic from integer seed ----
  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }

  U.noise2 = function (x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = fade(xf), v = fade(yf);
    const a = U.hashF(xi, yi, 0, seed);
    const b = U.hashF(xi + 1, yi, 0, seed);
    const c = U.hashF(xi, yi + 1, 0, seed);
    const d = U.hashF(xi + 1, yi + 1, 0, seed);
    return U.lerp(U.lerp(a, b, u), U.lerp(c, d, u), v);
  };

  U.noise3 = function (x, y, z, seed) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = fade(xf), v = fade(yf), w = fade(zf);
    const c000 = U.hashF(xi, yi, zi, seed);
    const c100 = U.hashF(xi + 1, yi, zi, seed);
    const c010 = U.hashF(xi, yi + 1, zi, seed);
    const c110 = U.hashF(xi + 1, yi + 1, zi, seed);
    const c001 = U.hashF(xi, yi, zi + 1, seed);
    const c101 = U.hashF(xi + 1, yi, zi + 1, seed);
    const c011 = U.hashF(xi, yi + 1, zi + 1, seed);
    const c111 = U.hashF(xi + 1, yi + 1, zi + 1, seed);
    const x00 = U.lerp(c000, c100, u), x10 = U.lerp(c010, c110, u);
    const x01 = U.lerp(c001, c101, u), x11 = U.lerp(c011, c111, u);
    const y0 = U.lerp(x00, x10, v), y1 = U.lerp(x01, x11, v);
    return U.lerp(y0, y1, w);
  };

  // Fractal Brownian motion, returns ~[0,1]
  U.fbm2 = function (x, y, seed, octaves, lacunarity, gain) {
    octaves = octaves || 4; lacunarity = lacunarity || 2.0; gain = gain || 0.5;
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * U.noise2(x * freq, y * freq, seed + i * 1013);
      norm += amp;
      amp *= gain; freq *= lacunarity;
    }
    return sum / norm;
  };

  U.fbm3 = function (x, y, z, seed, octaves, lacunarity, gain) {
    octaves = octaves || 3; lacunarity = lacunarity || 2.0; gain = gain || 0.5;
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * U.noise3(x * freq, y * freq, z * freq, seed + i * 1013);
      norm += amp;
      amp *= gain; freq *= lacunarity;
    }
    return sum / norm;
  };

  // ---- Minimal mat4 (column-major, like OpenGL) ----
  const M = {};
  M.create = function () {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  };
  M.identity = function (out) {
    out.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    return out;
  };
  M.perspective = function (out, fovYRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovYRad / 2);
    out[0] = f / aspect; out[1] = 0; out[2] = 0; out[3] = 0;
    out[4] = 0; out[5] = f; out[6] = 0; out[7] = 0;
    out[8] = 0; out[9] = 0; out[11] = -1;
    out[10] = (far + near) / (near - far);
    out[12] = 0; out[13] = 0; out[15] = 0;
    out[14] = (2 * far * near) / (near - far);
    return out;
  };
  M.multiply = function (out, a, b) {
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  };
  // View matrix from camera position + yaw/pitch (FPS style)
  M.viewFPS = function (out, px, py, pz, yaw, pitch) {
    // forward vector
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const fx = sy * cp, fy = -sp, fz = -cy * cp; // yaw=0 looks toward -Z
    // right = forward x up(0,1,0)
    const rx = -fz, ry = 0, rz = fx; // cross(f, up) => (f.z*1-0, ..., ) normalized (already unit since f horizontal component unit)
    const rlen = Math.hypot(rx, ry, rz) || 1;
    const nx = rx / rlen, ny = ry / rlen, nz = rz / rlen;
    // up = right x forward
    const ux = ny * fz - nz * fy;
    const uy = nz * fx - nx * fz;
    const uz = nx * fy - ny * fx;
    out[0] = nx; out[1] = ux; out[2] = -fx; out[3] = 0;
    out[4] = ny; out[5] = uy; out[6] = -fy; out[7] = 0;
    out[8] = nz; out[9] = uz; out[10] = -fz; out[11] = 0;
    out[12] = -(nx * px + ny * py + nz * pz);
    out[13] = -(ux * px + uy * py + uz * pz);
    out[14] = (fx * px + fy * py + fz * pz);
    out[15] = 1;
    return out;
  };
  M.translate = function (out, x, y, z) {
    M.identity(out);
    out[12] = x; out[13] = y; out[14] = z;
    return out;
  };
  M.rotateY = function (out, rad) {
    const s = Math.sin(rad), c = Math.cos(rad);
    M.identity(out);
    out[0] = c; out[2] = -s;
    out[8] = s; out[10] = c;
    return out;
  };
  M.rotateX = function (out, rad) {
    const s = Math.sin(rad), c = Math.cos(rad);
    M.identity(out);
    out[5] = c; out[6] = s;
    out[9] = -s; out[10] = c;
    return out;
  };
  M.invert = function (out, m) {
    // General 4x4 inverse (Gauss-Jordan)
    const inv = new Float32Array(16);
    inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[2] * m[11] - m[13] * m[3] * m[10];
    inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[2] * m[11] + m[12] * m[3] * m[10];
    inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[1] * m[11] - m[12] * m[3] * m[9];
    inv[12] = -m[4] * m[9] * m[13] + m[4] * m[10] * m[13] + m[8] * m[5] * m[11] - m[8] * m[6] * m[11] - m[12] * m[1] * m[10] + m[12] * m[2] * m[9];
    inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[0] * m[11] + m[13] * m[1] * m[10];
    inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[0] * m[11] - m[12] * m[1] * m[10];
    inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[0] * m[11] + m[12] * m[1] * m[9];
    inv[13] = m[0] * m[9] * m[13] - m[0] * m[10] * m[13] - m[8] * m[1] * m[11] + m[8] * m[2] * m[11] + m[12] * m[0] * m[10] - m[12] * m[2] * m[9];
    inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[0] * m[7] - m[13] * m[1] * m[6];
    inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[0] * m[7] + m[12] * m[1] * m[6];
    inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
    inv[14] = -m[0] * m[5] * m[13] + m[0] * m[6] * m[13] + m[4] * m[1] * m[11] - m[4] * m[2] * m[11] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
    inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[0] * m[7] + m[9] * m[1] * m[6];
    inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[0] * m[7] - m[8] * m[1] * m[6];
    inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[0] * m[7] + m[8] * m[1] * m[5];
    inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[0] * m[6] - m[8] * m[2] * m[5];
    let det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
    if (det === 0) return null;
    det = 1.0 / det;
    for (let i = 0; i < 16; i++) out[i] = inv[i] * det;
    return out;
  };
  M.transformPoint = function (out, m, p) {
    const x = p[0], y = p[1], z = p[2];
    out[0] = m[0] * x + m[4] * y + m[8] * z + m[12];
    out[1] = m[1] * x + m[5] * y + m[9] * z + m[13];
    out[2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    out[3] = m[3] * x + m[7] * y + m[11] * z + m[15];
    return out;
  };
  U.M = M;

  // Frustum planes from proj*view (Gribb-Hartmann style on column-major m)
  // Returns array of 6 planes [a,b,c,d] (normal + dist), point inside if dot+n*d >= 0 for all.
  U.extractFrustum = function (m) {
    // m = proj * view (column-major). Rows of the combined matrix:
    const planes = [];
    const get = (r, c) => m[c * 4 + r];
    const push = (a, b, c, d) => {
      const len = Math.hypot(a, b, c) || 1;
      planes.push([a / len, b / len, c / len, d / len]);
    };
    // left: row3+row0, right: row3-row0, bottom: row3+row1, top: row3-row1, near: row3+row2, far: row3-row2
    push(get(3, 0) + get(0, 0), get(3, 1) + get(0, 1), get(3, 2) + get(0, 2), get(3, 3) + get(0, 3));
    push(get(3, 0) - get(0, 0), get(3, 1) - get(0, 1), get(3, 2) - get(0, 2), get(3, 3) - get(0, 3));
    push(get(3, 0) + get(1, 0), get(3, 1) + get(1, 1), get(3, 2) + get(1, 2), get(3, 3) + get(1, 3));
    push(get(3, 0) - get(1, 0), get(3, 1) - get(1, 1), get(3, 2) - get(1, 2), get(3, 3) - get(1, 3));
    push(get(3, 0) + get(2, 0), get(3, 1) + get(2, 1), get(3, 2) + get(2, 2), get(3, 3) + get(2, 3));
    push(get(3, 0) - get(2, 0), get(3, 1) - get(2, 1), get(3, 2) - get(2, 2), get(3, 3) - get(2, 3));
    return planes;
  };
  U.aabbInFrustum = function (planes, minx, miny, minz, maxx, maxy, maxz) {
    for (let i = 0; i < 6; i++) {
      const p = planes[i];
      // pick the positive vertex
      const x = p[0] >= 0 ? maxx : minx;
      const y = p[1] >= 0 ? maxy : miny;
      const z = p[2] >= 0 ? maxz : minz;
      if (p[0] * x + p[1] * y + p[2] * z + p[3] < 0) return false;
    }
    return true;
  };

  U.facingFromYaw = function (yaw) {
    // yaw=0 -> -Z (north in our convention)
    const dirs = ["north (-Z)", "west (-X)", "south (+Z)", "east (+X)"];
    let a = ((yaw % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    // yaw increases turning right (east)
    const idx = Math.round(a / (Math.PI / 2)) % 4;
    return dirs[idx];
  };

  root.U = U;
  if (typeof module !== "undefined" && module.exports) module.exports = U;
})(typeof window !== "undefined" ? window : globalThis);