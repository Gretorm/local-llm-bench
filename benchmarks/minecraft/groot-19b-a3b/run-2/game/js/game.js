// game.js - Main game logic: Three.js setup, rendering, gameplay

const BLOCK_TYPES = {
  1: 'dirt',
  2: 'grass',
  3: 'stone',
  4: 'wood',
  5: 'water',
  6: 'sky',
};

let scene, camera, renderer;
let world;
let blockMeshes = [];
let materials = {};
let selectedType = 2; // grass
let player = { x: 16, y: 1.7, z: 16, angle: 0 };
let keys = {};
let isMouseDown = false;
let mouseDownTime = 0;
let pendingClick = null;

function init() {
  // Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x6ba3e8); // sky blue

  // Camera
  camera = new THREE.Camera();
  camera.position.set(16, 1.7, 16);

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  document.getElementById('canvas').appendChild(renderer.domElement);

  // Create world
  world = new World(32, 6, 24);
  world.generateTerrain(42);

  // Create materials from textures (one material per block type)
  materials = {};
  for (const type of [1, 2, 3, 4, 5, 6]) {
    const t = TextureGen.buildTextures(type);
    materials[type] = new THREE.Material({ texture: t.top, side: THREE.Side.DoubleSide });
  }

  // Shared geometry for all blocks
  window.blockGeometry = new THREE.BoxGeometry(1, 1, 1);

  // Render world
  renderWorld();

  // Player position
  player.x = 16;
  player.z = 16;
  player.y = 1.6 + world.getGroundHeight(16, 16);

  // Events
  window.addEventListener('resize', onResize);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  document.getElementById('canvas').addEventListener('mousedown', onMouseDown);
  document.getElementById('canvas').addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('mousemove', onMouseMove);

  updatePlayerPosition();
  requestAnimationFrame(loop);
  updateHUD();
}

function renderWorld() {
  // Clear existing meshes
  for (const m of blockMeshes) {
    scene.remove(m);
  }
  blockMeshes = [];

  const geo = window.blockGeometry;

  for (let x = 0; x < world.size; x++) {
    for (let z = 0; z < world.size; z++) {
      const col = world.columns[x][z];
      const h = col.length;

      // Render dirt layer (y from -dirtDepth to -1)
      for (let y = -world.dirtDepth; y < 0; y++) {
        const mesh = new THREE.Mesh(geo, materials[1]);
        mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
        scene.add(mesh);
        blockMeshes.push(mesh);
      }

      // Render terrain blocks
      for (let y = 0; y < h; y++) {
        const type = col[y];
        const mesh = new THREE.Mesh(geo, materials[type]);
        mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
        scene.add(mesh);
        blockMeshes.push(mesh);
      }
    }
  }
}

function updatePlayerPosition() {
  // Clamp player to be above ground
  const gh = world.getGroundHeight(player.x, player.z);
  player.y = Math.max(1.6 + gh, player.y);

  camera.position.set(player.x, player.y, player.z);
  camera.rotation.y = player.angle;
}

function movePlayer(dx, dz) {
  // dx, dz in world coordinates based on player.angle
  const cos = Math.cos(player.angle);
  const sin = Math.sin(player.angle);
  const wx = dx * cos - dz * sin;
  const wz = dx * sin + dz * cos;

  const nx = player.x + wx;
  const nz = player.z + wz;

  // Keep in bounds
  if (nx < 0.5 || nx >= world.size - 0.5 || nz < 0.5 || nz >= world.size - 0.5) return;

  player.x = nx;
  player.z = nz;
  updatePlayerPosition();
}

function onKeyDown(e) {
  keys[e.key.toLowerCase()] = true;
  // Block-type selection 1-6
  if (e.key >= '1' && e.key <= '6') {
    selectedType = parseInt(e.key);
    updateHUD();
  }
  // Prevent default for game keys
  if (['w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) {
    e.preventDefault();
  }
}

function onKeyUp(e) {
  keys[e.key.toLowerCase()] = false;
}

function onMouseMove(e) {
  // Rotate player based on mouse movement (like Minecraft look-around)
  const canvas = document.getElementById('canvas');
  const rect = canvas.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const relX = (e.clientX - cx) / (rect.width / 2);
  player.angle = relX * 1.2; // range roughly -1.2 to 1.2 rad
  updatePlayerPosition();
}

function onMouseDown(e) {
  isMouseDown = true;
  mouseDownTime = Date.now();
  e.preventDefault();

  // Determine add or remove based on button
  const action = e.button === 2 ? 'add' : 'remove';

  // Find click target in world
  const target = getClickTarget(e);
  if (target) {
    if (action === 'add') {
      // Add block on top of column
      const col = world.columns[target.x][target.z];
      if (col.length < world.maxHeight) {
        col.push(selectedType);
        renderWorld();
      }
    } else {
      // Remove top block
      if (world.columns[target.x][target.z].length > 0) {
        world.columns[target.x][target.z].pop();
        renderWorld();
      }
    }
  }
}

function onMouseUp(e) {
  isMouseDown = false;
}

function getClickTarget(e) {
  // Simple: determine grid position from mouse center -> player position
  // We use the center of screen to determine which column we're "over"
  // For simplicity, we target the column at player position rounded,
  // but allow offset based on click position relative to center.
  const canvas = document.getElementById('canvas');
  const rect = canvas.getBoundingClientRect();
  const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
  const relZ = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);

  // Determine grid offset from center
  const offset = 3; // blocks offset range
  const gx = Math.floor(player.x + relX * offset);
  const gz = Math.floor(player.z + relZ * offset);

  if (gx < 0 || gx >= world.size || gz < 0 || gz >= world.size) return null;
  return { x: gx, z: gz };
}

function onResize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function updateHUD() {
  const hud = document.getElementById('hud');
  hud.innerHTML = `
    <div class="hud-top">Minecraft Clone</div>
    <div class="hud-keys">
      Move: W/A/S/D or Arrows<br>
      Look: Mouse movement<br>
      Add block: Right click<br>
      Remove block: Left click<br>
      Select type 1-6: Dirt/Grass/Stone/Wood/Water/Sky
    </div>
    <div class="hud-selected">Selected: ${BLOCK_TYPES[selectedType]} (key ${selectedType})</div>
  `;
}

let moveAccum = { x: 0, z: 0 };
let lastMoveTime = 0;

function loop() {
  requestAnimationFrame(loop);

  const now = Date.now();
  const dt = now - lastMoveTime;
  lastMoveTime = now;

  // Movement keys
  let dx = 0, dz = 0;
  const speed = 0.15;
  if (keys['w'] || keys['arrowup']) dz -= speed;
  if (keys['s'] || keys['arrowdown']) dz += speed;
  if (keys['a'] || keys['arrowleft']) dx -= speed;
  if (keys['d'] || keys['arrowright']) dx += speed;

  if (dx !== 0 || dz !== 0) {
    movePlayer(dx, dz);
  }

  renderer.render(scene, camera);
}

// Start when DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
