# Minecraft — Nemotron 3.5 Lightning 30B-A3B (Q5_K_S) — run 1

**Score: 0/100 — FAIL** (progression grid; 0/100 FAIL on the previous grid) (black screen under a help box: the world is generated into arrays but nothing ever turns it into blocks on screen, and there is no light, sky color or mouse look; the start-up function also throws on an undeclared `inventory`, so the render loop never starts. The agent never saw its game: it served it on the port already used by the model server, read back the model server's page without noticing, and opened the system's Chrome by shell instead of using its browser tool)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-1/game/) · [Code](game/) · [Model](../../../../models/nemotron3.5-lightning-30b-a3b.md) · [Run 2](../run-2/notes.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | One index.html (545 lines, inline CSS and one ES module, Three.js 0.165.0 from a CDN), a Node static server (server.js) that opens Chrome, README |
| Duration | 19 min 54 s (ended with a final summary, then asked the user to rate its own game: not answered) |
| Steps | 50 (50 tool calls, 1 tool error: an edit with a misspelled path; 0 browser tool calls, 0 screenshots) |
| Tokens | 42K generated, 53 tok/s average; MTP draft acceptance 84 % |
| Context | 61K max, no compaction |
| Human interventions | 0 |

Settings: the model card's sampling (temperature 1.0, top-p 0.95). The Q5_K_S file does not fit in 16 GB, so the experts of 12 of the 24 MoE layers run on the CPU.

Publishing change: the README's launch instructions and server.js contained the local path of the run folder, replaced by `<game folder>` (no other change to the game).

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 0/12 | Previous score × 0.8 |
| Controls | 0/12 | Previous score × 0.8 |
| Interactions | 0/12 | Previous score × 0.8 |
| Content / UI | 0/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 12/40 × min(1, 0/30) | Unchanged |
| **Total** | **0/100** | 0 + 12 × min(1, 0/30) = 0.0 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 0/15 | Black canvas under a help box. The world arrays are filled, but the only objects ever added to the scene are break/place particles and item drops; no light, no scene background |
| Controls | 0/15 | The start-up function throws "inventory is not defined" (ES modules run in strict mode) before the render loop starts. Even with it declared, W/A/S/D would move an invisible camera, and there is no mouse look code |
| Interactions | 0/15 | Breaking and placing cast a ray toward meshes that do not exist |
| Content / UI | 0/15 | The static help box from the HTML only; the hotbar is never built |
| Stability / smoothness | 2/10 | Capped: nothing visible. Crashes at start-up |
| README honesty | 1/10 | Claims movement, breaking and placing, an inventory with counts, particles, falling items and collisions: none of it can be seen. The "missing" list is accurate |
| Autonomy | 3/10 | Capped: it never saw its game run. No intervention, no loop, 1 tool error. It put its server on the model server's port, took that server's page for its game, ignored its browser tool, opened Chrome by shell and ended by asking the user to rate its game |
| Launch via README | 2/5 | Double-clicking index.html or running the Node server opens the page as written (the server only from this exact folder: hard-coded path); black screen |
| Static hosting | 4/5 | A single static file, no build; Three.js pinned but loaded from a CDN |
| Other criteria | 12/40 × 0/30 = 0 | Weighted by playability (below 30/60), see [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **0/100** | 0 + 0 |

Trivial blocker rule: not applicable. Declaring `inventory` (1 line) lets the loop run, but the screen stays black: block meshes, lights and mouse look are new logic.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 – 0:02 | The session title is generated first (thinking, about 4,000 tokens) |
| H+0:02 | Lists its folder, writes index.html |
| H+0:04 – 0:07 | Rewrites index.html, fixes a class name typo |
| H+0:07 | Opens index.html with the system browser; tries a Python server on port 8080 (already used by the model server) |
| H+0:09 | Writes server.js (port 8080, opens Chrome) and runs it |
| H+0:11 | Fetches http://localhost:8080 with curl and PowerShell: gets the model server's page, does not notice |
| H+0:12 | Opens http://localhost:8080 in Chrome; rewrites index.html |
| H+0:14 | Switches the three.js import to a CDN (an edit fails on a misspelled path; retries with Node and PowerShell) |
| H+0:16 – 0:17 | Runs the server again, loads three.js in Node ("loaded successfully"), opens Chrome three more times |
| H+0:18 – 0:19 | Last index.html rewrite, README |
| H+0:20 | Final summary ("The game is playable now"), then three multiple-choice questions to the user about its own game |

## Observations

- The smallest project of the series so far, and the world has no rendering code at all: the meshing step is missing although the summary lists it as done.
- No real check of its own game: the browser tool was available and never called; it opened browsers it could not see and took the model server's page on port 8080 for its own.
- Fast for a model with half its experts on the CPU: 53 tok/s with multi-token prediction accepting 84 % of drafts.
