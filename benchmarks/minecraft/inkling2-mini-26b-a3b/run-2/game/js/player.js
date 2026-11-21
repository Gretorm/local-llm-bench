// ------------------------------------------------------------------
// First-person player: movement, gravity, collisions, water, flying.
// Feet-based AABB (0.3 half-width, 1.8 block height).
// Collision uses axis-separated revert; safe at small timesteps.
// ------------------------------------------------------------------
const Player = (() => {
  const HALF = 0.3;
  const HEIGHT = 1.8;
  const EYE = 1.62;
  const WALK_SPEED = 4.6;
  const SPRINT_SPEED = 7.2;
  const FLY_SPEED = 8.4;
  const GRAVITY = -26;
  const JUMP_VEL = 7.4;
  const WATER_GRAVITY = 2.5;
  const WATER_JUMP = 6.8;

  const state = {
    pos: new THREE.Vector3(0, 0, 0),   // feet position (blocks)
    prevPos: new THREE.Vector3(0, 0, 0),
    vel: new THREE.Vector3(0, 0, 0),
    yaw: 0,
    pitch: 0,
    onGround: false,
    onWall: false,
    flying: false,
    inWater: false,
    spawn: null,
    width: 0.3,
  };

  function setSpawn(x, y, z, yaw) {
    state.pos.set(x, y, z);
    state.prevPos.copy(state.pos);
    state.vel.set(0, 0, 0);
    state.yaw = yaw != null ? yaw : state.yaw;
    state.spawn = { x, y, z };
  }

  function isSolidBlock(id) {
    if (id === 0 || id === 12) return false; // air, water
    return BLOCK_DEFS[id].solid;
  }

  function collidesAt(px, py, pz) {
    const hw = HALF;
    const minX = Math.floor(px - hw), maxX = Math.floor(px + hw - 0.001);
    const minY = Math.floor(py), maxY = Math.floor(py + HEIGHT - 0.001);
    const minZ = Math.floor(pz - hw), maxZ = Math.floor(pz + hw - 0.001);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (isSolidBlock(World.get(x, y, z))) return true;
        }
      }
    }
    return false;
  }

  function inWaterAt(px, py, pz) {
    return World.get(Math.floor(px), Math.floor(py + 0.3), Math.floor(pz)) === 12
        || World.get(Math.floor(px), Math.floor(py + 1.2), Math.floor(pz)) === 12;
  }

  function update(dt, keys) {
    const yaw = Input.getYaw();
    const speed = keys['ControlLeft'] || keys['ControlRight'] ? SPRINT_SPEED : WALK_SPEED;

    // movement inputs
    let forward = 0, strafe = 0;
    if (keys['KeyW'] || keys['ArrowUp']) forward += 1;
    if (keys['KeyS'] || keys['ArrowDown']) forward -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) strafe += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) strafe -= 1;

    // touch joystick
    const tj = Input.getTouchMove();
    if (Math.abs(tj.x) > 0.08 || Math.abs(tj.y) > 0.08) {
      forward = -tj.y;            // up on screen = forward
      strafe = tj.x;
    }

    const forwardVec = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const rightVec = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const wish = new THREE.Vector3()
      .addScaledVector(forwardVec, forward)
      .addScaledVector(rightVec, strafe);
    if (wish.length() > 1) wish.normalize();

    const inWater = inWaterAt(state.pos.x, state.pos.y, state.pos.z);
    state.inWater = inWater;

    state.prevPos.copy(state.pos);

    if (state.flying) {
      // creative flight
      const ascend = keys['Space'] ? 1 : 0;
      const descend = (keys['ShiftLeft'] || keys['ShiftRight']) ? 1 : 0;
      const vy = (ascend - descend) * FLY_SPEED * 0.72;
      state.vel.x = wish.x * speed * 1.35;
      state.vel.z = wish.z * speed * 1.35;
      state.vel.y = vy;
    } else {
      const isGround = state.onGround;
      const target = { x: wish.x * speed, z: wish.z * speed };
      const accel = isGround ? 46 : 21;
      state.vel.x += (target.x - state.vel.x) * Math.min(1, accel * dt);
      state.vel.z += (target.z - state.vel.z) * Math.min(1, accel * dt);

      if (keys['Space'] && state.onGround) {
        state.vel.y = state.inWater ? WATER_JUMP : JUMP_VEL;
        state.onGround = false;
        AudioSys.playJump();
      }

      state.vel.y += (state.inWater ? WATER_GRAVITY + 0 : GRAVITY) * dt;
      if (state.inWater && state.vel.y < -6) state.vel.y = -6;
      if (!state.inWater && state.vel.y < -34) state.vel.y = -34;
    }

    // horizontal
    const nx = state.pos.x + state.vel.x * dt;
    const nz = state.pos.z + state.vel.z * dt;
    state.pos.x = nx;
    if (collidesAt(state.pos.x, state.pos.y, state.pos.z)) {
      state.pos.x = state.prevPos.x;
      state.vel.x = 0;
    }
    state.pos.z = nz;
    if (collidesAt(state.pos.x, state.pos.y, state.pos.z)) {
      state.pos.z = state.prevPos.z;
      state.vel.z = 0;
    }

    // vertical
    const ny = state.pos.y + state.vel.y * dt;
    state.pos.y = ny;
    state.onGround = false;
    if (collidesAt(state.pos.x, state.pos.y, state.pos.z)) {
      state.pos.y = state.prevPos.y;
      if (state.vel.y <= 0) state.onGround = true;
      state.vel.y = 0;
    }
    return { ground: state.onGround };
  }

  return {
    state,
    setSpawn,
    collidesAt,
    update,
    getEye() { return new THREE.Vector3(state.pos.x, state.pos.y + EYE, state.pos.z); },
    getPitch() { return state.pitch; },
    setPitch: (p) => { state.pitch = p; },
    getHeight() { return EYE; },
  };
})();
