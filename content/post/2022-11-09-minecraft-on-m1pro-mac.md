---
categories:
- gaming
date: '2022-11-09T22:00:00Z'
seo:
  date_modified: 2022-11-09 22:00:00 -0600
tags:
- minecraft
- gaming
- macbook
- m1 pro
- macos
title: Minecraft on M1 Pro MacBook Pro with 16-core GPU
toc: true
---

## Background

I recently moved to a 2021 16-inch MacBook Pro with the M1 Pro chip. I was hesitant about switching to ARM macOS because of early software compatibility issues, but every tool I use for daily development now ships as a native ARM binary. Battery life jumped from 7-8 hours on my previous 2019 Intel Core i7 MacBook Pro to 10-12 hours under the same workload. The fans stay off most of the time; even during code compilations that run past 10 minutes, they only ramp to about 20-25%.

## Gaming on macOS

macOS has never been a strong gaming platform. Every Mac I owned before this one struggled in games, even under Boot Camp. Outside of lightweight titles and browser `.io` games like `agar.io` or `snake.io`, I did not bother gaming on a Mac.

### Minecraft on MacBook

I have played Minecraft since early alpha. From 2011 until it died in 2016, my desktop PC (AMD Phenom II X6 1090T and AMD Radeon HD 6850) ran Minecraft at 120+ FPS. After switching to a Mac full-time, I accepted lower frame rates since I play casually. My 2019 Intel MacBook Pro held 60+ FPS on its built-in screen with some visual settings turned down.

When Apple announced the M1 Pro and M1 Max, they compared the integrated GPUs to discrete consumer cards. Anything faster than Intel UHD 630 or the AMD Radeon Pro 5500M was plenty for Minecraft, so I wanted to see how the 16-core M1 Pro GPU handled it.

### Installation on M1 Mac

I downloaded the official launcher from Mojang and installed `microsoft-openjdk` through Homebrew (see my [guide for installing Homebrew on macOS](https://abhimanbhau.github.io/aws/macos/setup-oh-my-zsh-macos/)). The installed version was `openjdk 17.0.5 2022-10-18 LTS`.

I launched Minecraft with these JVM flags:

```bash
-XX:+UnlockExperimentalVMOptions -XX:+UnlockDiagnosticVMOptions -XX:+AlwaysActAsServerClassMachine -XX:+AlwaysPreTouch -XX:+DisableExplicitGC -XX:+UseNUMA -XX:NmethodSweepActivity=1 -XX:ReservedCodeCacheSize=400M -XX:NonNMethodCodeHeapSize=12M -XX:ProfiledCodeHeapSize=194M -XX:NonProfiledCodeHeapSize=194M -XX:-DontCompileHugeMethods -XX:MaxNodeLimit=240000 -XX:NodeLimitFudgeFactor=8000 -XX:+UseVectorCmov -XX:+PerfDisableSharedMem -XX:+UseFastUnorderedTimeStamps -XX:+UseCriticalJavaThreadPriority -XX:AllocatePrefetchStyle=3 -XX:+UseG1GC -XX:MaxGCPauseMillis=37 -XX:G1HeapRegionSize=32M -XX:G1NewSizePercent=23 -XX:G1ReservePercent=20 -XX:SurvivorRatio=32 -XX:G1MixedGCCountTarget=3 -XX:G1HeapWastePercent=20 -XX:G1ConcMarkStepDurationMillis=5.0 -XX:G1ConcRSHotCardLimit=16 -XX:G1ConcRefinementServiceIntervalMillis=150 -XX:GCTimeRatio=99 -Xmx14g -Xms14g
```

The main flag here is `-XX:+UseG1GC`, which enables the G1 garbage collector.

I copied my existing world over and connected the MacBook to a QHD (2560x1440) Samsung Odyssey G5 monitor as the primary display, keeping the debug console open on the built-in screen. The only in-game settings I changed were enabling fullscreen and raising the render distance to 20 chunks.

Vanilla Minecraft held a consistent ~60 FPS with occasional dips to ~50 FPS.

> Note: opening the F3 debug menu drops FPS.

60 FPS at QHD is playable, so I tested how much further Fabric and optimization mods could push it.

### Fabric for Minecraft

[Fabric](https://fabricmc.net) is a lightweight modding toolchain for Minecraft. I prefer it over Forge because it has less overhead. I download mods from [Modrinth](https://modrinth.com) instead of CurseForge.

I installed these mods in my Fabric profile without changing any of their default settings (along with their required dependencies):

1. BetterF3: colored, concise F3 debug overlay
2. c2me: improves chunk generation, I/O, and loading
3. Cull Leaves: adds culling to leaf blocks
4. Entity Culling: uses async path-tracing to skip rendering hidden block entities and mobs
5. FerriteCore: reduces memory usage
6. Indium: adds Fabric Rendering API support to Sodium
7. Sodium: open-source rendering engine replacement for Minecraft 1.16+ that improves frame rates and reduces stuttering
8. Iris: adds OptiFine-compatible shader support on top of Sodium
9. LazyDFU: defers unnecessary initialization work at startup
10. Lithium: optimizes game physics, mob AI, and block ticking without changing vanilla mechanics
11. More Culling: expands culling across additional block types
12. Reese's Sodium Options: replaces Sodium's options screen
13. Sodium Extra: adds extra configuration toggles to Sodium
14. Starlight: rewrites the light engine for faster lighting updates and fewer lighting bugs
15. Visuality: adds client-side particles (crystal sparkles, mob hit particles, slime blobs, ambient particles) at a small FPS cost

On the same QHD monitor and world, frame rates jumped from ~55 FPS to ~160 FPS, nearly a 200% increase.

On the built-in display at a scaled resolution of 1920x1200, frame rates reached ~200 FPS. Unplugging the laptop had no effect on FPS because the M1 Pro draws far less power than Windows gaming laptops that throttle on battery.

The test area above was next to a large mob farm. Moving into an underground mine pushed frame rates past 300 FPS, and in the Deep Dark they averaged around 470 FPS.

### Shaders in Fabric

Most OptiFine shaders load under Iris and Sodium. Several well-known packs ran on macOS, though some filled the debug console with unimplemented shader method errors and fell back to software rendering with a steep FPS drop.

Complementary Shaders gave the best balance of visuals and speed. I ran it on its highest preset at QHD resolution and got a smooth experience on top of the modded baseline.

### Is Minecraft optimized for M1 ARM MacBooks?

Minecraft Java Edition runs on Java, and ARM builds of OpenJDK have been available since the M1 launched. The bottleneck was native code, mainly graphics rendering, which initially carried a steep penalty on Apple Silicon. Updates to the native libraries and OpenJDK have largely closed that gap, and the 16-core M1 Pro GPU delivers identical performance whether plugged in or on battery.
