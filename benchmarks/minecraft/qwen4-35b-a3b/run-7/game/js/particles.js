/* particles.js — block-break particles rendered as a pooled THREE.Points cloud. */
"use strict";

const Particles = (() => {
  const MAX = 384;
  let points, positions, colors, velocities, life, maxLife, geom;
  let next = 0;
  const tmpColor = new THREE.Color();

  function init(scene) {
    positions = new Float32Array(MAX * 3);
    colors = new Float32Array(MAX * 3);
    velocities = new Float32Array(MAX * 3);
    life = new Float32Array(MAX);
    maxLife = new Float32Array(MAX);
    for (let i = 0; i < MAX; i++) positions[i * 3 + 1] = -9999;

    geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.14, vertexColors: true, sizeAttenuation: true,
      transparent: true, opacity: 0.95,
    });
    points = new THREE.Points(geom, mat);
    points.frustumCulled = false;
    scene.add(points);
  }

  function spawn(x, y, z, colorHex, count) {
    tmpColor.set(colorHex);
    for (let n = 0; n < count; n++) {
      const i = next; next = (next + 1) % MAX;
      positions[i * 3] = x + 0.15 + Math.random() * 0.7;
      positions[i * 3 + 1] = y + 0.15 + Math.random() * 0.7;
      positions[i * 3 + 2] = z + 0.15 + Math.random() * 0.7;
      velocities[i * 3] = (Math.random() - 0.5) * 3.2;
      velocities[i * 3 + 1] = Math.random() * 4.2 + 1.2;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 3.2;
      const shade = 0.75 + Math.random() * 0.35;
      colors[i * 3] = tmpColor.r * shade;
      colors[i * 3 + 1] = tmpColor.g * shade;
      colors[i * 3 + 2] = tmpColor.b * shade;
      life[i] = 0;
      maxLife[i] = 0.5 + Math.random() * 0.5;
    }
  }

  function update(dt, world) {
    let any = false;
    for (let i = 0; i < MAX; i++) {
      if (life[i] >= maxLife[i]) continue;
      any = true;
      life[i] += dt;
      if (life[i] >= maxLife[i]) {
        positions[i * 3 + 1] = -9999;
        continue;
      }
      velocities[i * 3 + 1] -= 16 * dt;
      const nx = positions[i * 3] + velocities[i * 3] * dt;
      const ny = positions[i * 3 + 1] + velocities[i * 3 + 1] * dt;
      const nz = positions[i * 3 + 2] + velocities[i * 3 + 2] * dt;
      // cheap collision: stop at solid blocks
      if (world && isSolid(world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz)))) {
        velocities[i * 3] *= 0.4; velocities[i * 3 + 1] = 0; velocities[i * 3 + 2] *= 0.4;
      } else {
        positions[i * 3] = nx; positions[i * 3 + 1] = ny; positions[i * 3 + 2] = nz;
      }
    }
    if (any) {
      geom.attributes.position.needsUpdate = true;
      geom.attributes.color.needsUpdate = true;
    }
  }

  return { init, spawn, update };
})();