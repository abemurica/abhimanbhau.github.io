---
categories:
- gaming
date: '2023-01-06T22:00:00Z'
seo:
  date_modified: 2023-01-07 22:00:00 -0600
tags:
- minecraft
- gaming
- macbook pro
- m1 pro
- fabric
title: Increasing Minecraft FPS on an M1 Pro MacBook Pro
toc: true
---

On a 16-inch M1 Pro MacBook Pro, vanilla Minecraft Java Edition runs around 60 FPS at QHD, and Fabric optimization mods push it past 160 FPS.

## Vanilla setup and baseline

I installed the official Mojang launcher and Microsoft OpenJDK (`17.0.5 2022-10-18 LTS`) via Homebrew. If you need Homebrew set up first, see [this guide](https://abhimanbhau.github.io/aws/macos/setup-oh-my-zsh-macos/).

### JVM flags

In the Minecraft launcher, open your installation settings and add these JVM arguments:

```bash
-XX:+UnlockExperimentalVMOptions -XX:+UnlockDiagnosticVMOptions -XX:+AlwaysActAsServerClassMachine -XX:+AlwaysPreTouch -XX:+DisableExplicitGC -XX:+UseNUMA -XX:NmethodSweepActivity=1 -XX:ReservedCodeCacheSize=400M -XX:NonNMethodCodeHeapSize=12M -XX:ProfiledCodeHeapSize=194M -XX:NonProfiledCodeHeapSize=194M -XX:-DontCompileHugeMethods -XX:MaxNodeLimit=240000 -XX:NodeLimitFudgeFactor=8000 -XX:+UseVectorCmov -XX:+PerfDisableSharedMem -XX:+UseFastUnorderedTimeStamps -XX:+UseCriticalJavaThreadPriority -XX:AllocatePrefetchStyle=3 -XX:+UseG1GC -XX:MaxGCPauseMillis=37 -XX:G1HeapRegionSize=32M -XX:G1NewSizePercent=23 -XX:G1ReservePercent=20 -XX:SurvivorRatio=32 -XX:G1MixedGCCountTarget=3 -XX:G1ConcMarkStepDurationMillis=5.0 -XX:G1ConcRSHotCardLimit=16 -XX:G1ConcRefinementServiceIntervalMillis=150 -XX:GCTimeRatio=99 -Xmx14g -Xms14g
```

Of these, the garbage collector and heap size flags have the largest impact:

* `-XX:+UseG1GC` enables the Garbage-First (G1) garbage collector, which handles large heaps on multi-core CPUs with shorter pause times and less stuttering.
* `-Xmx14g -Xms14g` sets both the initial and maximum Java heap size to 14GB. Size this for your Mac's RAM: 8-10GB on a 16GB machine, or 14-16GB on a 32GB machine. Allocating too much starves macOS; allocating too little causes frequent GC pauses.

### Vanilla benchmark

I connected the MacBook Pro to a QHD (2560x1440) Samsung Odyssey G5 as the main monitor and kept the debug console on the built-in display. I turned on fullscreen and raised the render distance to 20 chunks, leaving everything else at default.

Vanilla Minecraft ran around 60 FPS with occasional dips to 50 FPS.

> Note: opening the F3 debug menu drops FPS temporarily.

## Fabric and optimization mods

To push frame rates higher, I switched to [Fabric](https://fabricmc.net) instead of Forge because Fabric has lower overhead for client-side performance mods. I download mods from [Modrinth](https://modrinth.com).

I installed these mods in my Fabric profile along with any required dependencies listed on Modrinth:

1. Sodium: open-source rendering engine replacement that raises frame rates, cuts stuttering, and fixes graphical bugs
2. Lithium: optimizes game physics, mob AI, and block ticking without altering vanilla mechanics
3. Phosphor: optimizes the lighting engine (replaced by Starlight in newer versions)
4. Iris Shaders: adds OptiFine-compatible shader support to Sodium
5. Indium: provides Fabric Rendering API support for Sodium so other Fabric mods render properly
6. C2ME (Chunk-to-Memory-Efficient): speeds up chunk generation, I/O, and loading
7. Entity Culling: uses async path-tracing to skip rendering hidden block entities and mobs
8. Cull Leaves: adds culling to leaf blocks
9. FerriteCore: lowers memory usage
10. LazyDFU: defers unnecessary initialization work to speed up startup
11. More Culling: expands culling across additional block types
12. Reese's Sodium Options: replaces Sodium's options menu
13. Sodium Extra: adds extra toggles and settings for Sodium
14. Starlight: rewrites the light engine for faster lighting updates and fewer errors
15. BetterF3: colored, concise F3 debug menu
16. Visuality: optional cosmetic mod that adds extra particles at a small FPS cost

### Modded results

![Minecraft FPS on a 16-inch M1 Pro MacBook Pro](/images/diagrams/minecraft-m1pro-fps.png)

Without changing any individual mod settings, QHD frame rates on the same monitor and world nearly tripled:

| Scenario         | Vanilla FPS (QHD) | Modded FPS (QHD) | Performance Increase |
| :--------------- | :---------------- | :--------------- | :------------------- |
| General Gameplay | ~55-60            | ~160             | ~200%                |

On the built-in display at a scaled 1920x1200 resolution, frame rates were higher:

| Scenario             | Modded FPS (Built-in Screen) |
| :------------------- | :--------------------------- |
| General Gameplay     | ~200                         |
| Mob Farm Exploration | 300+                         |
| Underground Mining   | 470+                         |

Unplugging the MacBook Pro did not reduce frame rates; the M1 Pro held the same numbers on battery.

## Shaders with Iris and Sodium

Some shader packs logged unimplemented shader method errors in the debug console and fell back to software rendering, which tanked FPS. Complementary Shaders worked cleanly without that fallback. At its highest settings on QHD:

| Scenario         | Modded + Shaders FPS (QHD) |
| :--------------- | :------------------------- |
| General Gameplay | ~60-80                     |

## FAQ

### Can you play Minecraft on an M1 Mac?

Yes. Vanilla runs at ~60 FPS at QHD on an M1 Pro, Fabric optimization mods bring it to ~160 FPS at QHD (and 200+ on the built-in screen), and Complementary Shaders run at 60-80 FPS at QHD.

### Is Minecraft optimized for M1 ARM MacBooks?

Minecraft Java Edition is written in Java and has run on ARM builds of OpenJDK since the M1 launched. Early performance penalties came from native graphics rendering code, and updates to those native libraries and the ARM Java runtime have resolved most of that overhead.
