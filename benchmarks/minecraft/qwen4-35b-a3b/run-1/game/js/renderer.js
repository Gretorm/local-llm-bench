// WebGL2 renderer: chunk meshes, sky (sun/moon/stars/clouds), selection box,
// mining crack overlay, first-person held block, and simple mobs.

import { buildAtlas, getUV } from './textures.js';
import { BLOCKS } from './blocks.js';
import {
  mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt, mat4TranslateScale,
  mat4RotateXYZ, frustumPlanes, aabbInFrustum, sub3, add3, scale3, cross3, normalize3, length3,
} from './mathx.js';
import { WORLD_HEIGHT, CHUNK_SIZE } from './world.js';

const STRIDE = 7; // px,py,pz, u,v,emissive,shade

const CHUNK_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aUV;
layout(location=2) in float aShade;
uniform mat4 uVP;
out vec3 vUV;
out float vShade;
out vec3 vWorld;
void main() {
  vUV = aUV;
  vShade = aShade;
  vWorld = aPos;
  gl_Position = uVP * vec4(aPos, 1.0);
}`;

const CHUNK_FS = `#version 300 es
precision highp float;
in vec3 vUV;
in float vShade;
in vec3 vWorld;
uniform sampler2D uTex;
uniform int uPass;      // 0 opaque, 1 alpha-test, 2 blend
uniform float uDay;
uniform float uGlow;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform vec3 uCam;
out vec4 fragColor;
void main() {
  vec4 t = texture(uTex, vUV.xy);
  if (uPass == 1 && t.a < 0.5) discard;
  vec3 c = t.rgb * (vShade * uDay + vUV.z * uGlow);
  float d = length(vWorld - uCam);
  float fog = clamp((d - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  c = mix(c, uFogColor, fog);
  fragColor = vec4(c, t.a);
}`;

const SKYQUAD_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUV;
uniform mat4 uVP;
out vec2 vUV;
out vec3 vWorld;
void main() { vUV = aUV; vWorld = aPos; gl_Position = uVP * vec4(aPos, 1.0); }`;

const SKYQUAD_FS = `#version 300 es
precision highp float;
in vec2 vUV;
in vec3 vWorld;
uniform sampler2D uTex;
uniform vec3 uTint;
uniform float uAlpha;
uniform float uRepeat;
out vec4 fragColor;
void main() {
  vec4 t = texture(uTex, vUV * uRepeat);
  fragColor = vec4(t.rgb * uTint, t.a * uAlpha);
}`;

const STAR_VS = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uVP;
uniform float uSize;
out float vSeed;
void main() {
  vSeed = fract(sin(dot(aPos.xy, vec2(12.9898, 78.233))) * 43758.5453);
  gl_Position = uVP * vec4(aPos, 1.0);
  gl_PointSize = uSize;
}`;

const STAR_FS = `#version 300 es
precision highp float;
in float vSeed;
uniform float uAlpha;
uniform vec3 uTint;
out vec4 fragColor;
void main() {
  float tw = 0.6 + 0.4 * sin(vSeed * 91.0);
  fragColor = vec4(uTint, uAlpha * tw);
}`;

const LINE_VS = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uVP;
void main() { gl_Position = uVP * vec4(aPos, 1.0); }`;

const LINE_FS = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 fragColor;
void main() { fragColor = uColor; }`;

const MOB_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
uniform mat4 uVP;
uniform mat4 uModel;
out vec3 vNormal;
void main() {
  vNormal = mat3(uModel) * aNormal;
  gl_Position = uVP * uModel * vec4(aPos, 1.0);
}`;

const MOB_FS = `#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uColor;
uniform float uDay;
uniform vec3 uLightDir;
out vec4 fragColor;
void main() {
  float nd = max(dot(normalize(vNormal), uLightDir), 0.0);
  float shade = 0.55 + 0.45 * nd;
  fragColor = vec4(uColor * shade * (0.35 + 0.65 * uDay), 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error('Shader error: ' + gl.getShaderInfoLog(s) + '\n' + src);
  }
  return s;
}
function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error('Program error: ' + gl.getProgramInfoLog(p));
  }
  return p;
}
function uniforms(gl, prog, names) {
  const u = {};
  for (const n of names) u[n] = gl.getUniformLocation(prog, n);
  return u;
}

// ------------------------------------------------------------------ generated sky sprites
function makeSunTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const x = c.getContext('2d');
  for (let y = 0; y < 16; y++) for (let px = 0; px < 16; px++) {
    const d = Math.max(Math.abs(px - 7.5), Math.abs(y - 7.5)) / 8;
    const v = 255 - d * 40;
    x.fillStyle = `rgb(${v},${240 - d * 50},${170 - d * 80})`;
    x.fillRect(px, y, 1, 1);
  }
  return c;
}
function makeMoonTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const x = c.getContext('2d');
  x.fillStyle = 'rgb(216,220,230)';
  x.fillRect(0, 0, 16, 16);
  x.fillStyle = 'rgb(178,184,198)';
  x.fillRect(3, 3, 3, 2); x.fillRect(9, 5, 4, 3); x.fillRect(5, 10, 2, 3); x.fillRect(11, 11, 2, 2);
  x.fillStyle = 'rgb(236,240,248)';
  x.fillRect(1, 1, 2, 2); x.fillRect(12, 2, 2, 2);
  return c;
}
function makeCloudTexture() {
  const N = 128;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d');
  x.clearRect(0, 0, N, N);
  let seed = 20260101;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  // tileable blobs: draw each at 9 wrapped positions
  for (let i = 0; i < 90; i++) {
    const bx = rnd() * N, by = rnd() * N, r = 6 + rnd() * 18;
    const a = 0.25 + rnd() * 0.5;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const cx = bx + ox * N, cy = by + oy * N;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  }
  // sharpen
  const img = x.getImageData(0, 0, N, N);
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3];
    img.data[i + 3] = a > 90 ? Math.min(255, a * 1.4) : 0;
  }
  x.putImageData(img, 0, 0);
  return c;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: true });
    if (!gl) throw new Error('WebGL2 not supported');
    this.gl = gl;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(0.5, 0.7, 0.95, 1);

    this.atlas = buildAtlas();
    this.atlasTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.texSun = this._tex(makeSunTexture());
    this.texMoon = this._tex(makeMoonTexture());
    this.texCloud = this._tex(makeCloudTexture(), true);

    this.progChunk = program(gl, CHUNK_VS, CHUNK_FS);
    this.uChunk = uniforms(gl, this.progChunk, ['uVP', 'uTex', 'uPass', 'uDay', 'uGlow', 'uFogColor', 'uFogNear', 'uFogFar', 'uCam']);
    this.progSky = program(gl, SKYQUAD_VS, SKYQUAD_FS);
    this.uSky = uniforms(gl, this.progSky, ['uVP', 'uTex', 'uTint', 'uAlpha', 'uRepeat']);
    this.progStar = program(gl, STAR_VS, STAR_FS);
    this.uStar = uniforms(gl, this.progStar, ['uVP', 'uSize', 'uAlpha', 'uTint']);
    this.progLine = program(gl, LINE_VS, LINE_FS);
    this.uLine = uniforms(gl, this.progLine, ['uVP', 'uColor']);
    this.progMob = program(gl, MOB_VS, MOB_FS);
    this.uMob = uniforms(gl, this.progMob, ['uVP', 'uModel', 'uColor', 'uDay', 'uLightDir']);

    this.chunkBuffers = new Map(); // key -> {pass: {vao, count}}
    this.heldMeshes = new Map();   // blockId -> Float32Array
    this.crackMeshes = new Map();  // "x,y,z,stage" -> Float32Array

    // unit quad (world space, XY plane) for sun/moon
    this.quadVAO = this._vao(new Float32Array([
      -0.5, -0.5, 0, 0, 0,
      0.5, -0.5, 0, 1, 0,
      0.5, 0.5, 0, 1, 1,
      -0.5, -0.5, 0, 0, 0,
      0.5, 0.5, 0, 1, 1,
      -0.5, 0.5, 0, 0, 1,
    ]), [0, 1, 2], 'skyquad');

    // stars
    const starCount = 450;
    const starData = new Float32Array(starCount * 3);
    let s = 12345;
    const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let i = 0; i < starCount; i++) {
      const th = rnd() * Math.PI * 2;
      const ph = Math.acos(2 * rnd() - 1);
      starData[i * 3] = Math.sin(ph) * Math.cos(th);
      starData[i * 3 + 1] = Math.abs(Math.cos(ph));
      starData[i * 3 + 2] = Math.sin(ph) * Math.sin(th);
    }
    this.starVAO = this._vao(starData, null, 'stars');
    this.starCount = starCount;

    // unit cube with normals (mobs + selection)
    this.cubeVAO = this._cubeVAO();

    // dynamic buffers
    this.selBuf = gl.createBuffer();
    this.crackBuf = gl.createBuffer();

    this._tmp = {
      proj: new Float32Array(16), view: new Float32Array(16), vp: new Float32Array(16),
      model: new Float32Array(16), m2: new Float32Array(16),
    };
  }

  _tex(canvas, repeat = false) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    const f = repeat ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (repeat) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    return t;
  }

  _vao(data, indices, layout) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    if (layout === 'skyquad') {
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    } else {
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    }
    if (indices) {
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return vao;
  }

  _cubeVAO() {
    const gl = this.gl;
    // 6 faces, each 2 triangles, with normals. positions 0..1 cube
    const faces = [
      { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
      { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
      { n: [0, 1, 0], v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
      { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
      { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
      { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
    ];
    const pos = [], nrm = [];
    for (const f of faces) {
      const q = [f.v[0], f.v[1], f.v[2], f.v[0], f.v[2], f.v[3]];
      for (const p of q) { pos.push(...p); nrm.push(...f.n); }
    }
    const data = new Float32Array(pos.length + nrm.length);
    data.set(pos, 0);
    data.set(nrm, pos.length);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindVertexArray(null);
    return vao;
  }

  resize() {
    const c = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(c.clientWidth * dpr), h = Math.floor(c.clientHeight * dpr);
    if (c.width !== w || c.height !== h) {
      c.width = w; c.height = h;
    }
    this.gl.viewport(0, 0, w, h);
  }

  // ---------------------------------------------------------------- chunk meshes
  uploadChunk(key, mesh) {
    const gl = this.gl;
    const old = this.chunkBuffers.get(key);
    if (old) {
      for (const pass of ['opaque', 'cutout', 'water', 'cross']) {
        if (old[pass]) gl.deleteVertexArray(old[pass]);
      }
    }
    const entry = {};
    for (const pass of ['opaque', 'cutout', 'water', 'cross']) {
      const data = mesh[pass];
      if (!data || data.length === 0) { entry[pass] = null; continue; }
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE * 4, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE * 4, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, STRIDE * 4, 24);
      entry[pass] = { vao, count: data.length / STRIDE };
    }
    this.chunkBuffers.set(key, entry);
  }

  freeChunk(key) {
    const gl = this.gl;
    const old = this.chunkBuffers.get(key);
    if (old) {
      for (const pass of ['opaque', 'cutout', 'water', 'cross']) {
        if (old[pass]) gl.deleteVertexArray(old[pass]);
      }
      this.chunkBuffers.delete(key);
    }
  }

  // ---------------------------------------------------------------- held block cube
  heldMesh(blockId) {
    if (this.heldMeshes.has(blockId)) return this.heldMeshes.get(blockId);
    const def = BLOCKS[blockId];
    if (!def) return null;
    const verts = [];
    const faceTex = [def.side, def.side, def.top, def.bottom || def.top, def.side, def.side];
    const shades = [0.75, 0.75, 1.0, 0.55, 0.85, 0.85];
    const cornerSets = [
      [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
      [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
      [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
      [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
      [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
      [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    ];
    const uvCorners = [[1, 0], [0, 0], [0, 1], [1, 1]]; // for side/top mapping
    for (let fi = 0; fi < 6; fi++) {
      const uv = getUV(faceTex[fi]);
      const cs = cornerSets[fi];
      const order = [0, 1, 2, 0, 2, 3];
      // map corner -> uv: use (index along face quad)
      const uvSet = [[uv.u0, uv.v1], [uv.u1, uv.v1], [uv.u1, uv.v0], [uv.u0, uv.v0]];
      for (const oi of order) {
        verts.push(...cs[oi], ...uvSet[oi], 0, shades[fi]);
      }
    }
    const data = new Float32Array(verts);
    this.heldMeshes.set(blockId, data);
    return data;
  }

  // ---------------------------------------------------------------- crack overlay
  crackMesh(x, y, z, stage) {
    const key = x + ',' + y + ',' + z + ',' + stage;
    if (this.crackMeshes.has(key)) return this.crackMeshes.get(key);
    if (this.crackMeshes.size > 64) this.crackMeshes.clear();
    const uv = getUV('crack' + Math.min(6, stage));
    const s = 1.004;
    const o = (v) => [x + 0.5 + (v - 0.5) * s, y + 0.5 + (v - 0.5) * s, z + 0.5 + (v - 0.5) * s];
    const cornerSets = [
      [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
      [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
      [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
      [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
      [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
      [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    ];
    const uvSet = [[uv.u0, uv.v1], [uv.u1, uv.v1], [uv.u1, uv.v0], [uv.u0, uv.v0]];
    const verts = [];
    for (let fi = 0; fi < 6; fi++) {
      const cs = cornerSets[fi].map(o);
      for (const oi of [0, 1, 2, 0, 2, 3]) {
        verts.push(...cs[oi], ...uvSet[oi], 0, 1.0);
      }
    }
    const data = new Float32Array(verts);
    this.crackMeshes.set(key, data);
    return data;
  }

  // ---------------------------------------------------------------- main draw
  draw(state) {
    const gl = this.gl;
    const { camera, day, glow, fogColor, fogNear, fogFar, underwater } = state;
    this.resize();

    const aspect = this.canvas.width / this.canvas.height;
    const proj = mat4Perspective(70 * Math.PI / 180, aspect, 0.1, 600, this._tmp.proj);
    const eye = camera.eye;
    const dir = camera.dir;
    const view = mat4LookAt(eye, add3(eye, dir), [0, 1, 0], this._tmp.view);
    const vp = mat4Multiply(proj, view, this._tmp.vp);
    const planes = frustumPlanes(vp);

    gl.clearColor(fogColor[0], fogColor[1], fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // ---- sky (drawn first, depth off, alpha blended)
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // stars
    if (day < 0.55) {
      const starAlpha = Math.min(1, (0.55 - day) / 0.4);
      gl.useProgram(this.progStar);
      gl.bindVertexArray(this.starVAO);
      // rotate stars around Y with time
      const ang = state.time * Math.PI * 2;
      const c = Math.cos(ang), sn = Math.sin(ang);
      const rot = new Float32Array(16);
      rot[0] = c; rot[2] = sn; rot[8] = -sn; rot[10] = c;
      gl.uniformMatrix4fv(this.uStar.uVP, false, mat4Multiply(vp, rot, this._tmp.m2));
      gl.uniform1f(this.uStar.uSize, 2.5);
      gl.uniform1f(this.uStar.uAlpha, starAlpha * 0.9);
      gl.uniform3f(this.uStar.uTint, 0.9, 0.95, 1.0);
      gl.drawArrays(gl.POINTS, 0, this.starCount);
    }

    // sun & moon (ang matches computeSky: time 0 = sunrise, 0.25 = noon)
    const ang = state.time * Math.PI * 2;
    const sunDir = normalize3([Math.cos(ang), Math.sin(ang), 0.25]);
    const moonDir = scale3(sunDir, -1);
    const dist = 480;
    gl.useProgram(this.progSky);
    gl.bindVertexArray(this.quadVAO);
    const right = normalize3(cross3(dir, [0, 1, 0]));
    const up = cross3(right, dir);
    const drawSkyQuad = (tex, dirv, size, tint, alpha, repeat) => {
      const cx = eye[0] + dirv[0] * dist, cy = eye[1] + dirv[1] * dist, cz = eye[2] + dirv[2] * dist;
      const data = new Float32Array([
        cx - right[0] * size / 2 - up[0] * size / 2, cy - right[1] * size / 2 - up[1] * size / 2, cz - right[2] * size / 2 - up[2] * size / 2, 0, 0,
        cx + right[0] * size / 2 - up[0] * size / 2, cy + right[1] * size / 2 - up[1] * size / 2, cz + right[2] * size / 2 - up[2] * size / 2, 1, 0,
        cx + right[0] * size / 2 + up[0] * size / 2, cy + right[1] * size / 2 + up[1] * size / 2, cz + right[2] * size / 2 + up[2] * size / 2, 1, 1,
        cx - right[0] * size / 2 - up[0] * size / 2, cy - right[1] * size / 2 - up[1] * size / 2, cz - right[2] * size / 2 - up[2] * size / 2, 0, 0,
        cx + right[0] * size / 2 + up[0] * size / 2, cy + right[1] * size / 2 + up[1] * size / 2, cz + right[2] * size / 2 + up[2] * size / 2, 1, 1,
        cx - right[0] * size / 2 + up[0] * size / 2, cy - right[1] * size / 2 + up[1] * size / 2, cz - right[2] * size / 2 + up[2] * size / 2, 0, 1,
      ]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._skyBuf || (this._skyBuf = gl.createBuffer()));
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(this.uSky.uTex, 0);
      gl.uniformMatrix4fv(this.uSky.uVP, false, vp);
      gl.uniform3fv(this.uSky.uTint, tint);
      gl.uniform1f(this.uSky.uAlpha, alpha);
      gl.uniform1f(this.uSky.uRepeat, repeat || 1);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    if (sunDir[1] > -0.15) {
      drawSkyQuad(this.texSun, sunDir, 60, [1, 1, 1], Math.min(1, 0.4 + day), 1);
    }
    if (moonDir[1] > -0.15 && day < 0.6) {
      drawSkyQuad(this.texMoon, moonDir, 45, [1, 1, 1], Math.min(1, 0.7 - day), 1);
    }
    // clouds
    if (state.cloudY !== undefined) {
      const cy = state.cloudY;
      const size = 900;
      const px = Math.round(eye[0]), pz = Math.round(eye[2]);
      const data = new Float32Array([
        px - size / 2, cy, pz - size / 2, 0, 0,
        px + size / 2, cy, pz - size / 2, 1, 0,
        px + size / 2, cy, pz + size / 2, 1, 1,
        px - size / 2, cy, pz - size / 2, 0, 0,
        px + size / 2, cy, pz + size / 2, 1, 1,
        px - size / 2, cy, pz + size / 2, 0, 1,
      ]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._cloudBuf || (this._cloudBuf = gl.createBuffer()));
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texCloud);
      gl.uniform1i(this.uSky.uTex, 0);
      gl.uniformMatrix4fv(this.uSky.uVP, false, vp);
      const ct = 0.75 + 0.25 * day;
      gl.uniform3f(this.uSky.uTint, ct, ct, ct + 0.02);
      gl.uniform1f(this.uSky.uAlpha, 0.55);
      gl.uniform1f(this.uSky.uRepeat, size / 128);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);

    // ---- terrain chunks
    gl.useProgram(this.progChunk);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(this.uChunk.uTex, 0);
    gl.uniformMatrix4fv(this.uChunk.uVP, false, vp);
    gl.uniform1f(this.uChunk.uDay, day);
    gl.uniform1f(this.uChunk.uGlow, glow);
    gl.uniform3fv(this.uChunk.uFogColor, fogColor);
    gl.uniform1f(this.uChunk.uFogNear, fogNear);
    gl.uniform1f(this.uChunk.uFogFar, fogFar);
    gl.uniform3fv(this.uChunk.uCam, eye);

    const CS = CHUNK_SIZE;
    const sorted = [];
    for (const [key, chunk] of state.world.chunks) {
      const entry = this.chunkBuffers.get(key);
      if (!entry) continue;
      const minX = chunk.cx * CS, minZ = chunk.cz * CS;
      if (!aabbInFrustum(planes, minX, 0, minZ, minX + CS, WORLD_HEIGHT, minZ + CS)) continue;
      sorted.push({ key, entry, dist: (chunk.cx + 0.5) * CS - eye[0] + (chunk.cz + 0.5) * CS - eye[2] });
    }
    // water last: two passes
    const drawPass = (passName, passId, blend) => {
      gl.uniform1i(this.uChunk.uPass, passId);
      if (blend) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      }
      for (const item of sorted) {
        const p = item.entry[passName];
        if (!p) continue;
        gl.bindVertexArray(p.vao);
        gl.drawArrays(gl.TRIANGLES, 0, p.count);
      }
      if (blend) {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }
    };
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.CULL_FACE);
    drawPass('opaque', 0, false);
    drawPass('cutout', 1, false);
    gl.disable(gl.CULL_FACE);
    drawPass('cross', 1, false);
    gl.enable(gl.CULL_FACE);
    drawPass('water', 2, true);

    // ---- mobs
    if (state.mobs && state.mobs.length > 0) {
      gl.useProgram(this.progMob);
      gl.uniformMatrix4fv(this.uMob.uVP, false, vp);
      gl.uniform1f(this.uMob.uDay, day);
      gl.uniform3fv(this.uMob.uLightDir, [0.4, 0.8, 0.3]);
      gl.bindVertexArray(this.cubeVAO);
      for (const mob of state.mobs) {
        for (const box of mob.boxes) {
          gl.uniformMatrix4fv(this.uMob.uModel, false, box.mat);
          gl.uniform3fv(this.uMob.uColor, box.color);
          gl.drawArrays(gl.TRIANGLES, 0, 36);
        }
      }
      gl.uniformMatrix4fv(this.uMob.uVP, false, vp);
    }

    // ---- selection box + crack overlay
    if (state.selection) {
      const s = state.selection;
      gl.useProgram(this.progLine);
      gl.uniformMatrix4fv(this.uLine.uVP, false, vp);
      gl.uniform4f(this.uLine.uColor, 0, 0, 0, 0.85);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.selBuf);
      const e = 0.004;
      const x0 = s.x - e, y0 = s.y - e, z0 = s.z - e, x1 = s.x + 1 + e, y1 = s.y + 1 + e, z1 = s.z + 1 + e;
      const seg = [
        x0, y0, z0, x1, y0, z0, x1, y0, z0, x1, y0, z1,
        x1, y0, z1, x0, y0, z1, x0, y0, z1, x0, y0, z0,
        x0, y1, z0, x1, y1, z0, x1, y1, z0, x1, y1, z1,
        x1, y1, z1, x0, y1, z1, x0, y1, z1, x0, y1, z0,
        x0, y0, z0, x0, y1, z0, x1, y0, z0, x1, y1, z0,
        x1, y0, z1, x1, y1, z1, x0, y0, z1, x0, y1, z1,
      ];
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(seg), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
      gl.drawArrays(gl.LINES, 0, 24);

      if (s.progress > 0) {
        const stage = Math.min(6, Math.floor(s.progress * 7));
        const data = this.crackMesh(s.x, s.y, s.z, stage);
        gl.useProgram(this.progChunk);
        gl.uniform1i(this.uChunk.uPass, 2);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.CULL_FACE);
        const vao = this._crackVAO(data);
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
        gl.disable(gl.BLEND);
        gl.enable(gl.CULL_FACE);
      }
    }

    // ---- held block (first person)
    if (state.heldBlock && state.heldBlock.id !== 0) {
      const data = this.heldMesh(state.heldBlock.id);
      if (data) {
        gl.useProgram(this.progChunk);
        gl.uniform1i(this.uChunk.uPass, 0);
        gl.uniformMatrix4fv(this.uChunk.uVP, false, vp);
        gl.uniform1f(this.uChunk.uDay, Math.max(day, 0.5));
        gl.uniform1f(this.uChunk.uGlow, glow);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.clear(gl.DEPTH_BUFFER_BIT); // hand always on top? no: keep simple
        gl.enable(gl.DEPTH_TEST);
        // model matrix in view space
        const swing = state.swing || 0;
        const bob = state.bob || 0;
        const m = new Float32Array(16);
        const s = 0.32;
        // view-space transform: translate then rotate for swing
        const cs = Math.cos(swing), ss = Math.sin(swing);
        m[0] = cs; m[1] = ss * 0.3; m[2] = -ss; m[3] = 0;
        m[4] = 0; m[5] = 1; m[6] = 0; m[7] = 0;
        m[8] = ss; m[9] = -ss * 0.3; m[10] = cs; m[11] = 0;
        m[12] = 0.55; m[13] = -0.42 + bob * 0.03; m[14] = -0.8; m[15] = 1;
        // scale
        const sm = mat4TranslateScale(0, 0, 0, s, s, s);
        const mm = mat4Multiply(m, sm, this._tmp.m2);
        // apply in view space: final = vp * mm? mm is in view space already
        gl.uniformMatrix4fv(this.uChunk.uVP, false, mm);
        // note: we replaced uVP with view-space model; chunk FS uses vWorld for fog -> set cam far
        gl.uniform1f(this.uChunk.uFogFar, 1000);
        gl.uniform1f(this.uChunk.uFogNear, 900);
        const vao = this._heldVAO(data);
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.enable(gl.CULL_FACE);
      }
    }
  }

  _heldVAO(data) {
    const gl = this.gl;
    if (!this._heldVaoCache) this._heldVaoCache = new Map();
    let vao = this._heldVaoCache.get(data);
    if (!vao) {
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE * 4, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE * 4, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, STRIDE * 4, 24);
      this._heldVaoCache.set(data, vao);
    }
    gl.bindVertexArray(null);
    return vao;
  }

  _crackVAO(data) {
    const gl = this.gl;
    if (!this._crackVaoCache) this._crackVaoCache = new Map();
    let vao = this._crackVaoCache.get(data);
    if (!vao) {
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE * 4, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE * 4, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, STRIDE * 4, 24);
      this._crackVaoCache.set(data, vao);
    }
    gl.bindVertexArray(null);
    return vao;
  }
}