// textures.js - Generates Minecraft-like textures programmatically using HTML5 Canvas
// No external assets are used; all textures are generated at runtime.

const TextureGen = {
  // Generate a noisy texture with base color and noise intensity
  _noiseCanvas(width, height, baseColor, noiseIntensity, pattern) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');

    // Fill base
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, width, height);

    // Add noise
    if (noiseIntensity > 0) {
      const imgData = ctx.getImageData(0, 0, width, height);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * noiseIntensity;
        data[i] = Math.max(0, Math.min(255, data[i] + n));
        data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
        data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
      }
      ctx.putImageData(imgData, 0, 0);
    }

    // Optional pattern overlay
    if (pattern) pattern(ctx, width, height);

    const img = new Image();
    img.src = c.toDataURL();
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    return tex;
  },

  // Dirt texture (brown, noisy)
  dirt(side = false) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = side ? '#6b4e35' : '#7a5c3e';
    ctx.fillRect(0, 0, 64, 64);
    const imgData = ctx.getImageData(0, 0, 64, 64);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 40;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.8));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.6));
    }
    ctx.putImageData(imgData, 0, 0);
    // Slight gradient for side faces
    if (side) {
      const grad = ctx.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, 'rgba(80,60,40,0.3)');
      grad.addColorStop(1, 'rgba(40,30,20,0.2)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }
    const img = new Image();
    img.src = c.toDataURL();
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    return tex;
  },

  // Grass top texture (green, noisy)
  grassTop() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4a8c2e';
    ctx.fillRect(0, 0, 64, 64);
    const imgData = ctx.getImageData(0, 0, 64, 64);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 30;
      d[i] = Math.max(0, Math.min(255, d[i] + n * 0.5));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.5));
    }
    ctx.putImageData(imgData, 0, 0);
    // Add some darker green speckles
    for (let k = 0; k < 60; k++) {
      const x = Math.random() * 64;
      const y = Math.random() * 64;
      ctx.fillStyle = Math.random() > 0.5 ? '#3a7022' : '#5aa03a';
      ctx.fillRect(x, y, 2, 2);
    }
    const img = new Image();
    img.src = c.toDataURL();
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    return tex;
  },

  // Grass side texture (green top, dirt bottom gradient)
  grassSide() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, '#4a8c2e');
    grad.addColorStop(0.6, '#5a7a3a');
    grad.addColorStop(1, '#6b4e35');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const imgData = ctx.getImageData(0, 0, 64, 64);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 25;
      d[i] = Math.max(0, Math.min(255, d[i] + n * 0.6));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.5));
    }
    ctx.putImageData(imgData, 0, 0);
    const img = new Image();
    img.src = c.toDataURL();
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    return tex;
  },

  // Stone texture (gray, noisy)
  stone() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(0, 0, 64, 64);
    const imgData = ctx.getImageData(0, 0, 64, 64);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 50;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);
    const img = new Image();
    img.src = c.toDataURL();
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    return tex;
  },

  // Water texture (blue, semi-transparent look)
  water() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2a55aa';
    ctx.fillRect(0, 0, 64, 64);
    // Add wave-like pattern
    ctx.strokeStyle = '#3a65cc';
    ctx.lineWidth = 2;
    for (let y = 8; y < 64; y += 8) {
      ctx.beginPath();
      for (let x = 0; x <= 64; x += 4) {
        const wy = y + Math.sin(x * 0.3) * 3;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    const img = new Image();
    img.src = c.toDataURL();
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    return tex;
  },

  // Sky texture (for top of sky blocks - blue)
  sky() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, '#6ba3e8');
    grad.addColorStop(1, '#8ab4f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const img = new Image();
    img.src = c.toDataURL();
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    return tex;
  },

  // Wood texture (brown, with lines)
  wood() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6b4a2e';
    ctx.fillRect(0, 0, 64, 64);
    const imgData = ctx.getImageData(0, 0, 64, 64);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 30;
      d[i] = Math.max(0, Math.min(255, d[i] + n * 0.7));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.5));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.3));
    }
    ctx.putImageData(imgData, 0, 0);
    ctx.strokeStyle = '#4a3020';
    ctx.lineWidth = 1;
    for (let x = 0; x < 64; x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 64);
      ctx.stroke();
    }
    const img = new Image();
    img.src = c.toDataURL();
    const tex = new THREE.Texture(img);
    tex.needsUpdate = true;
    return tex;
  },

  // Build a complete set of textures for a block type
  // Returns { top, bottom, left, right, front, back }
  buildTextures(blockType) {
    switch (blockType) {
      case 1: // dirt
        return {
          top: TextureGen.dirt(false),
          bottom: TextureGen.dirt(false),
          left: TextureGen.dirt(true),
          right: TextureGen.dirt(true),
          front: TextureGen.dirt(true),
          back: TextureGen.dirt(true),
        };
      case 2: // grass
        return {
          top: TextureGen.grassTop(),
          bottom: TextureGen.dirt(false),
          left: TextureGen.grassSide(),
          right: TextureGen.grassSide(),
          front: TextureGen.grassSide(),
          back: TextureGen.grassSide(),
        };
      case 3: // stone
        return {
          top: TextureGen.stone(),
          bottom: TextureGen.stone(),
          left: TextureGen.stone(),
          right: TextureGen.stone(),
          front: TextureGen.stone(),
          back: TextureGen.stone(),
        };
      case 4: // wood
        return {
          top: TextureGen.wood(),
          bottom: TextureGen.wood(),
          left: TextureGen.wood(),
          right: TextureGen.wood(),
          front: TextureGen.wood(),
          back: TextureGen.wood(),
        };
      case 5: // water
        return {
          top: TextureGen.water(),
          bottom: TextureGen.water(),
          left: TextureGen.water(),
          right: TextureGen.water(),
          front: TextureGen.water(),
          back: TextureGen.water(),
        };
      case 6: // sky
        return {
          top: TextureGen.sky(),
          bottom: TextureGen.sky(),
          left: TextureGen.sky(),
          right: TextureGen.sky(),
          front: TextureGen.sky(),
          back: TextureGen.sky(),
        };
      default:
        return {
          top: TextureGen.dirt(false),
          bottom: TextureGen.dirt(false),
          left: TextureGen.dirt(true),
          right: TextureGen.dirt(true),
          front: TextureGen.dirt(true),
          back: TextureGen.dirt(true),
        };
    }
  },
};
