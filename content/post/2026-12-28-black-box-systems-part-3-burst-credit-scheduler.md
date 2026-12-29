---
title: "Directing AI agents on a black-box C++ system (Part 3): EC2-style burst-credit scheduling for uncooperative plugins"
date: 2026-12-28
author: "Abhiman"
draft: false
description: "Applying burst-credit budgeting to hundreds of third-party plugins sharing a single frame loop, avoiding GC starvation freezes, and keeping clean-room and license boundaries intact."
categories:
  - "Systems Engineering"
  - "Performance"
series:
  - "Directing AI Agents on a Black-Box C++ System"
tags:
  - "scheduling"
  - "cpp"
  - "luajit"
  - "performance"
  - "clean-room"
toc: true
---

Once individual engine bugs and garbage-collection stalls are handled, one structural problem remains in any heavily modded runtime: hundreds of independent third-party plugins sharing a single render loop, none of which know about each other. Asking dozens of authors to adopt a new cooperative API never scales to existing mod lists. The scheduler has to govern unchanged plugins from underneath.

![EC2-style burst-credit scheduling for uncooperative plugins](/images/diagrams/series-p3-burst-scheduler.png)

## Why flat per-frame caps fail

A naive frame governor gives all plugins a fixed millisecond cap per frame and defers everything past the cutoff. That breaks down in two opposite ways:

- A well-behaved plugin that sleeps 99% of the time and takes 3 ms once when the player enters a new district gets punished alongside a leaky plugin burning 1.5 ms every single frame.
- Hard-coding a fixed cap (say, 1 ms) wastes headroom on a 60 FPS machine while still blowing the budget on a 144 FPS machine.

## Borrowing EC2 T-series burst credits

AWS EC2 burstable instances solve an identical multi-tenant problem: allow short bursts above baseline while throttling sustained hogs. Translating that model into a per-frame C++ scheduler (`BudgetCore.hpp`) uses three pieces:

1. Dynamic frame budget: instead of a static constant, the scheduler derives each frame's mod budget from the host's non-mod frame time (`~13.2%`, clamped between `0.5 ms` and `8.0 ms`), scaled by current main-thread load and an optional target frame rate.
2. Per-plugin credit buckets: each plugin accrues credits while staying under its fair share. When a legitimate event causes a brief spike, it spends accrued burst credits and runs immediately. A chronic offender drains its bucket to zero and gets deferred to a later frame without dropping its callback.
3. Graduated enforcement modes: shipping aggressive throttling enabled by default surprises users when a camera or HUD plugin starts feeling uneven. Splitting enforcement into explicit modes (`0: off`, `1: watch`, `2: balanced`, `3: strict`) with per-plugin exclusion lists lets users inspect telemetry first and opt into enforcement deliberately.

Per-frame telemetry logs (`frame_ms`, `budget_ms`, `spent_ms`, `lua_ms`, `timers_ms`, `collector_ms`, `held`) make it straightforward to verify whether deferral lowered 1% low frame times or shifted stalls around.

## The GC starvation escape hatch

Every deferring scheduler carries a subtle liveness risk: deferring work that frees shared resources can turn micro-stutters into a hard freeze.

That exact bug showed up in our LuaJIT garbage-collector wrapper (`LuaGc.hpp`). The wrapper budgets incremental GC slices per frame so cleanup does not stall rendering. Under sustained heavy allocation, deferring GC steps indefinitely during critical internal collector phases (`State(g) == 2` or `State(g) == 5`) starved cleanup until memory pressure froze the runtime.

The fix was a two-line unconditional escape hatch inside `Later()`:

```cpp
if (State(g) == 2 || State(g) == 5) return false;
if (g_putOff >= 4096) return false;
++g_putOff;
```

Never let a frame-time governor override a critical runtime state or defer an operation without a hard upper bound. When a scheduler cannot guarantee forward progress, it eventually turns a 10 ms hitch into a deadlock.

## Surviving host updates without constant rebuilds

Hard-coded binary offsets break on every third-party runtime update. Early builds pinned exact offsets for one Cyber Engine Tweaks release, which meant every minor update disabled the LuaGC patch until offsets were manually refreshed.

Moving to structural fingerprinting (verifying call-site patterns and expected instruction hashes at startup with a minimum supported version floor) lets the plugin locate its hooks automatically across minor updates while still refusing to patch if any invariant fails. When host SDK struct layouts change across major game versions, maintaining a dedicated SDK worktree and compile-time guard (`UP_GAME_250`) keeps both builds at feature parity without runtime guesswork.

## Clean-room and licensing discipline

Working across mixed-license third-party mods requires strict hygiene before reading a single file:

- Verify what a `LICENSE` file covers. A permissive MIT license sitting inside a plugin folder often belongs only to a bundled helper library (such as a shared UI or timer utility), not to the plugin itself.
- Respect GPL boundaries. Interacting with a GPL-licensed host layer via public interfaces or in-memory runtime checks is different from copying its source code. Never copy code across incompatible licenses.
- Enforce real clean-room walls. If you build a lightweight replacement for a closed-source plugin, write a plain behavioral spec from public descriptions and observed in-game behavior only, and never open the original files in the same workspace or session. If someone has already read a plugin's source, that person (and that agent session) is off limits for writing a clean-room replacement.

Catching those boundaries early keeps a side project maintainable and defensible long after the initial performance push is over.

Series navigation: [Part 1: measurement, variance, and five optimization rules](/post/2026-12-28-black-box-systems-part-1-measurement-and-rules/) &middot; [Part 2: model tiering, Git worktrees, and offline kill-gates](/post/2026-12-28-black-box-systems-part-2-agent-fleet-and-harnesses/).
