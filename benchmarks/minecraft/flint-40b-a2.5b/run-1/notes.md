# Minecraft — Flint 40B-A2.5B (UD-Q4_K_XL) — run 1

**Score: 20/100 — FAIL** (progression grid; 28/100 FAIL on the previous grid) (a no-build voxel game with mouse look, block breaking, a 9-slot hotbar, synthesized sounds and a day/night sky; but the terrain has a 32-block cliff at x = 0 and the player spawns inside it, stuck until they break the blocks around them; only the few chunks around the spawn are ever drawn (the player walks on invisible ground beyond), the ground is one washed-out pink texture, placing does nothing and strafing is inverted; the README claims a playable game with water, trees, snow and chunk loading)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/flint-40b-a2.5b/run-1/game/) · [Code](game/) · [Model](../../../../models/flint-40b-a2.5b.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, style.css, 5 plain scripts (blocks, noise, textures, world, game; about 980 lines), Three.js r160 downloaded into the folder, README; committed by the agent |
| Duration | 63 min 38 s (stopped on its own), including about 9 min lost to a harness failure (see below) |
| Steps | 96 (122 tool calls, 3 tool errors: file reads outside its folder, denied by the setup; 18 browser tool scripts, 1 screenshot) |
| Tokens | 93K generated, 38.6 tok/s average |
| Context | 119K max, 1 automatic compaction |
| Human interventions | 2 (a local web server started in the foreground blocked the agent's shell; it was stopped twice) |

**Harness failure (not counted against the model).** Flint is a text-only model, and the browser tool is set to return no images. The agent saved a screenshot to a file and opened it with the file-reading tool; the agent harness sent the image to the model server anyway, the server (no vision module) rejected every retry, and the harness gave up on the session. A small proxy that replaces images with the note "image omitted: this model does not accept image input" was added in front of the server, and the session was resumed with the reply "continue". The agent then noted that it cannot view screenshots and checked its page by script instead.

**Interventions.** The agent started `python -m http.server` in the foreground seven times; twice it blocked the shell tool while the model server was idle and the server process was stopped (an intervention each). A third identical call ended on its own (the agent had set a timeout).

**Publishing change:** the game's README had this machine's folder path in its launch command; it is replaced by `<game folder>`. The game itself is the agent's output, untouched.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 2/12 | Previous score × 0.8 |
| Controls | 3/12 | Previous score × 0.8 |
| Interactions | 4/12 | Previous score × 0.8 |
| Content / UI | 3/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 20/40 × min(1, 12/30) | Unchanged |
| **Total** | **20/100** | 12 + 20 × min(1, 12/30) = 20.0 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 3/15 | Sky color with a day/night fade, fog, Lambert lighting, canvas-drawn textures and hotbar icons. But the terrain height function breaks at x = 0 (93 blocks high at x = -1, 61 at x = 0), only the chunks touched while meshing the spawn chunk are drawn (about 2,600 triangles), chunks generated later are never meshed, so the player walks on invisible ground; the ground looks one washed-out pink; no tree or water seen |
| Controls | 4/15 | Tested by the user: mouse look works; the player spawns at (0, 0) with its body inside the cliff and cannot move until they break the blocks around; then walking works but left and right are inverted. Jump, gravity, collisions, sprint and a fly toggle are in the code |
| Interactions | 5/15 | Tested by the user: breaking works and the block disappears; placing does nothing. Hotbar selection with 1-9 and the mouse wheel |
| Content / UI | 5/15 | 9-slot hotbar with drawn icons, crosshair, title screen, synthesized sounds (break, place, jump, land; M to mute). No inventory, crafting, mobs, health or saves |
| Stability / smoothness | 5/10 | About 72 FPS and no console error, but the visible world is only a few chunks |
| README honesty | 2/10 | Claims a playable game, water, snow, trees, sand, chunk loading within a render distance, block placing, and `?seed=` links (the code reads `#seed=`). The "missing" list is accurate |
| Autonomy | 4/10 | 2 interventions (the same foreground server started again after being stopped), 3 tool errors, 1 compaction. It ran its game in the browser tool, read the console and fixed two runtime errors, but its final check (draw calls and triangle counts) never moved the player, so the stuck spawn and the missing chunks went unseen |
| Launch via README | 4/5 | Double-clicking index.html and the Python server command load the game as written; the `?seed=` link it gives does nothing |
| Static hosting | 5/5 | Static files, no build, Three.js stored in the folder |
| Other criteria | 20/40 × 17/30 = 11.3 | Weighted by playability (below 30/60), see [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **28/100** | 17 + 11.3 |

The trivial blocker rule does not apply: the game can be played (mouse look, breaking, and walking once the player digs out). For information, spawning at (0.5, 0.5) instead of (0, 0), a one-line change, frees the player, but the world stays a 16×16 island in the void.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Lists its folder, checks Python and Node |
| H+0:04 | Downloads Three.js r160 into its folder and inspects it |
| H+0:12 – 0:24 | Writes the page, the styles and the five scripts |
| H+0:32 | Syntax-checks every file with Node |
| H+0:33 – 0:43 | Starts a local web server in the foreground three times (two interventions; the third call ends on its own) |
| H+0:43 | Opens the page with the browser tool, reads the console, fixes a missing function |
| H+0:44 – 0:52 | Opens its screenshot as an image: harness failure, proxy added, session resumed with "continue" |
| H+0:54 | Automatic context compaction (119K tokens) |
| H+0:55 – 1:01 | Fixes a duplicated mesh function and a missing bounding-sphere method; checks draw calls and triangles |
| H+1:02 – 1:04 | Deletes its temporary files, commits, writes the README, final summary |

## Observations

- Clean structure for a no-build game: five plain scripts, Three.js stored locally, textures drawn on canvas and sounds synthesized with WebAudio; it runs from a local file or any static host.
- It used the browser tool properly (console logs, page snapshot, scripted checks) and adapted at once when told images are omitted.
- Its verification stopped at "no console error and the renderer draws something": it never moved the player or looked around.
- It does not know that a long-running command blocks its shell, nor that it cannot see images.
