# Qwen4 35B-A3B

| | |
|---|---|
| Weights | `Qwen4-35B-A3B-UD-IQ2_XS-00001-of-00002.gguf` (12.95 GB, run 1) and `Qwen4-35B-A3B-UD-IQ3_XXS-00001-of-00002.gguf` (17.21 GB, run 2), with the n-gram table `-00002-of-00002.gguf` (11.52 GB, the same for every Unsloth quant up to UD-Q4_K_XL), [unsloth/Qwen4-35B-A3B-GGUF](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF), and the vision projector `mmproj-F16.gguf`. Downloaded from Unsloth's ModelScope mirror (the Hugging Face CDN was very slow on release week); every file matches the SHA-256 published on Hugging Face |
| Base | [Qwen/Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B) (Apache-2.0), a Mixture-of-Experts model: 35B parameters, 3B active, 256 experts (8 routed + 1 shared). 40 layers: 10 × (3 Gated DeltaNet linear-attention layers + 1 sparse-attention layer). A 20B n-gram embedding table, a built-in MTP drafter, context up to 1M tokens, vision input, thinking on by default |
| Engine | llama.cpp b12994, official Vulkan build (Qwen4 support from [ggml-org/llama.cpp#33626](https://github.com/ggml-org/llama.cpp/pull/33626)) |
| Memory | Run 1 (UD-IQ2_XS): 14.8 GB of VRAM at load with the desktop and a video playing, the experts of layers 0-1 in system RAM. Run 2 (UD-IQ3_XXS): 14.9 GB of VRAM at load (no video), the experts of layers 0-11 in system RAM. The n-gram table stays in system RAM, read on demand from disk |

## Server settings

Run 1 (UD-IQ2_XS), run 2 (UD-IQ3_XXS) with `-ncmoe 12` instead of `-ncmoe 2`:

```
--ple <n-gram table> -ot per_layer_token_embd=CPU --lazy-mode on
-ngl 99 -ncmoe 2 -fa on -c 131072 -np 1
-ctk q8_0 -ctv q8_0 --mmproj mmproj-F16.gguf --no-mmproj-offload
--temp 1.0 --top-p 0.95 --top-k 20 --min-p 0.0 --reasoning-budget 8192
--ctx-checkpoints 16 --cache-ram 4096
```

- Sampling from the model card.
- Only the 10 sparse-attention layers keep a KV cache: about 1.7 GB at 131K tokens with an 8-bit cache.
- The vision projector runs on the CPU (no VRAM).
- The MTP drafter is not used: at the same VRAM it was not faster (62-65 % of drafted tokens accepted at temperature 0, less at the run's sampling), and its memory pays for more expert layers on the GPU.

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

## Runs

| Benchmark | Run | Score | Notes |
|---|---|---|---|
| Minecraft | 1 | 50/100 PARTIAL | [notes](../benchmarks/minecraft/qwen4-35b-a3b/run-1/notes.md) |
| Minecraft | 2 | 66/100 PARTIAL | [notes](../benchmarks/minecraft/qwen4-35b-a3b/run-2/notes.md) |

Run 1, with the 2-bit quant, is the fastest run on this setup so far (43 minutes at 86 tok/s, no intervention) and builds a no-dependency game with its own WebGL2 renderer, biomes, water, day/night, health and sounds. It tests its game in the browser tool and fixes a blank renderer, but never plays it: breaking a block freezes the world, collisions snap the player back and the game crashes at random.

Run 2, with the 3-bit quant (46 tok/s, 56 minutes, no intervention), fixes run 1's freeze, crashes and broken icons and builds a much richer and very smooth world: 6 biomes, caves, ores, a moon and stars, saves, options, progressive mining that works perfectly. But its movement is mirrored with the camera and its collisions throw the player through the world or snap them a block up, which its page-script tests never caught.
