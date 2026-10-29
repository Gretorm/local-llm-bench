# Groot Minecraft Clone

A Minecraft-like voxel world playable in the browser, built from scratch with custom-generated assets (no original Minecraft files).

## How to launch

### Option 1 — Open directly (requires internet for the Three.js CDN)
1. Open `index.html` in any modern browser (Chrome/Edge/Firefox).
2. Click inside the canvas to lock the pointer, then:
   - **W / A / S / D** (or arrow keys) to move forward/left/back/right.
   - **Mouse** (while pointer is locked) to look around.
   - **Scroll wheel** to adjust movement sensitivity.

### Option 2 — Local static server (recommended for sharing a link)
Serve the current directory and open the provided URL:

```powershell
python -m http.server 8080
```
Then open: **http://localhost:8080/index.html**

To share with others, host the single `index.html` file on any static file service (GitHub Pages, Netlify, Vercel, S3 bucket, etc.). No build step or backend is required.

## Choices made and why

| Choice | Reason |
|---|---|
| **Three.js (WebGL)** | Only practical way to render a 3D voxel world in-browser with good performance; works on static hosting via CDN. |
| **Voxel terrain generation** | Matches Minecraft's block-based world: dirt below, grass/water on the surface, air above, generated via a sine+noise elevation map. |
| **Canvas-generated textures** | Constraints forbid original assets. Textures (grass top/side, dirt top/side, water) are generated as 64×64 noisy images on an HTML canvas. |
| **`THREE.BufferGeometry`** | Renders only *exposed* faces grouped by texture type, keeping the mesh count tiny (a handful of meshes) instead of one cube per voxel — fast and scalable. |
| **Single `index.html`** | Enables zero-install, link-shareable static hosting and trivial local launch. |

## What is done

- 3D voxel world (64×32×64) with terrain: dirt, grass, and water patches.
- Custom textured surfaces (grass top/side, dirt top/side, water) generated via canvas.
- Only exposed faces are rendered (BufferGeometry), so it runs fast.
- Player position follows the terrain surface (eye level ~1.6 voxels above ground).
- Movement keys (W/A/S/D + arrows) move relative to the current look direction.
- Pointer-locked mouse movement lets you look around like in Minecraft.
- Scroll wheel adjusts movement sensitivity.
- Sky rendered as a blue scene background.

## What is missing compared to real Minecraft

- **No game mechanics**: no crafting, no block placement/replacement, no inventory, no NPCs, no entities.
- **No persistence**: the world is generated in-memory; there is no save/load or server.
- **No collisions/constraints**: you can float in the air or walk over terrain without hit detection; there is no combat or blocking.
- **No animation**: water is a static texture (no flow), no grass animation, no day/night cycle, no lighting changes.
- **No sounds**: no ambient or gameplay audio.
- **No world-building tools**: the terrain is generated once; you cannot build or modify blocks.
- **Limited scale**: a fixed 64×32×64 world (real Minecraft is 256×256×~1000+).
- **No multiplayer / server**: purely client-side, single player.
