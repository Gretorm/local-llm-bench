# Qwen4 35B-A3B

| | |
|---|---|
| Weights | `Qwen4-35B-A3B-UD-IQ2_XS-00001-of-00002.gguf` (12.95 GB, run 1), `Qwen4-35B-A3B-UD-IQ3_XXS-00001-of-00002.gguf` (17.21 GB, run 2) and `Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf` (20.52 GB, run 3, with the updated MTP head published by Qwen) from [unsloth/Qwen4-35B-A3B-GGUF](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF); GSQ-RCO-IQ3_XXS from ISTA-DASLab (15.54 GB, runs 4 and 5); `Qwen4-35B-A3B-UD-Q6_K_XL-00001-of-00002.gguf` (30.45 GB, runs 6 and 7) with its own Q8_0 n-gram table (21.76 GB), from Unsloth. Runs 1 to 5 with the n-gram table `-00002-of-00002.gguf` (11.52 GB, the same for every Unsloth quant up to UD-Q4_K_XL) and the vision projector `mmproj-F16.gguf`. The Unsloth files were downloaded from Unsloth's ModelScope mirror (the Hugging Face CDN was very slow on release week); every file matches the SHA-256 published on Hugging Face |
| Base | [Qwen/Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B) (Apache-2.0), a Mixture-of-Experts model: 35B parameters, 3B active, 256 experts (8 routed + 1 shared). 40 layers: 10 × (3 Gated DeltaNet linear-attention layers + 1 sparse-attention layer). A 20B n-gram embedding table, a built-in MTP drafter, context up to 1M tokens, vision input, thinking on by default |
| Engine | llama.cpp, official Vulkan build: b12994 (runs 1 and 2), b13077 (runs 3, 6 and 7) (Qwen4 support from [ggml-org/llama.cpp#33626](https://github.com/ggml-org/llama.cpp/pull/33626)). Runs 4 and 5: [Strata](https://github.com/Niko1221/Strata) engine 0.1.79, HIP build for the RX 9070 |
| Memory | Run 1 (UD-IQ2_XS): 14.8 GB of VRAM at load with the desktop and a video playing, the experts of layers 0-1 in system RAM. Run 2 (UD-IQ3_XXS): 14.9 GB of VRAM at load (no video), the experts of layers 0-11 in system RAM. Run 3 (UD-IQ4_XS): 14.9 GB of VRAM at most, the experts of layers 0-32 pinned in system RAM (13.7 GiB) with the most used ones cached in VRAM; 32 GB of RAM is just enough. Runs 4 and 5 (GSQ-RCO-IQ3_XXS): 9.15 GiB of experts in VRAM, the others pinned in system RAM when needed. Runs 6 and 7 (UD-Q6_K_XL): 14.9 GB of VRAM, the experts of layers 0-31 memory-mapped in system RAM (which they fill: 0.25 GB left at the lowest, without a visible slowdown). The n-gram table stays in system RAM, read on demand from disk |

## Server settings

Run 1 (UD-IQ2_XS), run 2 (UD-IQ3_XXS) with `-ncmoe 12` instead of `-ncmoe 2`:

```
--ple <n-gram table> -ot per_layer_token_embd=CPU --lazy-mode on
-ngl 99 -ncmoe 2 -fa on -c 131072 -np 1
-ctk q8_0 -ctv q8_0 --mmproj mmproj-F16.gguf --no-mmproj-offload
--temp 1.0 --top-p 0.95 --top-k 20 --min-p 0.0 --reasoning-budget 8192
--ctx-checkpoints 16 --cache-ram 4096
```

Run 3 (UD-IQ4_XS): the same, with these options added or changed:

```
-ncmoe 33 --moe-cache-mib 5000 -lm none -ub 1024
--spec-type draft-mtp --spec-draft-n-max 3 --spec-draft-sampling probabilistic
--spec-draft-n-ubatch 512 -ctkd q8_0 -ctvd q8_0 --cache-ram 2048
```

Runs 4 and 5 (GSQ-RCO-IQ3_XXS, Strata):

```
strata launch --family qwen4-35b-a3b --context 131072 --kv int8 --vision cpu
--parallel 1 --tune skip --set STRATA_RAM_KEEP_GIB=3
```

Runs 6 and 7 (UD-Q6_K_XL): the settings of run 1 with its own n-gram table, the environment variable `GGML_VK_ALLOW_GRAPHICS_QUEUE=1`, and these options added or changed:

```
-ncmoe 32 --moe-cache-mib 2400 --moe-cache-cpu-share 1.0 -ub 1024
--spec-type draft-mtp --spec-draft-n-max 3 --spec-draft-sampling probabilistic
--spec-draft-n-ubatch 512 -ctkd q8_0 -ctvd q8_0 --cache-ram 2048
```

- Sampling from the model card.
- Only the 10 sparse-attention layers keep a KV cache: about 1.7 GB at 131K tokens with an 8-bit cache.
- The vision projector runs on the CPU (no VRAM).
- The MTP drafter is not used in runs 1 and 2: at the same VRAM it was not faster (62-65 % of drafted tokens accepted at temperature 0, less at the run's sampling), and its memory pays for more expert layers on the GPU.

## Quant choice

Run 1 aimed at speed, run 2 at quality with a target of about 50 tok/s:

| Config | VRAM (dedicated / shared) | tok/s (temperature 0, short → 20K) | Prompt tok/s at 20K |
|---|---|---|---|
| UD-IQ2_XS + MTP, all on the GPU | 15.65 / 1.13 GB (spills) | 73 → 84 | 397 |
| UD-IQ2_XS + MTP, experts of 3 layers in RAM | 15.64 / 0.51 GB | 97 → 88 | 1,532 |
| **UD-IQ2_XS, no MTP, experts of 2 layers in RAM** (run 1) | **14.81 / 0.25 GB** | **101 → 91** | **2,037** |
| UD-IQ3_XXS + MTP, experts of 18 layers in RAM | 14.96 / 0.39 GB | 48 → 48 | 584 |
| UD-IQ3_XXS + MTP, experts of 16 layers in RAM, no video | 14.99 / 0.33 GB | 51 → 51 | 647 |
| UD-IQ3_XXS, no MTP, experts of 14 layers in RAM, no video | 14.37 / 0.20 GB | 48 → 46 | 711 |
| **UD-IQ3_XXS, no MTP, experts of 12 layers in RAM, no video** (run 2) | **14.98 / 0.20 GB** | **52 → 49** | **817** |

At the run's sampling (temperature 1.0, thinking on), UD-IQ2_XS gives 91 tok/s at 20K. With UD-IQ3_XXS the MTP drafter falls to 43-47 tok/s at that sampling (49-58 % of drafts accepted), below the same quant without it. Each expert layer kept in RAM costs about 3-4 tok/s. Unsloth's KLD figures: 0.162 for UD-IQ2_XS, 0.076 for UD-IQ3_XXS.

## Expert cache (run 3)

Run 3 uses a bigger quant than the VRAM can hold and is still faster than run 2:

| Config (llama.cpp b13077) | VRAM (dedicated / shared) | tok/s (temperature 0, short → 20K) | Prompt tok/s at 20K | tok/s at the run's sampling, 20K |
|---|---|---|---|---|
| UD-IQ3_XXS, no MTP, experts of 12 layers in RAM (run 2 settings) | 14.81 / 0.20 GB | 50 → 47 | 769 | — |
| UD-IQ3_XXS + MTP 2, all experts in RAM, 8192 MiB cache, memory-mapped | 13.87 / 0.33 GB | 52 → 50 | 295 | — |
| same, experts pinned in RAM (`-lm none`) | 13.89 / 14.19 GB | 67 → 62 | 1,067 | — |
| UD-IQ4_XS + MTP 2, all experts pinned in RAM (17.1 GiB), 6000 MiB cache | 14.37 / 14.61 GB | 5 → 5 | 821 | — |
| UD-IQ4_XS, no MTP, experts of 31 layers pinned, 5800 MiB cache | 14.75 / 13.14 GB | 49 → 45 | 1,600 | 45-47 |
| UD-IQ4_XS + MTP 3, experts of 33 layers pinned, 5800 MiB cache | 15.09 / 14.08 GB | 85 → 85 | 1,447 | 59-71 |
| same, probabilistic draft sampling | 15.14 / 14.10 GB | 87 → 90 | 1,453 | 74-85 |
| **same, 5000 MiB cache** (run 3) | **14.68 / 14.07 GB** | **85 → 89** | **1,410** | **77-84** |

- `-lm none` is what makes the expert cache useful on this AMD card: it pins the experts in RAM, which `-lm auto` only does with CUDA. With memory-mapped experts, prompts collapse.
- Two limits on this PC: Vulkan buffers are capped at 2 GiB on Windows ([ggml-org/llama.cpp#33817](https://github.com/ggml-org/llama.cpp/issues/33817)), which limits the cache to about 5800 MiB with this quant, and speed collapses with 17 GiB of pinned experts. Keeping the experts of 7 layers fixed in VRAM avoids both.
- `--spec-draft-sampling probabilistic` keeps the MTP drafter useful at temperature 1.0.

## Strata (runs 4 and 5)

Same machine state for every row; the last column is the average of 3 runs:

| Config | tok/s (temperature 0, short → 20K) | Prompt tok/s at 20K | tok/s at the run's sampling, 20K |
|---|---|---|---|
| llama.cpp b13077, UD-IQ4_XS, run 3 settings | 82 → 85 | 1,407 | 76 |
| Strata, UD-IQ4_XS | 97 → 87 | 1,066 | 91 |
| **Strata, GSQ-RCO-IQ3_XXS** (runs 4 and 5) | **162 → 136** | **1,073** | **123** |

- These speeds were measured with Strata engine 0.1.76; runs 4 and 5 used 0.1.79.
- ISTA-DASLab reports 100.2 % of the BF16 score on 5 benchmarks for this quant and publishes no KLD. Runs 4 and 5 use the IQ4_NL n-gram table of the Unsloth quants instead of the recommended Q8_0 or BF16 one.

## Best quality (runs 6 and 7)

Goal: the most precise quant at 30 tok/s or more. Unsloth's KLD figures: 0.053 for UD-IQ4_XS, 0.038 for UD-Q4_K_XL, 0.025 for UD-Q6_K_XL.

| Config (llama.cpp b13077) | VRAM (dedicated / shared) | tok/s (temperature 0, short → 20K) | Prompt tok/s at 20K | tok/s at the run's sampling, 20K |
|---|---|---|---|---|
| UD-Q4_K_XL + MTP 3, experts of 27 layers pinned, 2400 MiB cache | 14.91 / 15.01 GB | 48 → 46 | 274 | 43-44 |
| UD-Q6_K_XL, no MTP, experts of 27 layers in RAM, no cache | 13.82 / 0.34 GB | 31 → 34 | 482 | 33 |
| UD-Q6_K_XL + MTP 2, all experts in RAM, 5800 MiB cache, misses on the CPU | 12.97 / 0.39 GB | 37 → 41 | 317 | 40-41 |
| **UD-Q6_K_XL + MTP 3, experts of 32 layers in RAM, 2400 MiB cache, misses on the CPU** (runs 6 and 7) | **14.59 / 0.40 GB** | **42 → 51** | **428** | **49-50** |

- `--moe-cache-cpu-share 1.0` makes the CPU compute the experts missing from the cache instead of sending them to the GPU. The experts can then stay memory-mapped, without the limit on pinned memory (about half of the RAM): this 30 GB quant runs faster than the 25 GB one with pinned experts.

## Runs

| Benchmark | Run | Score | Notes |
|---|---|---|---|
| Minecraft | 1 | 35/100 FAIL (progression grid; was 50) | [notes](../benchmarks/minecraft/qwen4-35b-a3b/run-1/notes.md) |
| Minecraft | 2 | 53/100 PARTIAL (progression grid; was 66) | [notes](../benchmarks/minecraft/qwen4-35b-a3b/run-2/notes.md) |
| Minecraft | 3 | 73/100 PARTIAL (progression grid; was 73) | [notes](../benchmarks/minecraft/qwen4-35b-a3b/run-3/notes.md) |
| Minecraft | 4 | 69/100 PARTIAL (progression grid; was 66) | [notes](../benchmarks/minecraft/qwen4-35b-a3b/run-4/notes.md) |
| Minecraft | 5 | 50/100 PARTIAL (progression grid; was 65) | [notes](../benchmarks/minecraft/qwen4-35b-a3b/run-5/notes.md) |
| Minecraft | 6 | 45/100 PARTIAL (progression grid; was 60) | [notes](../benchmarks/minecraft/qwen4-35b-a3b/run-6/notes.md) |
| Minecraft | 7 | 45/100 PARTIAL (progression grid; was 62) | [notes](../benchmarks/minecraft/qwen4-35b-a3b/run-7/notes.md) |

Run 1, with the 2-bit quant, (86 tok/s, 43 minutes, no intervention) builds a no-dependency game with its own WebGL2 renderer, biomes, water, day/night, health and sounds. It tests its game in the browser tool and fixes a blank renderer, but never plays it: breaking a block freezes the world, collisions snap the player back and the game crashes at random.

Run 2, with the 3-bit quant (46 tok/s, 56 minutes, no intervention), fixes run 1's freeze, crashes and broken icons and builds a much richer and very smooth world: 6 biomes, caves, ores, a moon and stars, saves, options, progressive mining that works perfectly. But its movement is mirrored with the camera and its collisions throw the player through the world or snap them a block up, which its page-script tests never caught.

Run 3, with the 4-bit quant (75 tok/s, 82 minutes, no intervention), is the first game of this benchmark with real survival mechanics: crafting, a furnace, tools with durability, hunger and mobs, with correct movement and very smooth play. But broken blocks stay drawn, mobs cannot be hit, the first spawn of a survival world is deadly, and the ores, caves and several biomes announced in its README are missing.

Run 4, with a 3-bit quant on the Strata engine (121 tok/s, 55 minutes, no intervention), writes everything itself, renderer included. Its mining, inventory and crafting work well, and its world has ores, caves and 6 biomes. But the mouse is inverted up/down, the mobs are invisible, the plants show the whole texture sheet, and the ground around the start point is not drawn.

Run 5, with the same setup as run 4 (121 tok/s, 20 minutes, no intervention), stops much earlier with a creative sandbox on three.js: clean rendering, correct movement, flying, sounds and saves. But water cannot be left without flying, only plains exist although 4 biomes are announced, and there is no survival, crafting or mob.

Run 6, with the 6-bit quant (49 tok/s, 64 minutes, no intervention), is a clean creative sandbox with 5 landscapes, correct collisions and saves. But its movement is mirrored with the camera, as in run 2: the agent only tested walking without turning.

Run 7, with the same setup as run 6 (47 tok/s, 59 minutes, no intervention), moves correctly and adds hearts, fall damage, mining cracks and a held block. But water cannot be left without flying, every block icon shows the same grass block, and textures are rotated on two sides of each block.
