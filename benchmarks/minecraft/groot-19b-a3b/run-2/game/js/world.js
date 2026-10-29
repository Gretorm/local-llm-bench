// world.js - World data structure and terrain generation

class World {
  constructor(size = 32, dirtDepth = 8, maxHeight = 24) {
    this.size = size;
    this.dirtDepth = dirtDepth;
    this.maxHeight = maxHeight;
    // columns[x][z] = array of block types (index 0 = ground level y=0)
    this.columns = {};
    for (let x = 0; x < size; x++) {
      this.columns[x] = {};
      for (let z = 0; z < size; z++) {
        this.columns[x][z] = [];
      }
    }
  }

  // Get block type at position (grid x, z, height y)
  // y < 0 is dirt layer (returns 1 for dirt)
  getBlock(x, y, z) {
    if (x < 0 || x >= this.size || z < 0 || z >= this.size) return 0; // out of bounds = air
    if (y < 0) return 1; // dirt
    const col = this.columns[x][z];
    if (y >= col.length) return 0; // air above column
    return col[y];
  }

  // Set block type at position
  setBlock(x, y, z, type) {
    if (x < 0 || x >= this.size || z < 0 || z >= this.size) return false;
    if (y < 0) {
      if (type === 1) return true; // can only be dirt
      return false;
    }
    const col = this.columns[x][z];
    if (y >= col.length) {
      // can only set on top or existing
      if (y > col.length) return false;
      col.push(type);
      return true;
    } else {
      col[y] = type;
      return true;
    }
  }

  // Remove block at top of column (x,z)
  removeTop(x, z) {
    const col = this.columns[x][z];
    if (col.length > 0) {
      col.pop();
      return true;
    }
    return false;
  }

  // Get column height
  getColumnHeight(x, z) {
    if (x < 0 || x >= this.size || z < 0 || z >= this.size) return 0;
    return this.columns[x][z].length;
  }

  // Set column height by filling/trimming
  setColumnHeight(x, z, height, type) {
    const col = this.columns[x][z];
    while (col.length < height) col.push(type);
    while (col.length > height) col.pop();
  }

  // Generate terrain
  generateTerrain(seed = 1) {
    // Simple seeded random for terrain generation
    let s = seed;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    // Terrain generation: base level with hilly variation
    const baseLevels = 6;
    for (let x = 0; x < this.size; x++) {
      for (let z = 0; z < this.size; z++) {
        // Generate height using a simple noise function
        const nx = x / this.size;
        const nz = z / this.size;
        // Combine sine waves for hilly terrain
        let h = Math.sin(nx * Math.PI * 2 + seed) * 2 +
                Math.sin(nz * Math.PI * 3 + seed * 1.5) * 2 +
                Math.sin((nx + nz) * Math.PI * 1.5) * 1.5;
        h = Math.round(h + baseLevels + (rand() - 0.5) * 2);
        h = Math.max(1, Math.min(this.maxHeight, h));

        // Determine block types: mostly grass, some dirt patches, some stone
        const col = this.columns[x][z];
        col.length = 0;
        for (let y = 0; y < h; y++) {
          let type = 2; // grass default
          if (y === 0 && rand() < 0.05) type = 1; // occasional dirt at base
          if (rand() < 0.03) type = 3; // stone
          col.push(type);
        }
      }
    }
  }

  // Check if player position is valid (not below ground)
  // player position in grid coordinates: px, pz are grid x,z; py is y height
  getGroundHeight(px, pz) {
    const gx = Math.floor(px);
    const gz = Math.floor(pz);
    if (gx < 0 || gx >= this.size || gz < 0 || gz >= this.size) return 0;
    return this.columns[gx][gz].length;
  }

  // Find column and height from mouse click (grid x, z, and y level)
  // returns { x, z, y, type } or null
  findClickTarget(clickX, clickY, clickZ, direction) {
    // direction: 'add' or 'remove'
    // We find the nearest block face
    const gx = Math.floor(clickX);
    const gz = Math.floor(clickZ);
    if (gx < 0 || gx >= this.size || gz < 0 || gz >= this.size) return null;

    const h = this.columns[gx][gz].length;

    if (direction === 'add') {
      // place on top of column
      if (h >= this.maxHeight) return null;
      return { x: gx, z: gz, y: h, action: 'add' };
    } else {
      // remove from top if there are terrain blocks
      if (h > 0) {
        return { x: gx, z: gz, y: h - 1, action: 'remove' };
      }
      return null;
    }
  }
}
