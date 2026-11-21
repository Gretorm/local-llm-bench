// Player: movement + collision + fall damage (AABB vs world).
import { isSolid } from './blocks.js';

const HEIGHT = 1.75;
const HW = 0.3;

export function createPlayer() {
  return {
    x: 0.5, y: 80, z: 0.5,
    vx: 0, vy: 0, vz: 0,
    yaw: Math.PI, pitch: 0,
    grounded: false,
    inWater: false,
    fallStart: 0,
    jumpId: 0,
  };
}

export function isWaterBlock(id) { return id === 10; } // ID.WATER

function pointWater(world, x, y, z) {
  return isWaterBlock(world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)));
}

function aabbHits(world, x, y, z) {
  const minX = Math.floor(x - HW), maxX = Math.floor(x + HW);
  const minY = Math.floor(y), maxY = Math.floor(y + HEIGHT - 0.001);
  const minZ = Math.floor(z - HW), maxZ = Math.floor(z + HW);
  for (let by = minY; by <= maxY; by++) {
    for (let bx = minX; bx <= maxX; bx++) {
      for (let bz = minZ; bz <= maxZ; bz++) {
        if (isSolid(world.getBlock(bx, by, bz))) return true;
      }
    }
  }
  return false;
}

function moveAxis(player, axis, delta, world) {
  if (delta === 0) return false;
  const old = player[axis];
  const steps = Math.min(24, Math.max(1, Math.ceil(Math.abs(delta) / 0.04)));
  const step = delta / steps;
  for (let i = 0; i < steps; i++) {
    player[axis] = old + step * (i + 1);
    if (aabbHits(world, player.x, player.y, player.z)) {
      player[axis] = old + step * i;
      return true;
    }
  }
  return false;
}

export function updatePlayer(player, input, world, dt) {
  const events = { jumped: false, landed: false, fallDamage: 0, waterEntered: false };

  const forward = { x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) };
  const right = { x: -forward.z, z: forward.x };

  // water under head?
  const wasInWater = player.inWater;
  const waterDepth = pointWater(world, player.x, player.y + 1.4, player.z) || pointWater(world, player.x, player.y + 0.8, player.z);
  player.inWater = waterDepth;
  if (player.inWater && !wasInWater) events.waterEntered = true;

  // horizontal wishes
  let mx = forward.x * input.forward + right.x * input.strafe;
  let mz = forward.z * input.forward + right.z * input.strafe;
  const len = Math.hypot(mx, mz);
  if (len > 1e-6) { mx /= len; mz /= len; }
  const speed = player.inWater ? 2.6 : (input.sprint ? 5.6 : 4.3);
  const wishX = mx * speed, wishZ = mz * speed;

  const accel = player.grounded ? 16 : 7;
  player.vx += (wishX - player.vx) * Math.min(1, accel * dt);
  player.vz += (wishZ - player.vz) * Math.min(1, accel * dt);

  const wasGrounded = player.grounded;

  // vertical
  if (player.inWater) {
    player.vy -= 14 * dt;
    if (input.jump) player.vy = Math.max(player.vy, 3.4);
    player.vy = Math.max(player.vy, -3.6); // gentle sink in water
  } else {
    player.vy -= 32 * dt;
    player.vy = Math.max(player.vy, -55);
    if (input.jump && wasGrounded) {
      player.vy = 8.7;
      player.grounded = false;
      events.jumped = true;
    }
  }

  // move
  const xCol = moveAxis(player, 'x', player.vx * dt, world);
  const zCol = moveAxis(player, 'z', player.vz * dt, world);
  const yCol = moveAxis(player, 'y', player.vy * dt, world);

  if (xCol) player.vx *= 0.4;
  if (zCol) player.vz *= 0.4;

  const nowGrounded = yCol && player.vy <= 0;
  if (yCol && player.vy > 0) { player.vy = 0; } // ceiling hit
  if (nowGrounded) {
    player.vy = 0;
    if (!wasGrounded) {
      events.landed = true;
      const fallDist = player.fallStart - player.y;
      if (fallDist > 3.6) events.fallDamage = Math.min(30, Math.floor((fallDist - 3.6) * 2.2));
    }
  }
  player.grounded = nowGrounded;

  if (player.grounded) {
    player.fallStart = player.y;
  } else {
    // falling: remember the peak of the fall
    if (player.y > player.fallStart) player.fallStart = player.y;
  }

  return events;
}
