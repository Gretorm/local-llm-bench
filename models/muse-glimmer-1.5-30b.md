# Muse Glimmer 1.5 30B

| | |
|---|---|
| Weights | `Muse-Glimmer-1.5-30B-UD-Q3_K_XL.gguf` (14.12 GB), [unsloth/Muse-Glimmer-1.5-30B-GGUF](https://huggingface.co/unsloth/Muse-Glimmer-1.5-30B-GGUF); vision projector `mmproj-Muse-Glimmer-1.5-30B-Q8_0.gguf` (2.06 GB) from the same repo |
| Base | [meta-models/Muse-Glimmer-1.5-30B](https://huggingface.co/meta-models/Muse-Glimmer-1.5-30B) (Apache-2.0, December 2026): same architecture as [Muse Glimmer 30B](muse-glimmer-30b.md), dense, ~29.6B parameters with the vision encoder, 52 layers, attention [local, local, local, global] repeated (sliding window 2048), 32 query / 2 KV heads, context 131072; DFlash-2 draft model |
| Engine | llama.cpp b13506, Vulkan build |
| Memory | ≈ 14.7 GB of VRAM; vision projector on the CPU |

## Server settings

```
-ngl 99 -fa on -c 131072 -np 1 -ctk q8_0 -ctv q8_0
--mmproj mmproj-Muse-Glimmer-1.5-30B-Q8_0.gguf --no-mmproj-offload
--temp 1.0 --top-p 0.95 --top-k 64 --min-p 0.0
--chat-template-kwargs {"reasoning_effort":"xhigh"} --reasoning-budget 8192
--ctx-checkpoints 16 --cache-ram 8192
```

- Small KV cache: only 13 of the 52 layers attend to the whole context (2 KV heads), the others use a 2048-token window: 0.9 GB at 131K tokens with an 8-bit cache.
- Thinking cannot be switched off. Reasoning effort "xhigh" is the 1.5 template's default (the 1.0 run used its own default, "high"). Sampling from the model card.
- The vision projector runs on the CPU (no VRAM; about 8 s for a small image, 42 s for a browser screenshot), so the agent receives browser screenshots as images.
- No speculative decoding: the DFlash-2 draft model (1.88 GB, about 2.3 GB on the GPU) does not fit next to the weights.

## Quant choice

Meta trained this model for 4-bit (quantization-aware training) and publishes a lossless GGUF of it (`Q4_K`, 15.69 GB), but it needs about 16.4 GB of VRAM with the benchmark's 131K context: about 1 GB too much, and partial CPU offload of a dense model is too slow on this machine. The Unsloth 3-bit quant, made from the BF16 weights, is the biggest that fits.

| Config | VRAM | tok/s (temperature 0, short → 20K) | Prompt tok/s at 20K |
|---|---|---|---|
| **UD-Q3_K_XL** | **14.7 GB, no spill** | **37.4 → 38.3** | **1,212** |

At the run's sampling (temperature 1.0, reasoning effort xhigh) it measured 38.2-38.4 tok/s at 20K, and 37.1 tok/s on average in the agent. Faster than 1.0 with a bigger quant, thanks to a newer engine.

## Runs

| Benchmark | Run | Score | Notes |
|---|---|---|---|
| Minecraft | 1 | 60/100 PARTIAL | [notes](../benchmarks/minecraft/muse-glimmer-1.5-30b/run-1/notes.md) |
