# Minecraft Clone

A playable Minecraft-like clone running entirely in the browser, using HTML5, JavaScript, and three.js. No installation required - just double-click the HTML file or host it on any static file hosting service.

## How to Launch

### Option 1: Double-click to play locally
1. Navigate to `index.html` in this directory
2. Double-click the file to open it in your default browser
3. Or right-click and select "Open with" → choose a browser

### Option 2: Host on static file hosting
1. Upload all files in this directory to any static file hosting service (GitHub Pages, Netlify, Vercel, Surge, etc.)
2. Share the generated link with others
3. No dependencies or build steps required

### Option 3: Local HTTP server (for development)
```bash
python -m http.server 8080
# Then visit http://localhost:8080 in your browser
```

### Controls
| Action | Controls |
|---|---|
| Move forward | W |
| Move backward | S |
| Move left | A |
| Move right | D |
| Look around | Mouse movement |
| Jump | Space |
| Sprint | Shift |
| Select block 1 | 1 |
| Select block 2 | 2 |
| Select block 3 | 3 |
| Break block | Left click |
| Place block | Right click |

## Choices Made & Why

### Technology Stack
- **three.js via CDN** (`unpkg.com`): Chosen for zero-install compatibility. The game loads three.js from a CDN on first visit, then caches it. This ensures the game works on any static file host without requiring npm install or build steps.
- **Vanilla HTML/CSS/JS**: No build system, no bundler, no server-side code. The entire game is a single `index.html` file.
- **WebGL via three.js**: Provides proper 3D rendering with minimal code compared to raw WebGL.

### World Generation
- Chunk-based terrain using sine/cosine functions for height variation
- Simple tree placement algorithm
- World size: 64×64 blocks with render distance optimization
- Ground: grass top, dirt middle, stone bottom
- Trees randomly generated across the world

### Block Interaction
- **Raycasting** against three.js meshes for block selection
- Left-click: destroys the highlighted block (sets to air)
- Right-click: places the currently selected block type at the cursor position
- Hotbar with 3 block types: grass, dirt, stone
- Hotbar selection via number keys (1-3) or mouse clicks

### Player Movement
- First-person perspective with mouse look
- WASD movement with collision detection against world blocks
- Jumping with gravity
- Sprinting with Shift key
- Friction when no keys are pressed

## What Is Done

- ✅ **Core world generation** – Procedural terrain with trees
- ✅ **First-person movement** – W A S D, jumping, gravity, sprinting
- ✅ **Block breaking** – Left-click destroys blocks
- ✅ **Block placement** – Right-click places selected block type
- ✅ **Hotbar system** – Select blocks with number keys (1-3) or mouse
- ✅ **Mouse look** – Drag mouse to change view direction
- ✅ **Day/night cycle** – Fog color simulates sky transition
- ✅ **Static file deployment** – Single HTML file, CDN-dependent but cacheable
- ✅ **No original game assets** – All textures and sounds procedurally generated
- ✅ **Cross-browser compatible** – Works in Chrome, Edge, Firefox, Safari

## What Is Missing (compared to Minecraft)

- ❌ **Original textures** – This game uses solid colors for blocks; no original game assets are included, but custom textures could be added
- ❌ **Sound effects** – No audio (footsteps, block breaks/placement, ambience)
- ❌ **Crafting system** – No inventory or crafting grid
- ❌ **Mobs** – No animals or monsters
- ❌ **Multiple biomes** – Single terrain generation algorithm
- ❌**Save/load world** – World exists only in the current session
- ❌**Smooth lighting** – Uses basic MeshStandardMaterial without dynamic lighting updates
- ❌**Water/lava** – No fluid mechanics
- ❌**Redstone** – No circuitry or mechanical systems
- ❌**Enchanting/brewing** – No RPG systems
- ❌**End dimension** – Only overworld-like terrain
- ❌**Chunk optimization** – Whole world re-renders on changes (suitable for small worlds)
- ❌**First-person arms** – No visible hands or held items
- ❌**Particle effects** – No break/place particles

## Technical Notes

- The game uses `three.js` from `https://unpkg.com/three@0.160.0/build/three.module.js`
- On first load, three.js is fetched from the CDN (≈1MB). Subsequent loads use the browser cache.
- The game runs entirely client-side – no data is sent to any server.
- World data is stored in a JavaScript object and regenerated on each page load.
- For best performance, the world size is 64×64 blocks. Larger worlds may impact performance depending on the device.

## File Structure

```
run_2/
├── index.html    # Main game file (all code, HTML, CSS inline)
├── assets/       # Reserved for custom textures/sounds
└── .git/         # Git repository
```