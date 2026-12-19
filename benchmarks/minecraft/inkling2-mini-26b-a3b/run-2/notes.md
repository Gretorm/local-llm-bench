# Minecraft — Inkling 2 Mini 26B-A3B (UD-IQ3_XXS) — run 2

**Score: 55/100 — PARTIAL** (progression grid; 67/100 PARTIAL on the previous grid) (a no-build voxel game with procedurally textured terrain: terraced hills, lakes with sand beaches, mossy-stone mountains and trees with cut-out leaves, a sky shader with a day/night cycle, clouds and stars, hold-to-break with a progress ring, placing, a hotbar and a creative inventory palette, flying, swimming, title and pause menus, saves in the browser and synthesized sounds; but there is no health, no mobs and no crafting, every block takes the same time to break, and sprint is on Ctrl while the README says Shift. The agent killed the model server by mistake during the run; the session was resumed afterwards)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/inkling2-mini-26b-a3b/run-2/game/) · [Code](game/) · [Model](../../../../models/inkling2-mini-26b-a3b.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, style.css, 14 classic scripts (game, textures, world, sky, input, player, renderer, inventory, mesher, particles, audio, raycast, config; about 2,330 lines), three.js r160 downloaded into `vendor/`, README; not committed by the agent |
| Duration | 2 h 17 min of run time (stopped on its own), plus 1 h 17 min of outage after the agent stopped the model server (see below) |
| Steps | 212 (118 shell commands, 18 of them failing, mostly on PowerShell quoting; 50 browser tool scripts; 10 screenshots read as images) |
| Tokens | 214K generated, 37.4 tok/s average (54 at the start, 18-21 at the end) |
| Context | 119K max, 3 automatic compactions |
| Human interventions | 0 |

**The agent stopped the model server.** At H+0:57 the agent started its test web server on port 8080, the port of the local model server, and the browser tool showed the model server's chat page instead of the game. `netstat` listed two processes on port 8080; the agent took the model server for its own web server and force-killed it. Its next requests reached its own web server, which answered with errors, and the session ended. The session was resumed with the message "continue" on a restarted model server after 1 h 17 min (counted neither as an intervention nor in the run time); the agent then used port 8123.

**Server slowdown (not counted against the model).** Near the end, with the context near 118K tokens, Windows moved about 2 GB of the model server's GPU memory to shared system memory: generation fell from 34-36 to 18-21 tokens per second and a context compaction took about 15 minutes to process.

**Evaluation limits.** Movement, collisions, swimming, flying, breaking, placing, the hotbar, the inventory, saving and the night were tested in a browser without pointer lock, with the game's own functions and dispatched mouse and keyboard events. Mouse look, the real mouse buttons and smoothness were checked by the user in their own browser.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 8/12 | Previous score × 0.8 |
| Controls | 8/12 | Previous score × 0.8 |
| Interactions | 7/12 | Previous score × 0.8 |
| Content / UI | 4/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 31/40 × min(1, 27/30) | Unchanged |
| **Total** | **55/100** | 27 + 31 × min(1, 27/30) = 54.9 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 10/15 | Procedural per-face textures (grass top and side, dirt, stone, cobblestone, bricks, sand, gravel, logs, planks, glass, water, wool, ice, sandstone, mossy stone, bedrock), trees with cut-out leaves, lakes with beaches, terraced hills and mountains, a gradient sky with sun, clouds, stars, day/night lighting and fog, particles. But at night some stone faces stay bright white, log tops poke through the leaves, no block light, no held item, and a progress ring instead of a crack texture |
| Controls | 10/15 | Walking, jumping, gravity, collisions, flying (F), swimming (the player floats) and sprinting (Ctrl, documented as Shift) work; mouse look works (user test). No sneaking |
| Interactions | 9/15 | Hold-to-break, hold-to-place, unbreakable bedrock, hotbar selection with 1-9 and the wheel, an inventory palette that loads a block into the hotbar. Every block breaks in 0.32 s, no drops, infinite blocks |
| Content / UI | 7/15 | Title screen with Play and New World, pause menu, creative inventory, saves of the seed, edits, position and time, clock, FPS and coordinates, a fly button, touch controls, synthesized sounds (break, place, jump, hurt, clicks). No health, hunger, mobs or crafting |
| Stability / smoothness | 8/10 | No console error; smooth in the user's browser |
| README honesty | 8/10 | The "not included" list (no mobs, combat, health, crafting) and the architecture are accurate; but Shift is given for sprint (it is Ctrl), and the frame rates are the agent's own headless measurements |
| Autonomy | 5/10 | No intervention, stopped on its own, real browser tests that found and fixed four serious bugs (missing texture coordinates, half-drawn faces, a wrong raycast normal, blank hotbar icons). But it ran its test server on the model server's port and killed the model server, losing the session; 18 failing shell commands and one malformed tool call |
| Launch via README | 5/5 | Double-clicking index.html (classic scripts) or `python -m http.server 8080` loads the game as written |
| Static hosting | 5/5 | Static files, no build, three.js stored in the folder, no external request |
| Other criteria | 31/40 × min(1, 36/30) = 31 | See [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **67/100** | 36 + 31; set by the user, one point below the best Qwen3.8 27B run |

The trivial blocker rule does not apply: the game is playable as delivered.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Lists its folder, checks Node, npm and Python, lists the browser tools |
| H+0:01 | Downloads three.js r160 into `vendor/` |
| H+0:04 – 0:57 | Writes the modules, the page and the styles; inline Python patches fail in PowerShell, so it switches to the edit tool and full rewrites; first compaction at H+0:42 |
| H+0:57 | Starts a test web server on port 8080; the browser tool shows the model server's page |
| H+0:58 | Misreads `netstat` and force-kills the model server; the session ends at H+1:00 |
| H+2:13 | Session resumed with "continue" (outage of 1 h 17 min, not counted); test server on port 8123 |
| H+2:16 – 2:32 | First real load: fixes a missing export, stale cached scripts, flat gray terrain (texture coordinates never written), faces drawn as single triangles, blank hotbar icons; second compaction at H+2:26 |
| H+2:32 – 2:55 | Fixes the spawn (inside a tree) and the raycast (wrong exit planes and normal); tests breaking, placing, the hotbar, the inventory, flying, pause and touch controls |
| H+3:01 | Third compaction, slowed by the model server's memory problem |
| H+3:21 – 3:34 | Cleans stale exports, final browser check, writes the README, stops its test server, summary |

## Observations

- Much faster than run 1 with the smaller quant on the GPU only: 37 tokens per second on average instead of 23.5, 212 steps instead of 365, 2 h 17 min of run time instead of 3 h 48 min, and less thinking.
- The best-looking world on this setup so far: lakes, beaches, terraced hills, mountains and trees.
- Its browser tests caught real rendering and raycast bugs, and it fixed them.
- No survival content at all: no health, mobs or crafting.
- The server kill came from choosing the most common test port and then misreading which process was its own.
- PowerShell is still its weak point (heredocs, quoting); it worked around it with Node one-liners, script files and the edit tool.
