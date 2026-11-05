// Deterministic value-noise + fBm used for terrain and procedural textures.

function hash2i(x, y, seed) {
  const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function smooth01(t) {
  return t * t * (3 - 2 * t);
}

function valueNoise(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = smooth01(xf);
  const v = smooth01(yf);
  const a = hash2i(xi, yi, seed);
  const b = hash2i(xi + 1, yi, seed);
  const c = hash2i(xi, yi + 1, seed);
  const d = hash2i(xi + 1, yi + 1, seed);
  const ab = a + (b - a) * u;
  const cd = c + (d - c) * u;
  const bc = b + (c - b) * u;
  const bd = d + (b - c) * u;
  const abc = ab + (bc - ab) * v;
  const abd = cd + (bd - cd) * v;
  return abc + (abd - abc) * v;
}

function fbm(x, y, seed, octaves) {
  let amp = 1;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  let total = 0;
  const n = octaves || 4;
  for (let i = 0; i < n; i++) {
    total += valueNoise(x * freq, y * freq, seed + i * 101) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return total / norm;
}

// Terrain height in blocks for a given world column (seeded per world).
function terrainHeight(x, z, seed) {
  const n = fbm(x * 0.004, z * 0.004, seed, 5);
  const hills = fbm(x * 0.02, z * 0.02, seed + 7, 3);
  let h = 64 + (n - 0.5) * 68 + (hills - 0.5) * 18;
  return Math.floor(h);
}
