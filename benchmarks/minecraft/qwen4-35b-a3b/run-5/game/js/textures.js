/* Procedural texture atlas: every pixel is drawn in code, 16x16 tiles in an 8x8 grid. */
(function () {
  'use strict';

  const TILE = 16;
  const GRID = 8;
  const SIZE = TILE * GRID; // 128

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');

  // deterministic rng per tile
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function px(x, y, r, g, b, a) {
    ctx.fillStyle = 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + (a === undefined ? 1 : a) + ')';
    ctx.fillRect(x, y, 1, 1);
  }

  // fill tile with noisy color
  function noiseFill(tx, ty, base, variation, rand, alpha) {
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const v = (rand() - 0.5) * 2 * variation;
        px(tx * TILE + x, ty * TILE + y,
          base[0] + v, base[1] + v, base[2] + v, alpha);
      }
    }
  }

  const tiles = {};
  let nextTile = 0;
  function defTile(name, draw) {
    const tx = nextTile % GRID, ty = (nextTile / GRID) | 0;
    draw(tx, ty);
    tiles[name] = nextTile;
    nextTile++;
  }

  // --- define tiles -------------------------------------------------------

  defTile('grass_top', (tx, ty) => {
    const r = rng(11);
    noiseFill(tx, ty, [106, 170, 64], 22, r);
    for (let i = 0; i < 24; i++) {
      const x = (r() * TILE) | 0, y = (r() * TILE) | 0;
      px(tx * TILE + x, ty * TILE + y, 88, 150, 50);
    }
  });

  defTile('grass_side', (tx, ty) => {
    const r = rng(12);
    noiseFill(tx, ty, [134, 96, 67], 18, r); // dirt
    for (let x = 0; x < TILE; x++) {
      const depth = 2 + ((r() * 3) | 0);
      for (let y = 0; y < depth; y++) {
        const v = (r() - 0.5) * 30;
        px(tx * TILE + x, ty * TILE + y, 106 + v, 170 + v, 64 + v);
      }
    }
  });

  defTile('dirt', (tx, ty) => {
    const r = rng(13);
    noiseFill(tx, ty, [134, 96, 67], 20, r);
    for (let i = 0; i < 14; i++) {
      const x = (r() * TILE) | 0, y = (r() * TILE) | 0;
      px(tx * TILE + x, ty * TILE + y, 110, 78, 52);
    }
  });

  defTile('stone', (tx, ty) => {
    const r = rng(14);
    noiseFill(tx, ty, [127, 127, 127], 16, r);
    for (let i = 0; i < 8; i++) {
      const x = (r() * TILE) | 0, y = (r() * TILE) | 0;
      px(tx * TILE + x, ty * TILE + y, 105, 105, 105);
      px(tx * TILE + ((x + 1) % TILE), ty * TILE + y, 105, 105, 105);
    }
  });

  defTile('sand', (tx, ty) => {
    const r = rng(15);
    noiseFill(tx, ty, [219, 207, 160], 14, r);
  });

  defTile('water', (tx, ty) => {
    const r = rng(16);
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const w = Math.sin((x + y * 2) * 0.9) * 8 + (r() - 0.5) * 10;
        px(tx * TILE + x, ty * TILE + y, 52 + w, 100 + w, 190 + w, 0.72);
      }
    }
  });

  defTile('log_side', (tx, ty) => {
    const r = rng(17);
    for (let x = 0; x < TILE; x++) {
      const stripe = Math.sin(x * 1.7) * 10;
      for (let y = 0; y < TILE; y++) {
        const v = (r() - 0.5) * 14;
        px(tx * TILE + x, ty * TILE + y, 104 + stripe + v, 78 + stripe * 0.7 + v, 46 + v);
      }
    }
  });

  defTile('log_top', (tx, ty) => {
    const r = rng(18);
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        const ring = Math.sin(d * 1.8) * 12;
        const v = (r() - 0.5) * 10;
        px(tx * TILE + x, ty * TILE + y, 170 + ring + v, 140 + ring + v, 90 + ring + v);
      }
    }
  });

  defTile('leaves', (tx, ty) => {
    const r = rng(19);
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        if (r() < 0.12) { px(tx * TILE + x, ty * TILE + y, 0, 0, 0, 0); continue; } // holes
        const v = (r() - 0.5) * 40;
        px(tx * TILE + x, ty * TILE + y, 58 + v, 128 + v, 40 + v);
      }
    }
  });

  defTile('planks', (tx, ty) => {
    const r = rng(20);
    for (let y = 0; y < TILE; y++) {
      const line = (y % 4 === 3);
      for (let x = 0; x < TILE; x++) {
        const v = (r() - 0.5) * 16;
        if (line) px(tx * TILE + x, ty * TILE + y, 116 + v, 88 + v, 50 + v);
        else px(tx * TILE + x, ty * TILE + y, 158 + v, 126 + v, 74 + v);
      }
    }
  });

  defTile('glass', (tx, ty) => {
    const r = rng(21);
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const edge = (x === 0 || y === 0 || x === TILE - 1 || y === TILE - 1);
        if (edge) px(tx * TILE + x, ty * TILE + y, 190, 220, 230, 0.9);
        else if ((x + y) % 9 === 0 && r() < 0.7) px(tx * TILE + x, ty * TILE + y, 220, 240, 250, 0.5);
        else px(tx * TILE + x, ty * TILE + y, 0, 0, 0, 0);
      }
    }
  });

  defTile('cobblestone', (tx, ty) => {
    const r = rng(22);
    noiseFill(tx, ty, [120, 120, 120], 14, r);
    // darker mortar blobs
    for (let i = 0; i < 10; i++) {
      const cx = (r() * TILE) | 0, cy = (r() * TILE) | 0, rad = 1 + r() * 2;
      for (let y = -3; y <= 3; y++) {
        for (let x = -3; x <= 3; x++) {
          const d = Math.sqrt(x * x + y * y);
          const xx = (cx + x + TILE) % TILE, yy = (cy + y + TILE) % TILE;
          if (d > rad && d < rad + 1.2) px(tx * TILE + xx, ty * TILE + yy, 88, 88, 88);
        }
      }
    }
  });

  function oreTile(name, seed, color) {
    defTile(name, (tx, ty) => {
      const r = rng(seed);
      noiseFill(tx, ty, [127, 127, 127], 16, r);
      for (let i = 0; i < 5; i++) {
        const cx = 1 + ((r() * (TILE - 2)) | 0), cy = 1 + ((r() * (TILE - 2)) | 0);
        px(tx * TILE + cx, ty * TILE + cy, color[0], color[1], color[2]);
        px(tx * TILE + cx + 1, ty * TILE + cy, color[0] - 20, color[1] - 20, color[2] - 20);
        px(tx * TILE + cx, ty * TILE + cy + 1, color[0] - 20, color[1] - 20, color[2] - 20);
        if (r() < 0.6) px(tx * TILE + cx + 1, ty * TILE + cy + 1, color[0], color[1], color[2]);
      }
    });
  }
  oreTile('coal_ore', 23, [40, 40, 40]);
  oreTile('iron_ore', 24, [216, 177, 142]);
  oreTile('gold_ore', 25, [250, 228, 72]);
  oreTile('diamond_ore', 26, [96, 232, 224]);

  defTile('bedrock', (tx, ty) => {
    const r = rng(27);
    noiseFill(tx, ty, [80, 80, 80], 30, r);
    for (let i = 0; i < 10; i++) {
      const x = (r() * TILE) | 0, y = (r() * TILE) | 0;
      px(tx * TILE + x, ty * TILE + y, 40, 40, 40);
      px(tx * TILE + x, ty * TILE + ((y + 1) % TILE), 40, 40, 40);
    }
  });

  defTile('snow', (tx, ty) => {
    const r = rng(28);
    noiseFill(tx, ty, [240, 246, 250], 8, r);
  });

  defTile('gravel', (tx, ty) => {
    const r = rng(29);
    noiseFill(tx, ty, [136, 126, 126], 24, r);
    for (let i = 0; i < 16; i++) {
      const x = (r() * TILE) | 0, y = (r() * TILE) | 0;
      const g = 90 + r() * 60;
      px(tx * TILE + x, ty * TILE + y, g, g, g);
    }
  });

  defTile('brick', (tx, ty) => {
    const r = rng(30);
    for (let y = 0; y < TILE; y++) {
      const row = (y / 4) | 0;
      const offset = (row % 2) * 4;
      for (let x = 0; x < TILE; x++) {
        const mortarY = (y % 4 === 3);
        const mortarX = ((x + offset) % 8 === 7);
        const v = (r() - 0.5) * 18;
        if (mortarY || mortarX) px(tx * TILE + x, ty * TILE + y, 170 + v, 165 + v, 160 + v);
        else px(tx * TILE + x, ty * TILE + y, 150 + v, 68 + v, 50 + v);
      }
    }
  });

  defTile('cactus_side', (tx, ty) => {
    const r = rng(31);
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const edge = (x === 0 || x === TILE - 1);
        const v = (r() - 0.5) * 14;
        if (edge) px(tx * TILE + x, ty * TILE + y, 40 + v, 100 + v, 40 + v);
        else if ((x === 4 || x === 11) && (y % 5 === 2)) px(tx * TILE + x, ty * TILE + y, 200, 210, 170);
        else px(tx * TILE + x, ty * TILE + y, 72 + v, 140 + v, 60 + v);
      }
    }
  });

  defTile('cactus_top', (tx, ty) => {
    const r = rng(32);
    noiseFill(tx, ty, [86, 152, 74], 12, r);
    for (let y = 5; y < 11; y++) {
      for (let x = 5; x < 11; x++) {
        const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        if (d < 3) px(tx * TILE + x, ty * TILE + y, 100, 168, 88);
      }
    }
  });

  defTile('poppy', (tx, ty) => {
    const r = rng(33);
    // transparent background
    ctx.clearRect(tx * TILE, ty * TILE, TILE, TILE);
    for (let y = 8; y < 16; y++) px(tx * TILE + 7 + ((r() - 0.5) * 1.4 | 0), ty * TILE + y, 60, 130, 50);
    px(tx * TILE + 6, ty * TILE + 10, 60, 130, 50);
    px(tx * TILE + 5, ty * TILE + 9, 60, 130, 50);
    px(tx * TILE + 9, ty * TILE + 11, 60, 130, 50);
    px(tx * TILE + 10, ty * TILE + 10, 60, 130, 50);
    const flower = [[6, 4], [7, 3], [8, 4], [5, 5], [9, 5], [7, 5], [6, 6], [8, 6], [7, 7], [7, 4]];
    for (const [x, y] of flower) px(tx * TILE + x, ty * TILE + y, 200, 30, 30);
    px(tx * TILE + 7, ty * TILE + 5, 40, 40, 40);
  });

  defTile('dandelion', (tx, ty) => {
    const r = rng(34);
    ctx.clearRect(tx * TILE, ty * TILE, TILE, TILE);
    for (let y = 8; y < 16; y++) px(tx * TILE + 8 + ((r() - 0.5) * 1.4 | 0), ty * TILE + y, 60, 130, 50);
    px(tx * TILE + 7, ty * TILE + 11, 60, 130, 50);
    px(tx * TILE + 9, ty * TILE + 12, 60, 130, 50);
    const flower = [[7, 4], [8, 4], [6, 5], [7, 5], [8, 5], [9, 5], [7, 6], [8, 6], [8, 3]];
    for (const [x, y] of flower) px(tx * TILE + x, ty * TILE + y, 250, 222, 40);
  });

  defTile('tall_grass', (tx, ty) => {
    const r = rng(35);
    ctx.clearRect(tx * TILE, ty * TILE, TILE, TILE);
    for (let x = 1; x < TILE - 1; x += 2) {
      const h = 5 + ((r() * 8) | 0);
      const lean = ((r() - 0.5) * 2) | 0;
      for (let y = 0; y < h; y++) {
        const v = (r() - 0.5) * 30;
        px(tx * TILE + Math.min(15, Math.max(0, x + ((y / h) * lean | 0))), ty * TILE + 15 - y, 90 + v, 156 + v, 60 + v);
      }
    }
  });

  function woolTile(name, seed, color) {
    defTile(name, (tx, ty) => {
      const r = rng(seed);
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = (r() - 0.5) * 14;
          px(tx * TILE + x, ty * TILE + y, color[0] + v, color[1] + v, color[2] + v);
        }
      }
    });
  }
  woolTile('wool_white', 36, [235, 235, 235]);
  woolTile('wool_red', 37, [160, 40, 36]);
  woolTile('wool_blue', 38, [60, 70, 168]);
  woolTile('wool_green', 39, [72, 120, 40]);
  woolTile('wool_black', 40, [36, 36, 40]);
  woolTile('wool_yellow', 41, [190, 160, 40]);

  // --- exports -------------------------------------------------------------

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;

  const T = 1 / GRID;
  const INSET = 0.02 * T; // avoid bleeding between tiles

  // uv rect of a tile: [u0, v0(bottom), u1, v1(top)]
  function tileUV(name) {
    const idx = tiles[name];
    const tx = idx % GRID, ty = (idx / GRID) | 0;
    const u0 = tx * T + INSET;
    const u1 = (tx + 1) * T - INSET;
    const v1 = 1 - ty * T - INSET;      // top of tile in flipped-v space
    const v0 = 1 - (ty + 1) * T + INSET; // bottom
    return [u0, v0, u1, v1];
  }

  // flat icon (data URL) for UI, from a given tile
  function tileIcon(name, scale) {
    scale = scale || 4;
    const idx = tiles[name];
    const tx = (idx % GRID) * TILE, ty = ((idx / GRID) | 0) * TILE;
    const c = document.createElement('canvas');
    c.width = TILE * scale; c.height = TILE * scale;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(canvas, tx, ty, TILE, TILE, 0, 0, TILE * scale, TILE * scale);
    return c.toDataURL();
  }

  window.Textures = { canvas, texture, tiles, tileUV, tileIcon, TILE, GRID };
})();