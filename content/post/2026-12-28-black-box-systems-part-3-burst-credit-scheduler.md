---
title: "Directing AI agents on a black-box C++ system (Part 3): shared frame budgeting, playtest bugs, and Unified Pipeline 1.0"
date: 2026-12-29
author: "Abhiman"
draft: false
description: "Shipping a shared per-frame time budget in Unified Pipeline 1.0.0: the collector deadlock, late-timer NPC bugs, leftover save-load timers, and measured 1.0 results."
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

Once individual engine bugs and garbage-collection stalls are handled, one structural problem remains in any heavily modded runtime: hundreds of independent third-party plugins sharing a single render loop, none of which know about each other. Asking dozens of authors to adopt a new cooperative API does not scale to existing mod lists. A scheduler has to govern unchanged plugins from underneath.

[Unified Pipeline 1.0.0](https://www.nexusmods.com/cyberpunk2077/mods/42569) is now live on Nexus Mods for game versions 2.51 and 2.5. The shared time budget (the credit system) is **on by default**. "Keep rogue mods in line" is a separate, experimental option and stays off by default. As of December 29 at 8:45 AM, the page had 1,147 downloads (791 unique) and 29 endorsements across all versions, mostly from releases before 1.0.

![Shared frame budget, mod classes, and 1.0 test results](/images/diagrams/series-p3-burst-scheduler.png)

## Why flat per-frame caps fail

A naive frame governor gives all plugins a fixed millisecond cap per frame and postpones everything past the cutoff. That breaks down in two opposite ways:

- A quiet plugin that sleeps most of the time and takes a few milliseconds once when entering a new district gets punished alongside a leaky plugin burning CPU on every frame.
- A fixed millisecond cutoff wastes headroom on a slower machine while still blowing the frame budget on a high-refresh monitor.

## Shared time budget and mod classes in 1.0

AWS EC2 burstable instances solve a similar multi-tenant problem: allow short bursts above baseline while throttling sustained hogs. In Unified Pipeline 1.0, all mods share one time budget per frame: a small share of the frame, adjusted to load. Quiet mods accrue credit for occasional spikes, and heavy mods wait a little when a frame is full without dropping callbacks.

Each mod can also be placed in one of four classes: `VIP`, `Normal`, `Background`, or `Never touch`. Mods that move people or traffic get shorter maximum waits so movement updates stay tight.

On paper, the credit model looked clean. Live testing exposed three real bugs before 1.0 shipped.

## The collector deadlock

When we layered per-frame limits over LuaJIT garbage collection, the game occasionally froze hard. The cause was not memory pressure or starvation. Compiled Lua code waits for certain garbage-collector steps to finish. Our limiter kept postponing those steps, so the compiled code and the limiter waited on each other forever.

The fix had two parts: never postpone those required collector steps, and cap how often anything can be postponed within a single frame.

## What playtesting broke

In a play test with the early scheduler running, NPCs walked through cars or fell out of the map three times. The scheduler was on for the first two incidents. For the third, it had been off for the last 16 seconds before the game was closed.

Checking the telemetry showed that one NPC mod had been held back for up to about a third of a second. The likely cause is that once the mod ran, it received all of the missed time in a single step, moving its NPCs too far in one update. That cause is not proven, though it fits the failure mode.

We made the longest allowed waits much shorter, especially for mods that look like they move people or traffic. During 1.0 development, a fix for traffic mod timers cut their average wait from 54 ms down to 15 ms, and their longest wait from 280 ms down to 175 ms. After shortening waits, no glitch was reported in the first 12 minutes of play, about half of them with the scheduler on. That is encouraging, not proof.

The lesson from that test stayed with us: "no callback is dropped" does not mean "nothing breaks". Late work can be wrong work.

## Leftover timers after loading a save

Testing with repeated save loads uncovered another bug: script timers left over from before a load could push new timers way behind schedule. After fixing how leftover timers are cleared across save loads, the longest timer wait in save-load tests dropped from 405 s down to 0.3 s.

## Measured results and limits

All tests ran on one heavily modded PC (Ryzen 9 7950X3D, RTX 4090). The 6-core tests limited that same PC; they were not run on a real 6-core PC.

| Test | Before / Off | After / On | Notes |
| :--- | :--- | :--- | :--- |
| Lua memory cleanup freeze | 63 ms | 6 ms | In-game LuaJIT userdata walk |
| Mod work per frame (driving, 1080p, 6-core limit) | 3.03 ms | 2.41 ms | Unified Pipeline off vs on (about 20% less) |
| Traffic mod timer wait (average / longest) | 54 ms / 280 ms | 15 ms / 175 ms | Before vs after 1.0 development fix |
| Longest timer wait across save loads | 405 s | 0.3 s | After leftover script timer fix |

Standing-still A/B runs with the shorter waits (comparing Unified Pipeline without the scheduler against Unified Pipeline with it):

| Setup | Scheduler off | Scheduler on | Mod time saved per frame |
| :--- | :--- | :--- | :--- |
| Full PC (7950X3D, RTX 4090), 1440p, about 8 min | 89.9 fps | 90.5 fps | 0.10 ms |
| Four V-Cache cores, 1440p, 10 min | 75.6 fps | 76.3 fps | 0.15 ms |

A few clear limits apply to these numbers:

- On frame rate, the shared budget came first in all three driving test sessions by about 2 fps. That gap is small enough to be chance, so I do not promise an FPS gain.
- Standing still, there was no FPS difference.
- Fewer stutters from the shared budget are not proven yet.

## Host updates and game version 2.5

Hard-coded offsets break on every third-party runtime update. Early builds pinned exact offsets for one Cyber Engine Tweaks release, so a minor update disabled the Lua collector patch until offsets were refreshed. Moving to structural checks at startup with a minimum supported version floor lets the plugin locate its hooks across minor updates while refusing to patch if any check fails.

For game version 2.5, separate builds are still required because SDK layouts differ from 2.51. The 2.5 build passes offline checks against the real 2.5 game file, and has not been run in a live 2.5 game by me. Feedback from 2.5 players is welcome.

## Clean-room and licensing discipline

Working across mixed-license third-party mods requires checking boundaries before opening files:

- Verify what a `LICENSE` file covers. A permissive MIT license inside a plugin folder often belongs only to a bundled helper library (such as a shared UI or timer utility), not to the plugin itself.
- Respect GPL boundaries. Interacting with a GPL-licensed host layer through public interfaces or in-memory checks is different from copying its source code. Never copy code across incompatible licenses.
- Enforce clean-room walls. If you build a lightweight replacement for a closed-source plugin, write a plain behavioral spec from public descriptions and observed in-game behavior only, and never open the original files in the same workspace or session. If someone has already read a plugin's source, that person and that agent session stay off limits for writing a clean-room replacement.

Series navigation: [Part 1: measurement, variance, and five optimization rules](/post/2026-12-28-black-box-systems-part-1-measurement-and-rules/) &middot; [Part 2: model tiering, Git worktrees, and offline kill-gates](/post/2026-12-28-black-box-systems-part-2-agent-fleet-and-harnesses/).
