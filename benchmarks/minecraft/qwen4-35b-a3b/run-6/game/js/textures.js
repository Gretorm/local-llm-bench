"use strict";
/*
 * textures.js — Every texture of the game is generated at runtime on a canvas.
 * They are packed in a 8x8 atlas of 16x16 pixel tiles (128x128 px total).
 * No file from any existing game is used: each tile is drawn pixel by pixel
 * from deterministic hash noise and simple shapes.
 */

const ATLAS_TILES_PER_SIDE = 8;
const TILE_PX = 16;
const ATLAS_PX = ATLAS_TILES_PER_SIDE * TILE_PX; // 128

const TextureAtlas = {
  canvas: null,
  ctx: null,
  texture: null,
  tileIndex: {},   // name -> tile index
  iconCache: {},   // block id -> data URL

  // ---- small drawing helpers ---------------------------------------------
  _hash(x, y, seed) { return hash2i(x, y, seed); },

  // value noise with bilinear + smoothstep interpolation, in [0,1]
  _vnoise(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const h = (a, b) => this._hash(a, b, seed);
    const v00 = h(xi, yi), v10 = h(xi + 1, yi), v01 = h(xi, yi + 1), v11 = h(xi + 1, yi + 1);
    return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
  },

  // ---- tile painters: each returns [r,g,b,a] for pixel (x,y) of the tile --
  painters: {
    grass_top(x, y) {
      const n = this._hash(x, y, 11) * 0.65 + this._vnoise(x * 0.55, y * 0.55, 12) * 0.35;
      const speck = this._hash(x, y, 99) > 0.92 ? -22 : 0;
      const g = 148 + n * 44 + speck;
      return [g * 0.62, g, g * 0.5, 255];
    },
    grass_side(x, y) {
      const cap = 2 + Math.floor(this._vnoise(x * 0.85, 3.7, 21) * 3.2);
      if (y <= cap) {
        const n = this._hash(x, y, 11);
        const g = 140 + n * 50;
        return [g * 0.62, g, g * 0.5, 255];
      }
      return this.painters.dirt.call(this, x, y);
    },
    dirt(x, y) {
      const n = this._hash(x, y, 31) * 0.6 + this._vnoise(x * 0.5, y * 0.5, 32) * 0.4;
      const dark = this._hash(x, y, 77) > 0.88 ? -26 : 0;
      const b = 96 + n * 42 + dark;
      return [b * 1.24, b * 0.94, b * 0.66, 255];
    },
    stone(x, y) {
      const n = this._vnoise(x * 0.45, y * 0.45, 41);
      const s = this._hash(x, y, 42);
      const v = 118 + n * 22 + (s - 0.5) * 14;
      return [v, v, v * 1.02, 255];
    },
    cobblestone(x, y) {
      // winding dark mortar lines over gray stones
      const m = this._vnoise(x * 0.5, y * 0.5, 51);
      const cell = this._vnoise(x * 0.24 + m * 1.4, y * 0.24 + m * 1.4, 52);
      const mortar = (m > 0.44 && m < 0.56) || cell > 0.78;
      const s = this._hash(x, y, 53);
      let v = 112 + s * 26 + cell * 20;
      if (mortar) v *= 0.55;
      return [v, v, v * 1.03, 255];
    },
    sand(x, y) {
      const n = this._hash(x, y, 61) * 0.7 + this._vnoise(x * 0.6, y * 0.6, 62) * 0.3;
      const v = 200 + n * 34;
      return [v, v * 0.95, v * 0.72, 255];
    },
    log_side(x, y) {
      // vertical bark fibers
      const fiber = this._hash(x, y, 71);
      const stripe = this._vnoise(x * 1.7, 5.5, 72);
      let v = 92 + stripe * 34 + (fiber - 0.5) * 18;
      if (x === 0 || x === 15) v *= 0.72;
      if (this._hash(x, y, 79) > 0.93) v *= 0.7; // knots
      return [v * 1.06, v * 0.82, v * 0.55, 255];
    },
    log_top(x, y) {
      const dx = x - 7.5, dy = y - 7.5;
      const d = Math.sqrt(dx * dx + dy * dy);
      const ring = Math.sin(d * 2.4) * 0.5 + 0.5;
      let v = 128 + ring * 30 + (this._hash(x, y, 81) - 0.5) * 10;
      if (d > 6.6) v *= 0.74; // bark rim
      return [v * 1.02, v * 0.8, v * 0.55, 255];
    },
    leaves(x, y) {
      const r = this._hash(x, y, 91);
      if (r > 0.9) return [0, 0, 0, 0]; // holes
      const n = this._vnoise(x * 0.6, y * 0.6, 92);
      const dark = this._hash(x, y, 93) > 0.8 ? 0.7 : 1;
      const g = 108 + n * 62;
      return [g * 0.42 * dark, g * dark, g * 0.4 * dark, 255];
    },
    planks(x, y) {
      const row = y >> 2;
      if (y % 4 === 0) { // separator between planks
        const v = 96;
        return [v * 1.1, v * 0.86, v * 0.58, 255];
      }
      const tone = 0.9 + this._hash(row, 7, 101) * 0.2;
      const grain = this._vnoise(x * 0.35 + row * 5, y * 1.4, 102);
      const v = (150 + grain * 40) * tone;
      return [v * 1.08, v * 0.84, v * 0.56, 255];
    },
    glass(x, y) {
      if (x === 0 || x === 15 || y === 0 || y === 15) return [218, 236, 240, 255];
      if ((x === 1 || x === 14) && y > 2 && y < 13) return [218, 236, 240, 140];
      if ((y === 1 || y === 14) && x > 2 && x < 13) return [218, 236, 240, 140];
      // diagonal shine
      const d = x - y;
      if (d === 3 || d === 4) return [240, 250, 252, 110];
      if (d === -9) return [240, 250, 252, 80];
      return [0, 0, 0, 0];
    },
    water(x, y) {
      const wave = this._vnoise(x * 0.55, y * 0.3, 111);
      const fine = this._hash(x, y, 112);
      const v = 0.85 + wave * 0.3 + fine * 0.08;
      return [46 * v, 108 * v, 205 * v, 255];
    },
    bedrock(x, y) {
      const n = this._vnoise(x * 0.7, y * 0.7, 121);
      const s = this._hash(x, y, 122);
      let v = 28 + n * 40 + s * 34;
      if (s > 0.9) v = 96;
      if (s < 0.12) v = 18;
      return [v, v, v * 1.05, 255];
    },
    coal_ore(x, y) {
      const base = this.painters.stone.call(this, x, y);
      const blob = this._vnoise(x * 0.62 + 3.1, y * 0.62 + 7.7, 131);
      if (blob > 0.6) {
        const v = 26 + this._hash(x, y, 132) * 18;
        return [v, v, v * 1.1, 255];
      }
      if (blob > 0.54) return [70, 70, 74, 255];
      return base;
    },
    iron_ore(x, y) {
      const base = this.painters.stone.call(this, x, y);
      const blob = this._vnoise(x * 0.62 + 13.3, y * 0.62 + 2.9, 141);
      if (blob > 0.62) {
        const v = 0.85 + this._hash(x, y, 142) * 0.3;
        return [196 * v, 158 * v, 128 * v, 255];
      }
      if (blob > 0.56) return [150, 130, 116, 255];
      return base;
    },
    snow(x, y) {
      const n = this._hash(x, y, 151) * 0.7 + this._vnoise(x * 0.5, y * 0.5, 152) * 0.3;
      const v = 236 + n * 19;
      return [v * 0.98, v, Math.min(255, v * 1.05), 255];
    },
    snow_side(x, y) {
      const cap = 2 + Math.floor(this._vnoise(x * 0.8, 8.2, 161) * 2.6);
      if (y <= cap) return this.painters.snow.call(this, x, y);
      return this.painters.dirt.call(this, x, y);
    },
    cactus_side(x, y) {
      let v;
      const n = this._hash(x, y, 171);
      if (x === 0 || x === 15) v = 0.7;
      else if (x === 1 || x === 14) v = 0.85;
      else v = 1;
      // spines in a regular pattern
      const spine = (x % 5 === 2) && (y % 5 === 2);
      const g = (110 + n * 30) * v;
      if (spine) return [222, 232, 190, 255];
      return [g * 0.5, g, g * 0.44, 255];
    },
    cactus_top(x, y) {
      const dx = x - 7.5, dy = y - 7.5;
      const d = Math.sqrt(dx * dx + dy * dy);
      const n = this._hash(x, y, 181);
      let g = 128 + n * 24;
      if (d > 6.4) g *= 0.72;
      else if (d < 2.2) g *= 1.12;
      return [g * 0.5, g, g * 0.44, 255];
    },
    gravel(x, y) {
      const cell = this._vnoise(x * 0.55, y * 0.55, 191);
      const s = this._hash(x, y, 192);
      const pebble = cell > 0.55;
      let v = 108 + s * 40 + cell * 24;
      if (pebble) { v *= 1.06; }
      return [v, v * (pebble ? 0.98 : 0.94), v * (pebble ? 0.96 : 0.9), 255];
    },
    tall_grass(x, y) {
      // a few wavy blades on transparent background
      for (let i = 0; i < 5; i++) {
        const ax = 1.5 + i * 3.1 + this._hash(i, 3, 201) * 1.6;
        const hgt = 7 + Math.floor(this._hash(i, 9, 202) * 7);
        const top = 15 - hgt;
        if (y < top) continue;
        const sway = Math.round(Math.sin((15 - y) * 0.55 + i * 2.1) * 1.6);
        const bx = Math.round(ax + sway);
        if (x === bx) {
          const g = 130 + this._hash(x, y, 203) * 60;
          const tip = y < top + 2 ? 1.15 : 1;
          return [g * 0.5 * tip, g * tip, g * 0.42 * tip, 255];
        }
      }
      return [0, 0, 0, 0];
    },
    flower_red(x, y) {
      // stem
      if (x === 8 && y >= 8) {
        const sway = y > 12 ? 1 : 0;
        if (x + sway === 8 || x === 8) return [70, 130, 60, 255];
      }
      if (x === 7 && y >= 12) return [70, 130, 60, 255]; // little leaf sway
      // petals around (8, 5.5)
      const dx = x - 8, dy = y - 5.5;
      const d = Math.sqrt(dx * dx + dy * dy * 1.4);
      if (d <= 1.2) return [250, 214, 80, 255];       // yellow center
      if (d <= 2.7) {
        const n = this._hash(x, y, 211);
        return [200 + n * 40, 44 + n * 20, 40, 255];  // red petals
      }
      return [0, 0, 0, 0];
    },
    flower_yellow(x, y) {
      if (x === 8 && y >= 8) return [70, 130, 60, 255];
      if (x === 9 && y >= 11) return [70, 130, 60, 255];
      const dx = x - 8, dy = y - 5.5;
      const d = Math.sqrt(dx * dx + dy * dy * 1.4);
      if (d <= 1.1) return [240, 150, 40, 255];
      if (d <= 2.6) {
        const n = this._hash(x, y, 221);
        return [238 + n * 17, 200 + n * 20, 60, 255];
      }
      return [0, 0, 0, 0];
    },
    brick(x, y) {
      const row = y >> 2;
      const off = (row % 2) * 4;
      const mortarH = (y % 4) === 0;
      const mortarV = ((x + off) % 8) === 0;
      if (mortarH || mortarV) {
        const v = 168 + this._hash(x, y, 231) * 16;
        return [v, v * 0.96, v * 0.92, 255];
      }
      const n = this._hash(x, y, 232);
      return [150 + n * 36, 62 + n * 18, 52 + n * 12, 255];
    },
    stone_bricks(x, y) {
      const row = y >> 3;
      const off = (row % 2) * 4;
      const mortarH = (y % 3) === 0;
      const mortarV = ((x + off) % 8) === 0;
      if (mortarH || mortarV) {
        const v = 96 + this._hash(x, y, 241) * 14;
        return [v, v, v * 1.02, 255];
      }
      const n = this._vnoise(x * 0.5, y * 0.5, 242);
      const v = 122 + n * 20 + this._hash(x, y, 243) * 10;
      return [v, v, v * 1.03, 255];
    },
    mossy_cobble(x, y) {
      const base = this.painters.cobblestone.call(this, x, y);
      const m = this._vnoise(x * 0.4 + 9, y * 0.4 + 4, 251);
      if (m > 0.58) {
        const g = 96 + this._hash(x, y, 252) * 44;
        return [g * 0.45, g * 0.8, g * 0.4, 255];
      }
      return base;
    },
    obsidian(x, y) {
      const n = this._vnoise(x * 0.5, y * 0.5, 261);
      const s = this._hash(x, y, 262);
      let v = 22 + n * 16 + s * 8;
      if (s > 0.94) { v += 60; } // rare purple glint
      return [v * 1.25, v * 0.9, v * 1.7, 255];
    },
  },

  // ---- atlas construction --------------------------------------------------
  init() {
    if (this.canvas) return this.texture;
    const names = [
      "grass_top", "grass_side", "dirt", "stone", "cobblestone", "sand",
      "log_side", "log_top", "leaves", "planks", "glass", "water",
      "bedrock", "coal_ore", "iron_ore", "snow",
      "snow_side", "cactus_side", "cactus_top", "gravel",
      "tall_grass", "flower_red", "flower_yellow", "brick",
      "stone_bricks", "mossy_cobble", "obsidian",
    ];
    this.canvas = document.createElement("canvas");
    this.canvas.width = ATLAS_PX;
    this.canvas.height = ATLAS_PX;
    this.ctx = this.canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, ATLAS_PX, ATLAS_PX);

    names.forEach((name, idx) => {
      this.tileIndex[name] = idx;
      const tx = (idx % ATLAS_TILES_PER_SIDE) * TILE_PX;
      const ty = Math.floor(idx / ATLAS_TILES_PER_SIDE) * TILE_PX;
      const painter = this.painters[name];
      const img = this.ctx.createImageData(TILE_PX, TILE_PX);
      for (let y = 0; y < TILE_PX; y++) {
        for (let x = 0; x < TILE_PX; x++) {
          const c = painter.call(this, x, y);
          const o = (y * TILE_PX + x) * 4;
          img.data[o] = clamp(c[0], 0, 255);
          img.data[o + 1] = clamp(c[1], 0, 255);
          img.data[o + 2] = clamp(c[2], 0, 255);
          img.data[o + 3] = c[3] === undefined ? 255 : clamp(c[3], 0, 255);
        }
      }
      this.ctx.putImageData(img, tx, ty);
    });

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    return this.texture;
  },

  // UV coordinates for a point (u,v) in [0,1] of a tile, v=1 = top of tile.
  // Half-texel inset avoids sampling neighbors with nearest filtering.
  uvForTile(idx, u, v) {
    const tx = idx % ATLAS_TILES_PER_SIDE;
    const ty = Math.floor(idx / ATLAS_TILES_PER_SIDE);
    const px = tx * TILE_PX + 0.5 + u * (TILE_PX - 1);
    const py = ty * TILE_PX + 0.5 + (1 - v) * (TILE_PX - 1);
    return [px / ATLAS_PX, 1 - py / ATLAS_PX];
  },

  // Average color of a tile (for particles), [r,g,b] in 0..1
  tileAverage(idx) {
    const tx = (idx % ATLAS_TILES_PER_SIDE) * TILE_PX;
    const ty = Math.floor(idx / ATLAS_TILES_PER_SIDE) * TILE_PX;
    const img = this.ctx.getImageData(tx, ty, TILE_PX, TILE_PX);
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < img.data.length; i += 4) {
      if (img.data[i + 3] < 128) continue;
      r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++;
    }
    if (!n) return [0.5, 0.5, 0.5];
    return [r / n / 255, g / n / 255, b / n / 255];
  },

  // Isometric block icon for the UI (hotbar / inventory), as data URL.
  blockIcon(block) {
    if (!block || !block.tileIdx) return null; // e.g. air — nothing to draw
    if (this.iconCache[block.id] !== undefined) return this.iconCache[block.id];
    const S = 48;
    const c = document.createElement("canvas");
    c.width = S; c.height = S;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;

    const tileXY = (idx) => [(idx % ATLAS_TILES_PER_SIDE) * TILE_PX, Math.floor(idx / ATLAS_TILES_PER_SIDE) * TILE_PX];

    // Maps the tile square onto a parallelogram:
    // P(x,y) = O + x*A + y*D  with x,y in [0,1]; y=0 is the TOP of the tile.
    const drawFace = (tileIdx, A, D, O, shade) => {
      const [tx, ty] = tileXY(tileIdx);
      g.save();
      g.setTransform(
        A[0] / TILE_PX, A[1] / TILE_PX,
        D[0] / TILE_PX, D[1] / TILE_PX,
        O[0], O[1]
      );
      // NB: dest must be TILE_PX-sized in user space (the transform divides by
      // TILE_PX). A 1x1 dest hits a Chrome rasterizer bug with nearest-neighbor
      // + transformed drawImage and renders almost nothing.
      g.drawImage(this.canvas, tx, ty, TILE_PX, TILE_PX, 0, 0, TILE_PX, TILE_PX);
      if (shade < 1) {
        g.fillStyle = "rgba(0,0,0," + (1 - shade).toFixed(3) + ")";
        g.fillRect(0, 0, TILE_PX, TILE_PX);
      }
      g.restore();
    };

    if (block.cross) {
      // flat tile for plants
      const [tx, ty] = tileXY(block.tileIdx.side);
      g.drawImage(this.canvas, tx, ty, TILE_PX, TILE_PX, 4, 4, S - 8, S - 8);
    } else {
      const w = S * 0.44, h = S * 0.25; // half-width / half-height of top diamond
      const fh = S * 0.42;              // side face height
      const cx = S / 2, cyTop = S * 0.08;
      const L = [cx - w, cyTop + h], T = [cx, cyTop], R = [cx + w, cyTop + h], B = [cx, cyTop + 2 * h];

      // top face: P = C + (u-.5)*Eu + (v-.5)*Ev, Eu=(w,-h) L->T, Ev=(w,h) L->B
      const C = [cx, cyTop + h];
      const Eu = [w, -h], Ev = [w, h];
      drawFace(block.tileIdx.top, Eu, Ev, [C[0] - 0.5 * (Eu[0] + Ev[0]), C[1] - 0.5 * (Eu[1] + Ev[1])], 1.0);
      // left face: from L, u along L->B, y downward
      drawFace(block.tileIdx.side, [w, h], [0, fh], L, 0.8);
      // right face: from B, u along B->R, y downward
      drawFace(block.tileIdx.side, [w, -h], [0, fh], B, 0.62);
    }
    const url = c.toDataURL();
    this.iconCache[block.id] = url;
    return url;
  },
};