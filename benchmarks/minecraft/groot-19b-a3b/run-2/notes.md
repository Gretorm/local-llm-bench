# Minecraft — Groot 19B-A3B (i1-Q4_K_M) — run 2

**Score: 0/100 — FAIL** (progression grid; 0/100 FAIL on the previous grid) (the page stays on "Loading world...": the game's start-up function throws on `THREE.Side.DoubleSide`, which does not exist, before the first frame; behind it, the same three.js errors as run 1; the agent saw one console error left in its last browser check and stopped anyway after 3 minutes)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/groot-19b-a3b/run-2/game/) · [Code](game/) · [Model](../../../../models/groot-19b-a3b.md) · [Run 1](../run-1/notes.md) · [Run 3](../run-3/notes.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, a stylesheet and 3 JavaScript files (692 lines), Three.js r128 downloaded into the folder, launch.bat (Python static server on 127.0.0.1:8000), README |
| Duration | 3 min 21 s (stopped on its own) |
| Steps | 36 (35 tool calls, 2 tool errors: reads of the browser's console log files, which are written outside its folder; 4 browser calls, 0 screenshots) |
| Tokens | 28K generated, 159 tok/s average; MTP draft acceptance 65 % |
| Context | 42K max, no compaction |
| Human interventions | 0 |

Changes from [run 1](../run-1/notes.md), to see whether a different setup helps the model (the prompt is unchanged):

- Sampling temperature 0.6 instead of 1.0 (the model card's setting for precise web coding).
- opencode's Code Mode turned off for the MCP servers (`"codemode": false`), so the whole browser tool list, screenshot included, is shown to the model. It still called the browser through `execute` and never took a screenshot.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 0/12 | Previous score × 0.8 |
| Controls | 0/12 | Previous score × 0.8 |
| Interactions | 0/12 | Previous score × 0.8 |
| Content / UI | 0/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 13/40 × min(1, 0/30) | Unchanged |
| **Total** | **0/100** | 0 + 13 × min(1, 0/30) = 0.0 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 0/15 | A dark page with "Loading world..." forever: `init()` throws "Cannot read properties of undefined (reading 'DoubleSide')". Behind it: base `THREE.Material`, a plain `THREE.Camera`, the renderer's canvas appended inside another `<canvas>` element (never displayed), a loading overlay that is never hidden, about 15,000 separate box meshes |
| Controls | 0/15 | The start-up function dies before the input listeners are added |
| Interactions | 0/15 | Placing and removing blocks on column tops is coded but unreachable |
| Content / UI | 0/15 | The help panel is filled at the end of `init()`: it stays empty |
| Stability / smoothness | 1/10 | Capped: nothing visible; uncaught error at start-up |
| README honesty | 1/10 | "A playable Minecraft clone", movement, mouse look, placing and removing blocks listed as implemented: nothing works. The "missing" list is accurate |
| Autonomy | 3/10 | Ran its game in the browser, but could not read the errors (it followed the link to the console log file, outside its folder, instead of asking the browser tool for the console messages) and stopped with an error still reported. No intervention, no loop, 2 tool errors, no screenshot |
| Launch via README | 3/5 | launch.bat and the Python command work as written; the page stays on the loading text |
| Static hosting | 5/5 | Plain static files, Three.js vendored, no build, no CDN |
| Other criteria | 13/40 × 0/30 = 0 | Weighted by playability, see [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **0/100** | |

Trivial blocker rule: not applicable. `THREE.Side.DoubleSide` → `THREE.DoubleSide` is one line, but drawing anything also needs drawable materials, a perspective camera, the renderer in the page and the loading overlay hidden.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Plan: Three.js, canvas textures, separate files |
| H+0:00 – 0:01 | Lists the empty folder 4 times (no output in its shell); downloads three.js r128 into `js/` |
| H+0:01 – 0:02 | textures.js, world.js, game.js; rewrites game.js at once ("I made a mess with the THREE API"), still with `THREE.Camera`, `THREE.Material` and `THREE.Side.DoubleSide` |
| H+0:02 | index.html, stylesheet, launch.bat; starts a Python server on 127.0.0.1:8000 |
| H+0:02 – 0:03 | Browser: "Console: 2 errors, 2 warnings"; reading the log file is refused (outside its folder); greps the minified three.js for `DoubleSide` |
| H+0:03 | README; reloads: "Console: 1 errors" → "The game is complete and serving." Stops |

## Observations

- The fastest run on this leaderboard so far (159 tok/s), and the shortest.
- Same invented three.js API as run 1, plus a new one: lower temperature did not fix the model's knowledge.
- The browser told it about an error twice; it stopped without reading it.
- The browser tool saves console logs and page snapshots to files outside the agent's folder, and links to them in its answers. An agent that follows the link is refused by the sandbox; the console messages tool returns them directly.
