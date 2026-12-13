/* renderer.js — raw WebGL renderer: chunks, sky, clouds, entities, particles, viewmodel. */
(function (root) {
  "use strict";

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error("Shader compile error: " + log + "\n" + src);
    }
    return sh;
  }

  function program(gl, vsSrc, fsSrc, attribs) {
    const p = gl.createProgram();
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
    attribs.forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(p);
      throw new Error("Program link error: " + log);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return p;
  }

  const MAIN_VS = `
    attribute vec3 aPos;
    attribute vec2 aUV;
    attribute float aLight;
    uniform mat4 uProj, uView, uModel;
    varying vec2 vUV;
    varying float vLight;
    varying float vDist;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vec4 vp = uView * wp;
      vDist = length(vp.xyz);
      vUV = aUV;
      vLight = aLight;
      gl_Position = uProj * vp;
    }
  `;

  const MAIN_FS = `
    precision mediump float;
    varying vec2 vUV;
    varying float vLight;
    varying float vDist;
    uniform sampler2D uAtlas;
    uniform float uDay;
    uniform float uAlphaTest;
    uniform vec4 uTint;
    uniform vec3 uFogColor;
    uniform float uFogNear, uFogFar;
    void main() {
      vec4 tex = texture2D(uAtlas, vUV);
      if (uAlphaTest > 0.5 && tex.a < 0.5) discard;
      vec3 col = tex.rgb * vLight * uDay * uTint.rgb;
      float fog = clamp((vDist - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
      col = mix(col, uFogColor, fog);
      gl_FragColor = vec4(col, tex.a * uTint.a);
    }
  `;

  const SKY_VS = `
    attribute vec2 aPos;
    varying vec2 vNdc;
    void main() {
      vNdc = aPos;
      gl_Position = vec4(aPos, 0.999, 1.0);
    }
  `;

  const SKY_FS = `
    precision mediump float;
    varying vec2 vNdc;
    uniform vec3 uRight, uUp, uFwd, uSunDir;
    uniform float uTanHalf, uAspect, uDay;
    float hash3(vec3 p) {
      return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
    }
    void main() {
      vec3 ray = normalize(uFwd + uRight * vNdc.x * uTanHalf * uAspect + uUp * vNdc.y * uTanHalf);
      float day = uDay;
      vec3 dayZenith = vec3(0.44, 0.62, 0.92);
      vec3 dayHorizon = vec3(0.70, 0.82, 0.97);
      vec3 nightZenith = vec3(0.008, 0.015, 0.05);
      vec3 nightHorizon = vec3(0.04, 0.06, 0.13);
      float h = clamp(ray.y, 0.0, 1.0);
      vec3 zen = mix(nightZenith, dayZenith, day);
      vec3 hor = mix(nightHorizon, dayHorizon, day);
      vec3 col = mix(hor, zen, pow(h, 0.55));
      // sunset/sunrise glow around the sun
      float sunDot = max(dot(ray, uSunDir), 0.0);
      float horizonFactor = clamp(1.0 - abs(uSunDir.y) * 3.0, 0.0, 1.0);
      col += vec3(0.85, 0.42, 0.12) * pow(sunDot, 6.0) * horizonFactor * 0.65;
      // stars at night
      float night = clamp(1.0 - day * 2.0, 0.0, 1.0);
      if (night > 0.01 && ray.y > -0.05) {
        vec3 cell = floor(ray * 220.0);
        float hh = hash3(cell);
        if (hh > 0.9975) {
          col += vec3(0.9, 0.92, 1.0) * night * 0.8;
        }
      }
      // sun disc
      if (dot(ray, uSunDir) > 0.9994) {
        col = mix(col, vec3(1.0, 0.96, 0.78), 0.95);
      }
      // moon disc
      if (dot(ray, -uSunDir) > 0.9996) {
        col = mix(col, vec3(0.85, 0.88, 0.98), 0.9 * night + 0.1);
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const CLOUD_VS = `
    attribute vec3 aPos;
    uniform mat4 uProj, uView, uModel;
    uniform vec2 uScroll;
    varying vec2 vUV;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vUV = (wp.xz + uScroll) / 10.0;
      gl_Position = uProj * uView * wp;
    }
  `;

  const CLOUD_FS = `
    precision mediump float;
    varying vec2 vUV;
    uniform sampler2D uTex;
    uniform float uDay;
    void main() {
      vec4 t = texture2D(uTex, vUV);
      float bright = max(uDay, 0.18);
      gl_FragColor = vec4(vec3(bright), t.a * 0.8);
    }
  `;

  const LINE_VS = `
    attribute vec3 aPos;
    uniform mat4 uProj, uView, uModel;
    void main() { gl_Position = uProj * uView * uModel * vec4(aPos, 1.0); }
  `;
  const LINE_FS = `
    precision mediump float;
    uniform vec4 uColor;
    void main() { gl_FragColor = uColor; }
  `;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext("webgl", { antialias: true, alpha: false, depth: true })
        || canvas.getContext("experimental-webgl");
      if (!gl) throw new Error("WebGL not supported");
      this.gl = gl;
      this.uintExt = gl.getExtension("OES_element_index_uint");

      this.mainProg = program(gl, MAIN_VS, MAIN_FS, ["aPos", "aUV", "aLight"]);
      this.skyProg = program(gl, SKY_VS, SKY_FS, ["aPos"]);
      this.cloudProg = program(gl, CLOUD_VS, CLOUD_FS, ["aPos"]);
      this.lineProg = program(gl, LINE_VS, LINE_FS, ["aPos"]);

      this.u = {};
      const grab = (prog, names) => {
        const o = {};
        for (const n of names) o[n] = gl.getUniformLocation(prog, n);
        return o;
      };
      this.u.main = grab(this.mainProg, ["uProj", "uView", "uModel", "uAtlas", "uDay", "uAlphaTest", "uTint", "uFogColor", "uFogNear", "uFogFar"]);
      this.u.sky = grab(this.skyProg, ["uRight", "uUp", "uFwd", "uSunDir", "uTanHalf", "uAspect", "uDay"]);
      this.u.cloud = grab(this.cloudProg, ["uProj", "uView", "uModel", "uTex", "uDay", "uScroll"]);
      this.u.line = grab(this.lineProg, ["uProj", "uView", "uModel", "uColor"]);

      // fullscreen triangle for sky
      this.skyVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

      // cloud quad
      this.cloudVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudVbo);
      const S = 900;
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        -S, 0, -S, S, 0, -S, S, 0, S,
        -S, 0, -S, S, 0, S, -S, 0, S,
      ]), gl.STATIC_DRAW);

      // line cube (12 edges) for block highlight
      this.lineVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
      const e = 0.002; // slight enlarge
      const a = -e, b = 1 + e;
      const c = [
        [a, a, a], [b, a, a], [b, a, b], [a, a, b],
        [a, b, a], [b, b, a], [b, b, b], [a, b, b],
      ];
      const edges = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];
      const lp = [];
      for (const i of edges) lp.push(c[i][0], c[i][1], c[i][2]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lp), gl.STATIC_DRAW);

      // textures
      this.atlasTex = this._makeTexture(TEX.build(), false);
      this.cloudTex = this._makeTexture(this._cloudCanvas(), true);

      // particle quad meshes cached per tile
      this.particleMeshes = new Map();

      this.chunkMeshes = new Map(); // key -> {opaque:{vbo,ibo,count}, water:{...}}

      // scratch matrices
      this.tmpM = U.M.create();
      this.tmpM2 = U.M.create();

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.clearColor(0.5, 0.7, 0.9, 1);
    }

    _makeTexture(source, repeat) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      return tex;
    }

    _cloudCanvas() {
      const c = document.createElement("canvas");
      c.width = 64; c.height = 64;
      const ctx = c.getContext("2d");
      // tile the 16px cloud tile 4x4 into a 64px texture (seamless-ish puffs)
      const atlas = TEX.canvas();
      const [ox, oy] = [TEX.T.cloud % 16 * 16, Math.floor(TEX.T.cloud / 16) * 16];
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(atlas, ox, oy, 16, 16, 0, 0, 64, 64);
      return c;
    }

    resize(w, h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }

    // ---- chunk GPU meshes ----
    uploadChunk(key, meshData) {
      const gl = this.gl;
      let gpu = this.chunkMeshes.get(key);
      if (!gpu) {
        gpu = { opaque: null, water: null };
        this.chunkMeshes.set(key, gpu);
      }
      gpu.opaque = this._uploadQueue(meshData.opaque);
      gpu.water = this._uploadQueue(meshData.water);
    }

    _uploadQueue(q) {
      if (!q || q.count === 0) return null;
      const gl = this.gl;
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, q.verts, gl.STATIC_DRAW);
      let ibo = null, count = q.count;
      if (q.indices) {
        if (this.uintExt) {
          ibo = gl.createBuffer();
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, q.indices, gl.STATIC_DRAW);
          count = q.indices.length;
        } else {
          // expand to non-indexed
          const expanded = new Float32Array(q.indices.length * 6);
          let o = 0;
          for (let i = 0; i < q.indices.length; i += 3) {
            for (let k = 0; k < 3; k++) {
              const vi = q.indices[i + k] * 6;
              for (let f = 0; f < 6; f++) expanded[o++] = q.verts[vi + f];
            }
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
          gl.bufferData(gl.ARRAY_BUFFER, expanded, gl.STATIC_DRAW);
          count = q.indices.length;
          ibo = null;
        }
      }
      return { vbo, ibo, count };
    }

    deleteChunk(key) {
      const gpu = this.chunkMeshes.get(key);
      if (!gpu) return;
      const gl = this.gl;
      for (const q of [gpu.opaque, gpu.water]) {
        if (!q) continue;
        gl.deleteBuffer(q.vbo);
        if (q.ibo) gl.deleteBuffer(q.ibo);
      }
      this.chunkMeshes.delete(key);
    }

    getChunk(key) { return this.chunkMeshes.get(key); }

    // ---- frame ----
    beginFrame(view, proj, camPos, params) {
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.view = view;
      this.proj = proj;
      this.camPos = camPos;
      this.params = params;

      // sky
      gl.useProgram(this.skyProg);
      gl.depthMask(false);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyVbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const su = this.u.sky;
      gl.uniform3fv(su.uRight, params.camRight);
      gl.uniform3fv(su.uUp, params.camUp);
      gl.uniform3fv(su.uFwd, params.camFwd);
      gl.uniform3fv(su.uSunDir, params.sunDir);
      gl.uniform1f(su.uTanHalf, Math.tan(params.fov / 2));
      gl.uniform1f(su.uAspect, this.canvas.width / this.canvas.height);
      gl.uniform1f(su.uDay, params.day);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disableVertexAttribArray(0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    }

    _bindMainAttribs() {
      const gl = this.gl;
      gl.enableVertexAttribArray(0);
      gl.enableVertexAttribArray(1);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
    }

    _unbindMainAttribs() {
      const gl = this.gl;
      gl.disableVertexAttribArray(0);
      gl.disableVertexAttribArray(1);
      gl.disableVertexAttribArray(2);
    }

    _mainUniforms(model, opts) {
      const gl = this.gl;
      const u = this.u.main;
      gl.uniformMatrix4fv(u.uProj, false, this.proj);
      gl.uniformMatrix4fv(u.uView, false, this.view);
      gl.uniformMatrix4fv(u.uModel, false, model);
      gl.uniform1f(u.uDay, this.params.day);
      gl.uniform1f(u.uAlphaTest, opts.alphaTest ? 1 : 0);
      gl.uniform4fv(u.uTint, opts.tint || [1, 1, 1, 1]);
      gl.uniform3fv(u.uFogColor, this.params.fogColor);
      gl.uniform1f(u.uFogNear, opts.noFog ? 1e9 : this.params.fogNear);
      gl.uniform1f(u.uFogFar, opts.noFog ? 2e9 : this.params.fogFar);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.uniform1i(u.uAtlas, 0);
    }

    drawQueue(q, model, opts) {
      if (!q) return;
      const gl = this.gl;
      gl.useProgram(this.mainProg);
      this._mainUniforms(model, opts);
      gl.bindBuffer(gl.ARRAY_BUFFER, q.vbo);
      this._bindMainAttribs();
      if (q.ibo) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.ibo);
        gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, 0);
      } else {
        gl.drawArrays(gl.TRIANGLES, 0, q.count);
      }
      this._unbindMainAttribs();
    }

    drawChunks(gpu, model) {
      this.drawQueue(gpu.opaque, model, { alphaTest: true });
    }

    drawWater(gpu, model) {
      const gl = this.gl;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.drawQueue(gpu.water, model, { alphaTest: false, tint: [1, 1, 1, 0.72] });
      gl.disable(gl.BLEND);
    }

    // generic textured mesh draw (entities, particles, overlays, viewmodel)
    drawMesh(mesh, model, opts) {
      const gl = this.gl;
      gl.useProgram(this.mainProg);
      this._mainUniforms(model, opts || {});
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.verts, gl.DYNAMIC_DRAW);
      let ibo = null;
      if (mesh.indices && this.uintExt) {
        ibo = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.DYNAMIC_DRAW);
      }
      this._bindMainAttribs();
      if (ibo) gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_INT, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      this._unbindMainAttribs();
      gl.deleteBuffer(vbo);
      if (ibo) gl.deleteBuffer(ibo);
    }

    drawLines(model, color) {
      const gl = this.gl;
      gl.useProgram(this.lineProg);
      const u = this.u.line;
      gl.uniformMatrix4fv(u.uProj, false, this.proj);
      gl.uniformMatrix4fv(u.uView, false, this.view);
      gl.uniformMatrix4fv(u.uModel, false, model);
      gl.uniform4fv(u.uColor, color);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.LINES, 0, 24);
      gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(0);
    }

    drawClouds(model, scroll, day) {
      const gl = this.gl;
      gl.useProgram(this.cloudProg);
      const u = this.u.cloud;
      gl.uniformMatrix4fv(u.uProj, false, this.proj);
      gl.uniformMatrix4fv(u.uView, false, this.view);
      gl.uniformMatrix4fv(u.uModel, false, model);
      gl.uniform2fv(u.uScroll, scroll);
      gl.uniform1f(u.uDay, day);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.cloudTex);
      gl.uniform1i(u.uTex, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudVbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disableVertexAttribArray(0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // viewmodel pass: own projection, cleared depth
    beginViewmodel(proj) {
      const gl = this.gl;
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.proj = proj;
      const idM = U.M.identity(U.M.create());
      this.view = idM;
    }

    particleMesh(tile) {
      let m = this.particleMeshes.get(tile);
      if (m) return m;
      const uv = (u, v) => Mesher.tileUV(tile, u, v);
      const s = 0.5;
      // non-indexed quad (2 triangles)
      const q = [
        [-s, -s, 0], [s, -s, 0], [s, s, 0],
        [-s, -s, 0], [s, s, 0], [-s, s, 0],
      ];
      const uvs = [uv(0, 1), uv(1, 1), uv(1, 0), uv(0, 1), uv(1, 0), uv(0, 0)];
      const verts = new Float32Array(36);
      for (let i = 0; i < 6; i++) {
        verts[i * 6 + 0] = q[i][0]; verts[i * 6 + 1] = q[i][1]; verts[i * 6 + 2] = q[i][2];
        verts[i * 6 + 3] = uvs[i][0]; verts[i * 6 + 4] = uvs[i][1]; verts[i * 6 + 5] = 1;
      }
      m = { verts, indices: null, count: 6 };
      this.particleMeshes.set(tile, m);
      return m;
    }
  }

  root.RendererClass = Renderer;
})(typeof window !== "undefined" ? window : globalThis);