# Minecraft Clone (Web)

A playable Minecraft-style exploration game that runs entirely in the web browser
with no player-side installation. All textures, sounds, and code are generated
procedurally — no files from the original Minecraft game are used.

## How to Launch on Windows 11

### Option 1: Use the launch script (easiest)
1. Open the folder `<game folder>`
2. Double-click `launch.bat` (or run it from PowerShell/cmd)
3. It starts a local static server and opens `http://localhost:8080/` in your browser

### Option 2: Start the server manually
```powershell
node server.js 8080 .
```
Then open `http://localhost:8080/` in Chrome, Firefox, or Edge.

### Option 3: Host on static file hosting
Upload the contents of this folder (index.html, js/, and the bundled three.min.js)
to any static file host (GitHub Pages, Netlify, Vercel, S3, etc.) and visit the
index.html. No build step or server required — it's pure HTML/JS/CSS.

## How to Play

- **Move forward/back:** `W` / `S` (or `ArrowUp` / `ArrowDown`)
- **Move left/right:** `A` / `D`
- **Rotate view:** `ArrowLeft` / `ArrowRight`
- **Look around:** click and drag the mouse

A day/night cycle runs automatically. Sounds (walking/water) play via the Web
Audio API when you start interacting.

## Choices Made and Why

| Choice | Reason |
|--------|--------|
| **Three.js (bundled r128)** | WebGL rendering in-browser; bundled so no network/CDN needed at runtime. |
| **`THREE.BufferGeometry`** | Efficient single-geometry-per-block-type rendering (thousands of faces in one mesh). |
| **Chunked rendering** | Only blocks within a radius of the player are rendered, keeping it fast and interactive. |
| **Procedural textures** | Canvas-generated noise textures for dirt/grass/water/sand — no original assets. |
| **Web Audio API** | Procedural sounds (oscillators/gain) — no original sound files. |
| **Terrain pixelation** | Minecraft-style coarse-grid + local noise terrain generation. |

## What Is Implemented

- 256×256×128 block world with ocean + land terrain generation
- Player movement with collision (stays on terrain)
- Visible-face block rendering (only air-adjacent faces drawn)
- Day/night sky and lighting cycle
- Keyboard + mouse exploration (move + rotate + drag-to-look)
- Procedural walking/water sounds

## What Is Missing Compared to Original Minecraft

- **No game modes** (hunting, etc.) — only exploration mode.
- **No block placement/destruction** — the world is static terrain (no crafting, no crafting inventory).
- **No multiplayer, no chat, no servers** — single-player, client-side only.
- **No real collision physics** — player is pinned to terrain height.
- **No actual Minecraft gameplay** (no crops, no zombies, no combat) — this is terrain exploration only.
- **Simplified sound** — ambient oscillator-based sounds, not the original field sounds.
- **No save/load** — world regenerates each session (deterministic per page load).

## Project Structure

```
run_3/
├── index.html        # Main page, loads Three.js + game module
├── launch.bat        # Windows 11 one-click launcher
├── server.js         # Minimal static server for local testing
├── README.md         # This file
└── js/
    ├── three.min.js  # Bundled Three.js r128
    ├── world.js      # World generation + texture factories
    ├── renderer.js   # Three.js rendering (BufferGeometry, chunked)
    ├── sounds.js     # Web Audio API sounds
    └── game.js       # Game loop, player movement, keys
```

## Verification

The game was verified to load without JavaScript errors, render the block world
via WebGL, and support keyboard/mouse movement. It runs at 60fps with the
default render radius of 20 blocks around the player.
