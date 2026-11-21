# Inkling 2 Mini 26B-A3B

| | |
|---|---|
| Weights | `Inkling-2-Mini-UD-IQ4_XS.gguf` (15.73 GB), [unsloth/Inkling-2-Mini-GGUF](https://huggingface.co/unsloth/Inkling-2-Mini-GGUF), with the vision projector `mmproj-F16.gguf` |
| Base | [thinkingmachines/Inkling-2-Mini](https://huggingface.co/thinkingmachines/Inkling-2-Mini) (Apache-2.0), a looped Mixture-of-Experts model: 24 layers of weights, the middle 12 run three times per token (48 layer applications), 128 experts with 8 active, 26.2B parameters, 3.4B active (5.4B counting the loops). One attention layer in six is global, the others use a 1,024-token window; context up to 1M; vision input; thinking always on. Released with expert weights in NVFP4, kept as is in every Unsloth quant |
| Engine | llama.cpp, Vulkan build of the open pull request [ggml-org/llama.cpp#32695](https://github.com/ggml-org/llama.cpp/pull/32695) (looped layers) with three local changes: loading the per-expert NVFP4 scales of the merged gate/up experts (ported from an Unsloth branch), a contiguous copy before the MoE activation (a strided view sent it to the CPU on Vulkan), and the relative-position attention computed in chunks of query rows (also from an Unsloth branch, with a smaller memory budget) |
| Memory | 14.5 GB of VRAM at load; the experts of the 6 non-looped layers 18-23 (3.7 GB) in system RAM |

## Server settings

```
-ngl 99 -ot "blk\.(1[89]|2[0-3])\.ffn_(gate_up|down)_exps=CPU" -fa on -c 131072 -np 1 -ub 256
-ctk q8_0 -ctv q8_0 --mmproj mmproj-F16.gguf --no-mmproj-offload
--temp 1.0 --top-p 1.0 --top-k 0 --min-p 0.0 --reasoning-budget 8192
--ctx-checkpoints 16 --cache-ram 4096
```

- Sampling from the model card.
- Only the 8 global attention applications keep a full KV cache: about 2.3 GB at 131K tokens with an 8-bit cache.
- The experts kept in RAM belong to layers that run once per token; the looped layers 6-17 stay on the GPU.
- The vision projector runs on the CPU (no VRAM).

## Quant choice

Unsloth's KLD table puts UD-IQ4_XS (15.73 GB, KLD 0.0109) level with UD-Q4_K_M (0.0108) and UD-Q4_K_XL (0.0107), so the bigger 4-bit quants were not downloaded. UD-IQ4_XS needs part of its experts in RAM:

| Config | VRAM (dedicated / shared) | tok/s (temperature 0, short → 20K) | Prompt tok/s at 20K |
|---|---|---|---|
| Pull request + expert scales only | 15.2 / 1.8 GB | 24 → 23 | 206 |
| + contiguous copy before the activation | 15.3 / 1.8 GB | 43 → 38 | 208 |
| + chunked relative-position attention | 15.5 / 1.7 GB | 43 → 37 | 595 |
| same, experts of layers 0-1 also in RAM | 15.3 / 0.9 GB | 39 → 34 | 543 |
| **same, physical batch 256** | **14.5 / 0.5 GB** | **43 → 38** | **400** |

At the run's sampling (temperature 1.0, thinking on) the chosen config gives 37 tok/s at 20K. The DSpark speculative drafter shipped with the quants does not load with this engine (vocabulary size mismatch).

## Runs

| Benchmark | Run | Score | Notes |
|---|---|---|---|
| Minecraft | 1 | 63/100 PARTIAL | [notes](../benchmarks/minecraft/inkling2-mini-26b-a3b/run-1/notes.md) |

Run 1 produces the most complete game structure on this setup so far and tests it end to end in the browser tool, without any intervention, but misses that water never generates and that some README features do not work. The run took nearly four hours: very long thinking, and a model server slowed down after an hour when part of its GPU memory moved to system RAM.
