---
title: "Profiling a heavily modded Cyberpunk 2077 install on Windows"
date: 2026-12-28
author: "Abhiman"
draft: false
description: "What happened when I stopped trusting INI tweak guides and instrumented Cyberpunk 2077's scripts, threads, and memory pools."
categories:
  - "Gaming"
  - "Performance"
tags:
  - "cyberpunk-2077"
  - "windows"
  - "profiling"
  - "red4ext"
  - "x3d"
toc: true
---

Most Cyberpunk 2077 performance guides repeat the same advice: paste a block of streaming INI flags, tweak a priority setting, and hope frame times flatten out. After pushing an installation past a few hundred mods, those tweaks did nothing noticeable against periodic hitches. I wanted measurements from the running game before changing anything else.

![Investigation path from slow frames to root causes](/images/cp2077/profiling-triage-flow.png)

## Checking the engine before writing patches

I started by inspecting the game binary and memory allocations instead of editing config files blind. Several popular assumptions fell apart quickly.

`Streaming/TimeLimitStreamedPerFrame` and `Streaming/TimeLimitAttachingPerFrame` showed up in plenty of tweak posts, yet I found no code path reading either setting. Changing them has no effect if nothing consumes the value.

Two large shadow maps looked like a duplicate allocation at a glance. Both pointed to the same underlying address, so trying to free one saves nothing. Texture allocations matching 1.5x or 2x screen size belonged to DLSS and were also off limits.

In-world screen canvases took significant uncompressed VRAM (some up to 4096x2048). Capping them might trim video memory, though resizing risks cropping or blurring signage and needs visual checks across districts.

The global illumination lighting cache (`kGiSlots` at `0x500CB78` and `kGiBytes` at `0x500CB84` in game version 2.51) was different. The game reserved a fixed pool regardless of GPU or graphics preset, and city test drives left most of those slots empty. Shrinking that reservation frees VRAM without altering graphics settings.

## Building ModMeter and chasing the "(unknown)" bug

To see whether redscript mods caused the hitches, I wrote a small RED4ext profiler called ModMeter. It reads the compiled script cache (`final.redscripts`), maps bytecode functions back to their source files, and records call timings per mod.

The first real run labeled every mod `(unknown)`. I had indexed the file table by array position. The game indexes it by the numeric identifier stored inside each file record (`0xCAFEBABE` and up for modded files). Switching the lookup key fixed attribution and immediately showed which script mods were spending time on the main thread versus background worker threads.

Those captures also prompted a few small, lightweight redscript mods ([Horn Sense](https://www.nexusmods.com/cyberpunk2077/mods/42574), [No Two Alike](https://www.nexusmods.com/cyberpunk2077/mods/42673), [Daylight Driving](https://www.nexusmods.com/cyberpunk2077/mods/42675), and [Calm Crowd](https://www.nexusmods.com/cyberpunk2077/mods/42677)) before the focus shifted to runtime-level fixes in [FrameFix](https://www.nexusmods.com/cyberpunk2077/mods/42565) and [Unified Pipeline](https://www.nexusmods.com/cyberpunk2077/mods/42569).

ModMeter also got a stutter recorder that captures what busy threads were doing during slow frames. That led to a false alarm: workers sitting in `ZwWaitForSingleObject` looked suspicious in stack summaries until I remembered what that wait means. Those threads had already finished their work and were parked, not spinning.

To see what kept the main thread waiting, I added a job logger hooking the game's `run-one-job` (`0x380FB40`) and wait (`0x3810460`) routines. Recording the job name that ended each wait narrowed the focus down to two places: Cyber Engine Tweaks Lua garbage collection on 1440p CPU-bound runs, and occasional long single-job updates such as `[U]/Navigation/Update`.

At 4K with path tracing, the GPU was the bottleneck during drives and script mods accounted for a minor slice of slow frames. The same mod list behaved differently depending on whether the CPU or GPU hit its limit first.

## Dual-CCD 3D V-Cache scheduling

Windows can schedule Cyberpunk 2077 threads across both chiplets on dual-CCD AMD X3D CPUs (7900X3D, 7950X3D, 9900X3D, 9950X3D). Only one chiplet carries the extra L3 V-Cache, so threads crossing between dies give up cache locality.

![Dual-CCD X3D scheduling in Cyberpunk 2077](/images/cp2077/dual-ccd-vcache.png)

In [FrameFix](https://www.nexusmods.com/cyberpunk2077/mods/42565), `BiggestL3()` queries `GetLogicalProcessorInformationEx(RelationCache, ...)` to locate the processor group mask for the largest L3 cache. On single-CCD chips like the 7800X3D or 9800X3D (or any CPU where every L3 cache is the same size), `big > small_` is false and the function returns `0`, leaving affinity untouched.

```cpp
DWORD_PTR BiggestL3()
{
    DWORD len = 0;
    GetLogicalProcessorInformationEx(RelationCache, nullptr, &len);
    std::vector<uint8_t> buf(len);
    if (!len || !GetLogicalProcessorInformationEx(
            RelationCache,
            reinterpret_cast<SYSTEM_LOGICAL_PROCESSOR_INFORMATION_EX*>(buf.data()),
            &len))
        return 0;

    DWORD big = 0, small_ = MAXDWORD;
    DWORD_PTR mask = 0;
    for (DWORD off = 0; off < len;)
    {
        auto i = reinterpret_cast<SYSTEM_LOGICAL_PROCESSOR_INFORMATION_EX*>(buf.data() + off);
        off += i->Size;
        if (i->Relationship != RelationCache || i->Cache.Level != 3) continue;
        if (i->Cache.GroupMask.Group != 0) return 0;
        if (i->Cache.CacheSize > big) { big = i->Cache.CacheSize; mask = i->Cache.GroupMask.Mask; }
        if (i->Cache.CacheSize < small_) small_ = i->Cache.CacheSize;
    }
    return big > small_ ? mask : 0;
}
```

When a dual-CCD X3D chip is detected, FrameFix pins the process to the V-Cache chiplet after launch and restores the previous affinity mask if the toggle is turned off through Mod Settings or `FrameFix.ini`.

## Optional experiments and dead ends

FrameFix also carries switches that stay off by default because testing did not show broad gains:

- `RayTracingKeepFrames` (`kRtKeep` at `0x4D370F0`) reduces how long unused ray tracing geometry remains cached.
- `BoneChecksum` swaps an animation checksum routine for a faster variant (`PoseFast.hpp`), though fast CPUs showed little difference in frame rate.
- `OneLoadingThread` tested restricting loading workers from two to one to reduce hitches. In the job logger traces, loading work rarely stacked across four or more workers during main-thread waits, so capping loading threads would not have fixed those stalls.

Every binary patch checks the target bytes before modifying memory and logs whether it applied, so a game update causes the plugin to skip itself instead of corrupting instructions.

## Related reading

The [companion post](/post/2026-12-28-unified-pipeline-stutter-fixes/) covers Cyber Engine Tweaks, script timers, and the Streamline startup crash handled by [Unified Pipeline](https://www.nexusmods.com/cyberpunk2077/mods/42569) (which FrameFix expects alongside it starting with version 0.5.0).
