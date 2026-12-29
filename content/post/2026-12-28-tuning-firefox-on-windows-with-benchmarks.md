---
title: "Tuning Firefox on Windows with benchmarks: what helped, what did nothing, and three silent gotchas"
date: 2026-12-28
author: "Abhiman"
draft: false
description: "Benchmarking Firefox user.js configurations on a 4K 240 Hz Windows desktop: P99 frame pacing, HTTP/1.1 connection limits, QD-OLED text rendering, scroll spring physics, and silent prefs.js and uBlock Origin traps."
categories:
  - "Systems Engineering"
  - "Performance"
tags:
  - "firefox"
  - "windows"
  - "benchmarking"
  - "networking"
  - "oled"
toc: true
---

Most Firefox `user.js` tuning guides are copy-pasted bundles of dozens of `about:config` overrides with zero measurements behind them. When I moved a heavily tuned laptop profile onto a Windows 11 desktop (Ryzen 9 7950X3D, RTX 4090, 4K 240 Hz QD-OLED), I benchmarked every preference group against stock Firefox before touching my main profile.

Most of the popular "speed tweaks" produced no measurable improvement. A handful of targeted network, frame-pacing, scroll-physics, and font-rendering settings held up cleanly, and the process exposed three subtle Firefox behaviors that silently undo manual configuration.

![Separating real Firefox gains from cargo-cult prefs](/images/diagrams/firefox-tuning-benchmarks.png)

## Benchmark results: stock vs. tuned

All timings are medians of three rounds run without add-ons and with noisy background apps closed. Early runs with background browsers and launchers open showed apparent 7% regressions on first paint and tab opening; closing those apps erased the gap, confirming it was scheduling noise.

| Test (median of 3 rounds) | Stock | Tuned | Difference |
| :--- | :--- | :--- | :--- |
| 60 small files (HTTP/1.1) | 423 ms | 148 ms | 65% faster |
| Opening 7 tabs | 290 ms | 277 ms | ~4% faster |
| 240 Hz frame pacing (P99) | 5.14 ms (`frame_rate = 240`) | 4.18 ms (`frame_rate = -1`) | -0.96 ms jitter |
| First paint, cached loads, tab switching, Speedometer, RAM | Baseline | Baseline | No real difference |

## Why `layout.frame_rate = -1` beat forcing `240`

A common recommendation for high-refresh monitors is hard-coding `layout.frame_rate` to the display refresh rate (`240`). On a 240 Hz QD-OLED panel, both `240` and `-1` (automatic compositor sync) hit 240 FPS, yet `-1` delivered tighter 99th-percentile frame times: **4.18 ms versus 5.14 ms**. Hard-coding the refresh rate creates a second timer that drifts slightly against the Windows DWM VSync cadence; letting Firefox follow the compositor clock avoids periodic frame slips.

```javascript
user_pref("layout.frame_rate", -1);
```

## Network concurrency and cache sizes

Raising `network.http.max-persistent-connections-per-server` from Firefox's stock `6` to `20` cut the 60-small-file HTTP/1.1 test from 423 ms to 148 ms. On origins using HTTP/2 or HTTP/3 multiplexing, raising per-server TCP connections matters much less because streams already share one connection. The gain is real on older HTTP/1.1 assets and local dev servers, and costs nothing elsewhere.

```javascript
user_pref("network.http.max-connections", 1800);
user_pref("network.http.max-persistent-connections-per-server", 20);
user_pref("network.http.max-urgent-start-excessive-connections-per-host", 5);
user_pref("network.http.speculative-parallel-limit", 20);

user_pref("browser.cache.disk.capacity", 4194304);   // 4 GB disk cache
user_pref("browser.cache.memory.capacity", 524288);  // 512 MB RAM cache
```

One easy trap is copying old `user.js` templates that set `network.http.max-connections` to `256` or `speculative-parallel-limit` to `6`, both of which are lower than Firefox's own current defaults (`900` and `20`) and throttle the browser.

We also dropped five low-level cache chunk-size and memory-buffer overrides from the initial candidate. Keeping large disk and RAM capacities avoids re-downloading assets, while removing the five chunk/buffer tweaks sped up 7-tab opening slightly and simplified the profile.

## Scroll spring physics and QD-OLED text rendering

Two feel-and-legibility adjustments mattered far more in daily use than micro-benchmarks:

```javascript
// Smooth scroll physics (MacBook-like glide on 240 Hz)
user_pref("general.smoothScroll.msdPhysics.continuousMotionMaxDeltaMS", 120);
user_pref("general.smoothScroll.msdPhysics.motionBeginSpringConstant", 500);
user_pref("general.smoothScroll.msdPhysics.regularSpringConstant", 500);
user_pref("general.smoothScroll.msdPhysics.slowdownMinDeltaMS", 25);
user_pref("general.smoothScroll.msdPhysics.slowdownSpringConstant", 250);

// Greyscale DirectWrite rendering to eliminate QD-OLED subpixel fringing
user_pref("gfx.font_rendering.cleartype_params.rendering_mode", 5);
user_pref("gfx.font_rendering.cleartype_params.cleartype_level", 0);
user_pref("gfx.font_rendering.cleartype_params.enhanced_contrast", 100);
```

An older config had `continuousMotionMaxDeltaMS` set to `12`, which made the slowdown spring unreachable on regular wheel ticks; restoring it to `120` fixed the glide stop. If scrolling feels too floaty, raise `motionBeginSpringConstant` toward `700`; if too snappy, drop it toward `350`.

On QD-OLED panels, triangular RGB subpixels cause visible green/magenta fringes under Windows ClearType subpixel antialiasing. Setting `cleartype_level` to `0` switches Firefox to greyscale antialiasing, and `enhanced_contrast = 100` (drop to `50` if fonts look too thick) keeps thin strokes crisp.

## Three silent gotchas to check in your profile

1. Deleting a line from `user.js` does not revert the setting. Every time Firefox starts, it writes `user.js` values into `prefs.js`. If you later remove a preference from `user.js`, Firefox keeps the old value in `prefs.js` indefinitely. After pruning tweaks, back up `prefs.js` with Firefox closed and delete those lines from `prefs.js` directly (or reset them in `about:config`).
2. uBlock Origin overrides prefetch preferences on every launch. Even when `user.js` leaves speculative connections enabled, uBlock Origin's default "Disable pre-fetching" privacy toggle resets them at startup. Open the uBlock Origin dashboard, go to Settings, and untick "Disable pre-fetching" if you want speculative connections active (the trade-off is that Firefox may open connections to hosts before you click a link).
3. Benchmark on a clean profile without extensions and with background apps closed. Comparing stock vs. tuned profiles with launchers or secondary browsers running introduces more variance than most browser preferences produce.
