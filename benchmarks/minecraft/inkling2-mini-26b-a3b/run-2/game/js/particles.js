// ------------------------------------------------------------------
// Simple voxel-like particle burst system using THREE.Points.
// Spawned on block break/place.
// ------------------------------------------------------------------
const Particles = (() => {
  const MAX = 400;
  let positions, colors, velocities, lives, points, geometry, material;

  function init(scene) {
    const geo = new THREE.BufferGeometry();
    positions = new Float32Array(MAX * 3);
    colors = new Float32Array(MAX * 3);
    velocities = new Float32Array(MAX * 3);
    lives = new Float32Array(MAX);
    geometry = geo;
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    material = new THREE.PointsMaterial({
      size: 0.14, vertexColors: true, sizeAttenuation: true,
      transparent: true, opacity: 1, depthWrite: false,
    });
    points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    scene.add(points);
    initPositions();
  }

  function initPositions() {
    for (let i = 0; i < MAX; i++) {
      positions[i * 3 + 1] = -10000;
      lives[i] = 0;
      velocities[i * 3] = 0; velocities[i * 3 + 1] = 0; velocities[i * 3 + 2] = 0;
    }
    geometry.attributes.position.needsUpdate = true;
  }

  function spawn(origin, colorHex, count, spread) {
    const rgb = new THREE.Color(colorHex);
    let spawned = 0;
    for (let i = 0; i < MAX; i++) {
      if (lives[i] > 0) continue;
      positions[i * 3] = origin.x + (Math.random() - 0.5) * 0.3;
      positions[i * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.3;
      positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.3;
      const ang = Math.random() * Math.PI * 2;
      const up = Math.random() * 0.9 + 0.25;
      const sp = (spread || 4.2) * (0.45 + Math.random() * 0.75);
      velocities[i * 3] = Math.cos(ang) * sp * 0.45;
      velocities[i * 3 + 1] = up * sp * 0.6;
      velocities[i * 3 + 2] = Math.sin(ang) * sp * 0.45;
      colors[i * 3] = rgb.r * (0.75 + Math.random() * 0.25);
      colors[i * 3 + 1] = rgb.g * (0.75 + Math.random() * 0.25);
      colors[i * 3 + 2] = rgb.b * (0.75 + Math.random() * 0.25);
      lives[i] = 0.55 + Math.random() * 0.35;
      spawned++;
      if (spawned >= count) break;
    }
  }

  function update(dt) {
    let any = false;
    for (let i = 0; i < MAX; i++) {
      if (lives[i] <= 0) continue;
      any = true;
      lives[i] -= dt;
      if (lives[i] <= 0) {
        positions[i * 3 + 1] = -10000;
        continue;
      }
      velocities[i * 3 + 1] -= 18 * dt; // gravity
      positions[i * 3] += velocities[i * 3] * dt;
      positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
      positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
      material.opacity = 1;
    }
    if (any) {
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    }
    return any;
  }

  return { init, spawn, update, PointsMaterial: () => material };
})();
