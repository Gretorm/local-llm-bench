# MinimalCraft - A Minecraft Clone

## Overview

MinimalCraft is a playable Minecraft-like clone running entirely in the browser with no client-side installation required. It uses HTML5 and Three.js WebGL for rendering, and can be hosted on any static file hosting service.

## How to Launch

### Option 1: Double-click to play (local)

1. Navigate to: `<game folder>\index.html`
2. Double-click the file to open it in your default web browser
3. Or right-click and select "Open with" -> Chrome/Firefox/Edge

### Option 2: Via local HTTP server (recommended for best compatibility)

1. Ensure Node.js is installed on your PC
2. Open a terminal/command prompt in: `<game folder>`
3. Run: `node server.js`
4. The server will start at `http://localhost:8080`
5. The game will automatically open in Chrome (or open your browser and navigate to the URL)

### Option 3: Static file hosting

Upload all files from the `run_1` directory to your preferred static file hosting service (GitHub Pages, Netlify, Vercel, etc.) and share the resulting link.

## Controls

| Action | Controls |
|--------|----------|
| Move forward | W or Up Arrow |
| Move backward | S or Down Arrow |
| Move left | A or Left Arrow |
| Move right | D or Right Arrow |
| Jump | Spacebar |
| Sprint (hold) | Shift |
| Look around | Mouse movement |
| Break block | Left Click |
| Place block | Right Click |
| Select slot | 1-9 keys |
| Toggle cursor | ESC |

## Game Features

- **Terrain generation**: Procedural heightmap with grass/dirt/stone layers
- **First-person movement**: WASD navigation with jumping and simple collision detection
- **Block breaking**: Left-click to mine blocks, particles effect
- **Block placing**: Right-click to place blocks in front of you
- **Inventory system**: 9 hotbar slots with item counts
- **Falling items**: Destroyed blocks drop as collectible items
- **Visual effects**: Break/particle effects when mining, gold sparkles when placing

## World Generation

The game generates a 5x5 chunk world (80x80 blocks) with:
- Randomized terrain height per chunk
- Grass top layer
- Dirt layer underneath
- Stone layer below that
- Safe spawn area with platform at chunk (0,0)

## What's Done

✓ Playable first-person movement (WASD, jumping)  
✓ Block breaking and placing mechanics  
✓ Inventory system with 9 slots  
✓ Particle effects for mining and placement  
✓ Falling item entities  
✓ Crosshair and UI overlay  
✓ Terrain generation with multiple block types  
✓ Collision detection with world boundaries  
✓ Static file hosting compatible (no install required)  
✓ Works in any modern web browser  

## What's Missing (Compared to Minecraft)

✗ No crafting system  
✗ No mobs or enemies  
✗ No health system or hunger  
✗ No day/night cycle  
✗ No sound effects  
✗ No save/load functionality  
✗ Limited block types (Grass, Dirt, Stone, Wood, Leaves)  
✗ Simple collision detection (may feel "jittery" at times)  
✗ No graphics settings or options menu  
✗ Flat terrain generation (no caves, ore veins, or structures)  
✗ No saving inventory between sessions  
✗ Limited render distance  

## Technical Choices

- **Three.js via CDN**: Uses `https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js` - no build step or installation required, works with any static file host
- **ES Modules**: Native browser support via `<script type="module">`
- **Custom collision detection**: AABB (Axis-Aligned Bounding Box) per-corner check for player hitbox
- **Chunk-based world**: Simple JavaScript object structure for world data, no external dependencies
- **No build pipeline**: Single HTML file with inline CSS and JS - copy to any web server

## File Structure

```
run_1/
├── index.html        - Main game (HTML, CSS, JS)
├── server.js         - Simple Node.js HTTP server for local testing
└── README.md        - This file
```