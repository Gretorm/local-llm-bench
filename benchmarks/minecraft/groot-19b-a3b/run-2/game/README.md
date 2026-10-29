# Minecraft Clone (Browser-Based)

A playable Minecraft clone that runs entirely in the web browser. No installation required on the player's side — just serve the files and share the link.

## How to launch on Windows 11

### Option 1: Use the launch script (recommended)
1. Make sure Python is installed (comes with most Windows setups, or install from python.org).
2. Run the provided batch script:
   ```
   .\launch.bat
   ```
3. It starts a local server on `http://localhost:8000`. Open that URL in any modern browser (Chrome, Edge, Firefox).

### Option 2: Start the server manually
```powershell
python -m http.server 8000 --bind 127.0.0.1
```
Then open `http://localhost:8000`.

### Option 3: Static hosting / sharing
Upload the entire directory (index.html, css/, js/) to any static file hosting service (GitHub Pages, Netlify, Vercel, S3, etc.) and share the link. The game works from any `http://` or `https://` origin. (Note: it does not work from `file://` due to WebGL/Canvas security restrictions.)

## How to play

- **Movement**: W / A / S / D or Arrow keys (forward, left, backward, right) relative to your current direction.
- **Look around**: Move the mouse horizontally — the center of the screen is straight ahead; left/right edges rotate your view.
- **Add a block**: Right-click on the canvas.
- **Remove a block**: Left-click on the canvas.
- **Select block type**: Press keys 1–6:
  1. Dirt
  2. Grass
  3. Stone
  4. Wood
  5. Water
  6. Sky

Blocks are added on top of columns and removed from the top, so you can build structures and terrain.

## Technologies and choices

- **Three.js (r128)**: Bundled locally (`js/three.min.js`, ~600 KB) so the game works offline and on any static host without CDN dependencies.
- **HTML5 Canvas textures**: All block textures (dirt, grass, stone, wood, water, sky) are generated programmatically at runtime using HTML5 Canvas and noise patterns. No external image assets or original Minecraft files are used.
- **World model**: A 32×32 grid of columns. Each column stores a stack of block types. Dirt layers (6 deep) form the ground; terrain blocks sit above. Terrain is generated with hilly variation seeded deterministically.
- **Rendering**: Each block is a `THREE.Mesh` with a shared `BoxGeometry(1,1,1)` and a material per block type. Reusing geometry keeps memory and rendering efficient (~10k–15k meshes).
- **Player model**: A point at eye height (1.6 units) clamped above the ground column; movement is constrained to stay in bounds and above ground.

## What is implemented

- 3D world with terrain generation (hilly, grassy terrain with stone/dirt patches).
- 6 block types with custom-generated textures.
- Player movement with W/A/S/D and arrows, and mouse-based look-around.
- Block placement (right-click) and removal (left-click) on top of columns.
- Block type selection via keys 1–6.
- HUD with instructions and selected block type.

## What is missing compared to the real Minecraft

- **No server / no persistence**: The world regenerates on each page load; there is no game state saved to disk or shared between players. It is a single-player client-side game.
- **No gravity / physics**: Blocks are placed on top of columns; there are no floating blocks or physics (which matches Minecraft's static block behavior, but there is no "dropped item" physics).
- **No animals, no particles, no fluids**: Water is a texture, not a fluid; no moving particles.
- **No mining/digging below ground**: Dirt is rendered as a fixed 6-layer ground; you cannot dig into it and expose lower layers.
- **No crafting, no inventory, no UI panels**: There is no inventory management, crafting grid, or settings UI.
- **No multiplayer, no chat, no real-time sharing**: It is a single-player browser game.
- **No audio**: No sounds are included.
- **Limited world size**: 32×32 columns (real Minecraft is 256×256 per level, effectively infinite).
- **Simplified block interaction**: Clicks target columns by screen offset rather than precise face detection; overhangs (blocks floating above air) are not supported (blocks only stack on top).

## Files

```
index.html          # Main page
css/style.css       # Styling
js/three.min.js     # Bundled Three.js r128
js/textures.js      # Programmatic texture generation
js/world.js         # World data structure and terrain generation
js/game.js          # Game logic: rendering, movement, interaction
launch.bat          # Windows 11 launch script (starts Python http.server)
```
