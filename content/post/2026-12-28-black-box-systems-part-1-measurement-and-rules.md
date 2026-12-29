---
title: "Directing AI agents on a black-box C++ system (Part 1): measurement, variance, and five optimization rules"
date: 2026-12-28
author: "Abhiman"
draft: false
description: "Why separate benchmark runs lie, how within-run A/B switching reduces noise, why core parking broke a constrained-CPU test, and five rules for optimizing closed binaries."
categories:
  - "Systems Engineering"
  - "Performance"
series:
  - "Directing AI Agents on a Black-Box C++ System"
tags:
  - "performance"
  - "profiling"
  - "windows"
  - "cpp"
  - "ai-agents"
toc: true
---

Most performance work starts with source code, a build graph, and a profiler with symbols. A heavily modded Windows game gives you none of those. You have an 87 MB stripped native executable, a scripting VM compiling hundreds of third-party files, an embedded LuaJIT runtime shared by dozens of independent plugins, and a GPU driver stack sitting underneath all of it.

Over a week of pushing an installation past 350 community plugins while directing coding agents to profile and patch bottlenecks, the hardest lessons had little to do with clever assembly. They were about measurement discipline, hardware blind spots, and resisting the urge to optimize code that never mattered in production runs.

![Measuring before optimizing on a closed C++ host](/images/diagrams/series-p1-blackbox-rules.png)

## Why separate A/B runs lie

Early on, I tried the obvious workflow: run a 60-second benchmark with a change disabled, restart the process, run 60 seconds with the change enabled, and compare averages. Separate runs drifted by several percent even when nothing changed. Crowd density shifted, weather or lighting changed, background OS tasks woke up, and shader or asset caches warmed differently between launches.

That noise floor is lethal when you are hunting 3% to 8% CPU improvements. A noisy benchmark will convince you a dead patch works and bury a real win in variance.

Switching to within-run interleaved A/B testing solved the problem. Every live test harness toggles the experimental feature on and off inside a single continuous session in balanced pairs (`off / on / on / off` across 50-second or 60-second windows) while logging synchronized QPC timestamps, per-frame durations, and process CPU ticks. Paired analysis across adjacent windows keeps scene drift from skewing one side over the other.

## The flagship-hardware blind spot

Testing on a 16-core Ryzen 9 7950X3D paired with an RTX 4090 at 4K path tracing hid almost every CPU and plugin bottleneck. At 4K with heavy ray tracing, GPU utilization sits above 90% and renders at ~25 to 35 native frames per second before frame generation. When a GPU frame takes 30 ms, a 2 ms script spike disappears into the shadow of the GPU wait.

Drop the resolution to 1440p without path tracing and the same plugin list behaves completely differently: LuaJIT garbage collection stalls and per-frame script bursts jump straight into the 99th percentile. Even then, a 16-core dual-CCD chip with 3D V-Cache masks thread contention that hits players on 8 GB GPUs or older quad-core laptops.

To stop optimizing only for an unconstrained flagship desktop, I tried pinning the game process to four non-V-Cache cores on the 7950X3D as a stand-in for a gaming laptop. That test was invalid. Windows had parked most of the cores on that chiplet, so the game received roughly two threads' worth of processor time and fell to about 21 fps.

The valid constrained run used four V-Cache cores (eight threads), which is a narrower CPU budget on the same architecture, not a laptop stand-in. The lesson was basic: before trusting an affinity-pinned benchmark, check that the cores you pinned to are awake.

I also treated VRAM reductions as wins even when a 24 GB card showed zero frame-rate delta, because an 8 GB card spills over PCIe long before a 4090 notices.

## Five rules for black-box optimization

When you cannot rewrite the host application and cannot ask 300 plugin authors to change their code, optimization bets sort cleanly into five levers:

1. Stop doing unneeded work. Check whether the engine allocates fixed pools it never fills, or whether popular config tweaks are dead code. Eliminating an unused reservation costs zero runtime overhead and introduces zero scheduling complexity.
2. Cache repeated lookups. If dozens of plugins poll the same immutable state or query the same world list every frame, reading it once and sharing the result removes redundant engine crossings.
3. Index linear scans. Nested scans over tile edges or entity lists look cheap on small scenes and explode on dense ones. Building a temporary per-pass index keeps behavior identical while cutting worst-case work.
4. Speed up existing hot paths. Prefetching pointer chains (`_mm_prefetch`) and fixing OS thread affinity across asymmetric CPU chiplets improve throughput without changing algorithms.
5. Replace slow paths with drop-in bypasses. Only reach for function hooks after profiling proves a path dominates real slow frames.

The fifth rule is where discipline gets tested. We built a clean-room replacement for a navigation tile-joining loop that ran dramatically faster on synthetic 6,000-triangle test tiles with zero byte differences across 6,000 random joins. On real city drives, individual joins were already sub-millisecond and the speedup was invisible. Synthetic microbenchmarks validate correctness; only live traces validate priority.

## Small platform traps that burned hours

Real profiling pipelines fail on mundane OS details long before they fail on algorithms:

- Sleep-skewed timers: in PowerShell, `[Environment]::TickCount` excludes system sleep intervals while `GetLastInputInfo` does not. Idle checks drifted across sleep/wake cycles until the harness switched to `GetTickCount64`.
- Camera API assumptions: checking `GetActiveCameraFOV` to detect whether the player was zoomed in returned unchanged values during scope zoom. Reading the state-machine blackboard's `ZoomLevel` field gave the real zoom state.
- Shell path mangling: invoking Windows `.cmd` build scripts via `cmd /c` from Git Bash translated arguments into `C:/` paths and hung silently. Running build commands natively from PowerShell fixed it.
- Unicode console crashes: running `python -I` (isolated mode) ignores `PYTHONIOENCODING`, causing `cp1252` encode crashes on Windows terminals whenever logs contained non-ASCII characters. Passing `-X utf8` explicitly solved it.

Part 2 covers how I split this work across a tiered fleet of AI coding agents, why Git worktrees and local offline harnesses beat agent speculation, and the failure modes that showed up once 18 subagents ran in parallel: [Part 2: model tiering, Git worktrees, and offline kill-gates](/post/2026-12-28-black-box-systems-part-2-agent-fleet-and-harnesses/).
