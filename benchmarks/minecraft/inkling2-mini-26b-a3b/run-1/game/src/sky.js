// Sky: gradient dome + sun/moon discs + stars + drifting clouds.
import * as THREE from '../vendor/three.module.js';
import { mulberry32 } from './noise.js';

const VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = `
varying vec3 vDir;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunColor;
uniform vec3 uMoonColor;
uniform float uNightness;
void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  float t = pow(clamp(h, 0.0, 1.0), 0.55);
  vec3 col = mix(uHorizon, uZenith, t);
  col = mix(col, uHorizon * 0.45, clamp(-h * 3.5, 0.0, 1.0));
  float sd = max(dot(dir, uSunDir), 0.0);
  col += uSunColor * pow(sd, 900.0) * 2.4;
  col += uSunColor * pow(sd, 22.0) * 0.32 * (1.0 - uNightness);
  float md = max(dot(dir, uMoonDir), 0.0);
  col += uMoonColor * pow(md, 1400.0) * 2.0 * uNightness;
  col += uMoonColor * pow(md, 55.0) * 0.16 * uNightness;
  gl_FragColor = vec4(col, 1.0);
}`;

function makeCloudTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  const rng = mulberry32(42);
  for (let i = 0; i < 22; i++) {
    const x = 20 + rng() * 88;
    const y = 20 + rng() * 24;
    const r = 12 + rng() * 18;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSky() {
  const group = new THREE.Group();

  const uniforms = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
    uZenith: { value: new THREE.Color(0x3a85e6) },
    uHorizon: { value: new THREE.Color(0x9ecdf4) },
    uSunColor: { value: new THREE.Color(0xfff2c8) },
    uMoonColor: { value: new THREE.Color(0xe4eaf8) },
    uNightness: { value: 0 },
  };

  const domeGeo = new THREE.SphereGeometry(470, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  group.add(dome);

  // stars
  const rng = mulberry32(1234);
  const starCount = 380;
  const positions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(rng() * 0.9); // upper hemisphere
    const r = 450;
    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    positions[i * 3 + 1] = Math.cos(phi) * r * 0.9 + 20;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff, size: 1.9, sizeAttenuation: false,
    transparent: true, opacity: 0, fog: false, depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  group.add(stars);

  // clouds
  const cloudTex = makeCloudTexture();
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex, transparent: true, opacity: 0.8,
    fog: false, depthWrite: false, side: THREE.DoubleSide,
  });
  const clouds = [];
  for (let i = 0; i < 12; i++) {
    const geo = new THREE.PlaneGeometry(36 + rng() * 30, 18 + rng() * 10);
    const mesh = new THREE.Mesh(geo, cloudMat);
    const ang = rng() * Math.PI * 2;
    const r = 30 + rng() * 120;
    mesh.position.set(Math.cos(ang) * r, 105 + rng() * 14, Math.sin(ang) * r);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rng() * Math.PI * 2;
    group.add(mesh);
    clouds.push(mesh);
  }

  return {
    group,
    dome,
    uniforms,
    starMat,
    cloudMat,
    clouds,
    update(camPos, dt, nightness, dayness, windSpeed) {
      dome.position.copy(camPos);
      stars.position.copy(camPos);
      starMat.opacity = nightness * 0.95;
      cloudMat.opacity = 0.12 + 0.68 * dayness;
      for (const c of clouds) {
        c.position.x += windSpeed * dt;
        if (c.position.x > 200) c.position.x -= 400;
      }
    },
  };
}
