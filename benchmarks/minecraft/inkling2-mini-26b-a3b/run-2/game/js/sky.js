// ------------------------------------------------------------------
// Sky dome (custom gradient shader with sun disc), stars, clouds,
// directional light, fog and time-of-day management.
// ------------------------------------------------------------------
const Sky = (() => {
  const DAY_DURATION = 240; // seconds for one full day
  let state = null;
  let fog = null;

  function setFog(f) { fog = f; }

  function build(scene) {
    // --- gradient sky dome ---
    const skyGeo = new THREE.SphereGeometry(900, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#2d6ab5') },
        uHorizonColor: { value: new THREE.Color('#9ccbd5') },
        uBottomColor: { value: new THREE.Color('#a8b89a') },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSunColor: { value: new THREE.Color('#fff3c4') },
        uSunIntensity: { value: 1.0 },
        uGlow: { value: 0.5 },
      },
      vertexShader: `
        varying vec3 vWorldDirection;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldDirection = (worldPosition.xyz - cameraPosition);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uBottomColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunIntensity;
        uniform float uGlow;
        varying vec3 vWorldDirection;
        void main() {
          vec3 dir = normalize(vWorldDirection);
          float h = dir.y;
          vec3 sky;
          if (h >= 0.0) {
            sky = mix(uHorizonColor, uTopColor, pow(h, 0.55));
          } else {
            sky = mix(uHorizonColor, uBottomColor, pow(-h, 0.7));
          }
          float sunAmount = max(dot(dir, normalize(uSunDir)), 0.0);
          float disc = smoothstep(0.9995, 0.9999, sunAmount);
          float glow = pow(sunAmount, 220.0) * uGlow + pow(sunAmount, 8.0) * 0.10 * uGlow;
          sky += uSunColor * (disc * uSunIntensity * 2.5 + glow * uSunIntensity);
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.frustumCulled = false;
    scene.add(skyMesh);

    // --- sun light ---
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.castShadow = false;
    scene.add(sun);
    scene.add(sun.target);

    // --- ambient hemisphere ---
    const ambient = new THREE.HemisphereLight(0xbfd9ff, 0x6a5a3e, 0.75);
    scene.add(ambient);

    // --- stars ---
    const starCount = 500;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(1 - Math.random() * 0.9); // upper hemisphere
      const r = 850;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.9;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starsMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.0, sizeAttenuation: false, transparent: true, opacity: 0 });
    const stars = new THREE.Points(starGeo, starsMat);
    stars.frustumCulled = false;
    scene.add(stars);

    // --- voxel clouds ---
    const cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
    const clusters = [];
    for (let i = 0; i < 12; i++) {
      const cluster = new THREE.Group();
      const cells = 3 + Math.floor(Math.random() * 6);
      for (let j = 0; j < cells; j++) {
        const w = 4 + Math.floor(Math.random() * 9);
        const d = 4 + Math.floor(Math.random() * 9);
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), cloudMat);
        box.position.set(Math.random() * 16 - 8, 0, Math.random() * 16 - 8);
        cluster.add(box);
      }
      const ang = Math.random() * Math.PI * 2;
      const rad = 80 + Math.random() * 260;
      cluster.position.set(Math.cos(ang) * rad, 40 + Math.random() * 8, Math.sin(ang) * rad);
      cluster.userData = { speed: 1.8 + Math.random() * 2.2 };
      cloudGroup.add(cluster);
      clusters.push(cluster);
    }
    scene.add(cloudGroup);

    state = { skyMat, skyMesh, sun, ambient, starsMat, stars, cloudGroup, cloudMat, clusters };
    return state;
  }

  function dayness(hour) {
    const elevation = Math.sin(((hour - 6) / 24) * Math.PI * 2);
    return { elevation, dayness: THREE.MathUtils.clamp(0.5 + 0.5 * elevation, 0, 1) };
  }

  function update(hour, dt, camPos) {
    if (!state) return;
    const h = ((hour % 24) + 24) % 24;
    const { elevation, dayness: dn } = dayness(h);
    const sunAngle = ((h - 6) / 24) * Math.PI * 2; // 0 at 6h (east), PI at 18h (west)

    const skyMesh = state.skyMesh;
    skyMesh.position.set(camPos.x, camPos.y, camPos.z);

    // sun direction (orbits from east to west across the sky)
    const sunDir = new THREE.Vector3(Math.cos(sunAngle), Math.max(-0.25, Math.sin(sunAngle)), 0.35).normalize();

    const elev = Math.max(-0.25, elevation);
    state.sun.intensity = Math.max(0.06, Math.max(0, elev)) * 1.8;
    state.sun.position.set(camPos.x + sunDir.x * 400, camPos.y + Math.max(30, sunDir.y * 350), camPos.z + sunDir.z * 400);
    state.sun.target.position.set(camPos.x, camPos.y, camPos.z);

    state.ambient.intensity = 0.14 + 0.62 * Math.max(0, elev);
    state.ambient.color.setHex(elev > 0.4 ? 0xbfd9ff : (elev > 0 ? 0xdcc9a0 : 0x35405a));
    state.ambient.groundColor.setHex(0x6a5a3e);

    // sky colors by time of day
    const top = new THREE.Color(), horizon = new THREE.Color(), bottom = new THREE.Color();
    if (elevation > 0.45) { top.set('#2d6ab5'); horizon.set('#9ccbd5'); bottom.set('#a8b89a'); }
    else if (elevation > 0.05) { top.set('#4a5ea6'); horizon.set('#f4c48a'); bottom.set('#9a8f6a'); }
    else if (elevation > -0.25) { top.set('#2a3157'); horizon.set('#d88a5a'); bottom.set('#5a4450'); }
    else { top.set('#0a0e1d'); horizon.set('#2a2436'); bottom.set('#1a1622'); }

    state.skyMat.uniforms.uTopColor.value.copy(top);
    state.skyMat.uniforms.uHorizonColor.value.copy(horizon);
    state.skyMat.uniforms.uBottomColor.value.copy(bottom);
    state.skyMat.uniforms.uSunDir.value.copy(sunDir);
    state.skyMat.uniforms.uSunColor.value.set(elevation > 0.05 ? '#ffedbb' : (elevation > -0.2 ? '#ff9a5a' : '#ff5a2a'));
    state.skyMat.uniforms.uSunIntensity.value = Math.max(0.28, elev * 1.5 + 0.4);
    state.skyMat.uniforms.uGlow.value = 0.45 + 0.55 * Math.max(0, elev);

    // stars fade in at night
    state.starsMat.opacity = THREE.MathUtils.clamp((0.08 - elevation) / 0.22, 0, 1) * 0.95;
    state.stars.position.copy(camPos);
    state.stars.rotation.y = sunAngle * 0.1;

    // clouds drift — keep them around the player
    state.cloudGroup.children.forEach(c => {
      c.position.x += c.userData.speed * dt;
      // wrap relative to player
      if (c.position.x - camPos.x > 420) c.position.x -= 840;
      if (c.position.x - camPos.x < -420) c.position.x += 840;
      if (c.position.z - camPos.z > 420) c.position.z -= 840;
      if (c.position.z - camPos.z < -420) c.position.z += 840;
    });
    state.cloudGroup.position.set(0, 0, 0);

    state.cloudMat.opacity = 0.35 + 0.35 * Math.max(0, elev);
    state.cloudGroup.traverse(o => { if (o.isMesh) o.material.opacity = state.cloudMat.opacity; });

    if (fog) fog.color.copy(horizon);
  }

  function getCloudY() { return 42; }

  return {
    build, update, setFog,
    DAY_DURATION,
    dayness,
    getCloudY,
  };
})();
