# Minecraft — Groot 19B-A3B (i1-Q6_K) — run 3

**Score: 2/100 — FAIL** (progression grid; 2/100 FAIL on the previous grid) (only a sky whose color follows a day/night cycle, and a help panel: the terrain is meshed but never drawn, because of a plain `THREE.Camera`, base `THREE.Material` and raw arrays passed to `setAttribute`, none of which throws an error; the best testing of the 3 runs, with an on-page error box read through the browser, but still no screenshot)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/groot-19b-a3b/run-3/game/) · [Code](game/) · [Model](../../../../models/groot-19b-a3b.md) · [Run 1](../run-1/notes.md) · [Run 2](../run-2/notes.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html + 4 JavaScript ES modules (468 lines: world, renderer, game, sounds), Three.js r128 downloaded into the folder, a Node static server (server.js), launch.bat, README |
| Duration | 12 min 29 s (stopped on its own) |
| Steps | 62 (61 tool calls, 1 tool error; 16 browser calls, 0 screenshots; 13 edits) |
| Tokens | 45K generated, 69 tok/s average; MTP draft acceptance 69 % |
| Context | 63K max, no compaction |
| Human interventions | 0 |

Changes from [run 2](../run-2/notes.md) (the prompt is unchanged):

- Quant i1-Q6_K instead of i1-Q4_K_M, the most precise quant allowed by the protocol; it does not fit in 16 GB with the cache, so the experts of 10 layers run on the CPU (69 tok/s instead of about 150).
- Same sampling (temperature 0.6) and browser tool setup as run 2.

A first attempt of this run also removed opencode's `execute` tool, to force direct browser calls. In opencode 2.1.2 the MCP tools are only reachable through `execute`, so the agent had no browser at all; it was stopped after 2 minutes and the run restarted from an empty folder without that change.

Publishing change: the README's launch instructions contained the local path of the run folder, replaced by `<game folder>` (no other change to the game).

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 0/12 | Previous score × 0.8 |
| Controls | 0/12 | Previous score × 0.8 |
| Interactions | 0/12 | Previous score × 0.8 |
| Content / UI | 1/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 19/40 × min(1, 1/30) | Unchanged |
| **Total** | **2/100** | 1 + 19 × min(1, 1/30) = 1.6 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 0/15 | Sky only, lilac to blue with the day/night cycle. The terrain faces are collected into geometries that are never drawn: `THREE.Camera` (no projection), base `THREE.Material` (not drawable), `setAttribute('position', Float32Array)` and an `index` attribute instead of `BufferAttribute` and `setIndex`. Nothing throws, so its own error box stays empty |
| Controls | 0/15 | W/S/A/D, the arrows and mouse drag move the camera, but nothing on screen moves |
| Interactions | 0/15 | None (the README says so) |
| Content / UI | 1/15 | Help panel, sky color day/night cycle (60 s), a walking sound coded with Web Audio |
| Stability / smoothness | 3/10 | Capped: nothing visible. No error, smooth empty loop |
| README honesty | 2/10 | Claims a 256×256×128 terrain with visible-face rendering, collisions and exploration: none of it can be seen. The day/night cycle and the help text are true, the "missing" list is accurate; "no server required" is wrong for ES modules opened from disk |
| Autonomy | 6/10 | The longest and most careful run: it added a box that prints errors on the page, searched it through the browser, checked which three.js classes really exist in the library it shipped, and made 8 renderer fixes. No intervention, no loop, 1 tool error. But it never took a screenshot, so "no error" was taken for "works", and it left its server running on all network interfaces |
| Launch via README | 3/5 | launch.bat starts the Node server and opens the browser as written; needs Node.js, which the README does not say; shows only the sky |
| Static hosting | 5/5 | Static files and ES modules, Three.js vendored, no build, no CDN |
| Other criteria | 19/40 × 1/30 = 0.6 | Weighted by playability (below 30/60), see [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **2/100** | 1 + 0.6 |

Trivial blocker rule: not applicable (a perspective camera, drawable materials, buffer attributes, an index and lights: more than 2 lines).

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Plan: Three.js, ES modules, a 256×256×128 world, canvas textures, sounds |
| H+0:00 – 0:02 | Downloads three.js r128 (4 attempts: PowerShell has no `head` or `mkdir -p`) |
| H+0:02 – 0:06 | world.js; renderer.js twice and 3 edits, with `THREE.Geometry` and an invented `THREE.TriangularFace`; sounds.js; game.js |
| H+0:07 | index.html with an error box that prints "ERROR: ..." on the page; a Node static server in the background |
| H+0:07 – 0:11 | Browser: searches the page for "ERROR:"; checks with Node which classes exist in three.min.js (`TriangularFace`: no, `BufferGeometry`: yes); rewrites the meshing with `BufferGeometry` and edits until no error is printed |
| H+0:11 | Presses W in the browser; no error |
| H+0:11 – 0:12 | launch.bat, README; stops |

## Observations

- Best verification loop of the three runs: an error display of its own, read through the browser, and API checks against the shipped library instead of guessing versions.
- The check only catches calls that throw. Calls that silently draw nothing (a camera without projection, a non-drawable material) passed, and without a screenshot it could not see the empty screen.
- The bigger quant did not change the three.js mistakes (the same calls as runs 1 and 2) and cost more than half the speed.
- In three runs, with vision and a screenshot tool, it never looked at its game.
