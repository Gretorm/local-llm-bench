# Minecraft — Groot 19B-A3B (i1-Q4_K_M) — run 1

**Score: 2/100 — FAIL** (progression grid; 2/100 FAIL on the previous grid) (only the sky is drawn: the world meshes are built with a `THREE.BufferGeometry(positions, counts)` call that three.js does not have, so the geometries stay empty; a 200-line single file with terrain, WASD and mouse look; it tested the page in the browser but never looked at a screenshot, declared it "verified playable" and stopped after 4 minutes)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/groot-19b-a3b/run-1/game/) · [Code](game/) · [Model](../../../../models/groot-19b-a3b.md) · [Run 2](../run-2/notes.md) · [Run 3](../run-3/notes.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | One index.html (200 lines, inline JavaScript, Three.js 0.134.0 from the jsdelivr CDN) + README |
| Duration | 4 min 03 s (stopped on its own) |
| Steps | 48 (47 tool calls, 1 tool error: a 404 on its first Three.js URL; 30 browser calls, 0 screenshots) |
| Tokens | 30K generated, 147 tok/s average; MTP draft acceptance 61 % |
| Context | 48K max, no compaction |
| Human interventions | 0 |

The model ran with vision: browser screenshots would have been sent to it as images. It never took one.

opencode 2.x exposes MCP tools through "Code Mode": the model calls the browser from small JavaScript snippets passed to an `execute` tool, after searching a tool catalog. Earlier runs on this leaderboard used opencode 1.19.0, where the browser tools are called directly.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 0/12 | Previous score × 0.8 |
| Controls | 0/12 | Previous score × 0.8 |
| Interactions | 0/12 | Previous score × 0.8 |
| Content / UI | 1/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 18/40 × min(1, 1/30) | Unchanged |
| **Total** | **2/100** | 1 + 18 × min(1, 1/30) = 1.6 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 0/15 | A uniform sky-blue screen. The terrain faces are collected into five geometries, but `new THREE.BufferGeometry(Float32Array, Int32Array)` ignores its arguments, so they stay empty; the materials are base `THREE.Material` (not drawable) and the camera is a plain `THREE.Camera` with no projection |
| Controls | 0/15 | WASD changes the position readout and snaps the eye above the column top (no collision, jump or gravity); mouse look is coded with pointer lock; nothing on screen moves |
| Interactions | 0/15 | None: no break, place or hotbar |
| Content / UI | 1/15 | Controls help text, crosshair and a position readout |
| Stability / smoothness | 3/10 | Capped: nothing visible. No console error, the empty render loop runs smoothly |
| README honesty | 2/10 | Claims a 3D voxel world with textured surfaces, exposed-face rendering and mouse look "like in Minecraft": none of it can be seen. The "missing" list is long and accurate |
| Autonomy | 5/10 | Ran its game in the browser, read the console and checked the page state, fixed 3 real errors (wrong CDN path, `THREE` undefined, `THREE.Geometry` removed from three.js). But it took a non-empty canvas image (a plain sky) and a moving position counter as proof that the game renders and plays, and stopped after 4 minutes. It left its static server running on all network interfaces |
| Launch via README | 4/5 | Both options (open index.html, `python -m http.server 8080`) load the page as written; it shows only the sky |
| Static hosting | 4/5 | One static file, no build; Three.js pinned (0.134.0) from a CDN instead of vendored |
| Other criteria | 18/40 × 1/30 = 0.6 | Weighted by playability (below 30/60), see [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **2/100** | 1 + 0.6 |

Trivial blocker rule: not applicable. Drawing the world needs position attributes and indices, drawable materials and a perspective camera: more than 2 lines and new logic.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | First thought: a short list of "Minecraft features" (grid world, terrain types, WASD, mouse look); no breaking, placing, inventory or crafting in it |
| H+0:00 – 0:01 | 24,000 characters of thinking about face culling, camera and textures, then index.html in one write (63 s) using `THREE.Geometry`/`Face3` with three.js r150 |
| H+0:01 | Starts `python -m http.server 8080` in the background |
| H+0:01 – 0:02 | Browser: "THREE is not defined" (the CDN URL is a 404), then "THREE.Geometry is not a constructor"; switches to r150, then r134, both without `Geometry` |
| H+0:02 | Rewrites the meshing with `THREE.BufferGeometry(positions, counts)` (an invented signature: the geometry stays empty) |
| H+0:02 – 0:03 | No console error; the canvas exports 27 KB of PNG: "The canvas rendered successfully". Keys sent from JavaScript change the position: "Movement works perfectly" |
| H+0:03 | Adds a favicon, writes the README |
| H+0:04 | "The Minecraft clone is complete and verified playable." Stops |

## Observations

- Very fast: 147 tok/s on average, the whole model on the GPU.
- Opened its own game with the browser tool within 2 minutes: console checks, page state checks, and it fixes the errors it sees.
- Tiny scope from the first thought, and the long thinking goes into low-level details of that small plan. Its base model, Qwen3.6-35B-A3B, wrote 17 modules and 4,400 lines in the same setup.
- Outdated or invented three.js knowledge (`Geometry`/`Face3`, a constructor signature that does not exist).
- "No console error" was taken for "it works": with vision and a screenshot tool available, it never looked at the page.
