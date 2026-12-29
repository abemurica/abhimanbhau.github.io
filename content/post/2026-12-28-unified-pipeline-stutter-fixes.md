---
title: "Fixing stutter in modded Cyberpunk 2077: LuaJIT GC, script timers, and a Streamline crash"
date: 2026-12-28
author: "Abhiman"
draft: false
description: "Inside Unified Pipeline: breaking up LuaJIT's userdata walk in memory, pacing redscript timers, preventing a Streamline reload crash, and a nine-line exit fix."
categories:
  - "Gaming"
  - "Systems Engineering"
tags:
  - "cyberpunk-2077"
  - "luajit"
  - "reverse-engineering"
  - "red4ext"
  - "windows"
toc: true
---

Profiling a heavily modded Cyberpunk 2077 setup pointed away from graphics tweaks and toward runtime coordination. Redscript mods share the game's timer queue, Cyber Engine Tweaks (CET) Lua mods share one LuaJIT state, and hooking layers like OptiScaler interact with NVIDIA Streamline during startup.

[Unified Pipeline](https://www.nexusmods.com/cyberpunk2077/mods/42569) grew out of fixing those bottlenecks without uninstalling mods or asking dozens of authors to rewrite working releases.

## Splitting LuaJIT's userdata walk in Cyber Engine Tweaks

In CPU-bound 1440p captures, the stutter recorder repeatedly caught the main thread inside CET's LuaJIT garbage collector. LuaJIT collects incrementally most of the time, but one phase of its atomic step walks a linked list of every userdata object to handle finalizers. That walk cannot be split by default, and chasing pointers through tens or hundreds of thousands of objects stalls the frame on memory latency.

`LuaGc.hpp` modifies CET's LuaJIT instance in memory without touching the file on disk. At install time it verifies expected call sites and a block hash; on an unrecognized CET version it disables itself.

![Breaking up LuaJIT's userdata walk inside Cyber Engine Tweaks](/images/cp2077/luajit-gc-pipeline.png)

The fix relies on an invariant of the userdata chain: while the collector is marking or resting, nodes are prepended to the front of the list and nothing is removed from the middle.

1. A hook on `lj_udata_new` appends newly created userdata objects to `g_made`.
2. During marking, `LookUp()` walks the older portion of the list in small chunks and issues `_mm_prefetch` (`_MM_HINT_T0`) for the next node to hide cache misses.
3. Before the atomic step runs, `Check()` prunes any object that has been marked during the cycle, keeping only unmarked candidates.
4. The atomic step then traverses only those remaining entries in order, reading ahead with prefetch hints.

A per-frame budget caps collector work while frames are actively presenting. When no frames are being drawn (such as loading screens), the cap lifts so collection catches up out of sight.

## Pacing script mod timers with a governor

Dozens of redscript mods schedule work through `DelaySystem.DelayCallback`. When many timers expire in the same frame, the callbacks stack up together.

`Governor.hpp` hooks timer creation (`Start`), cancellation (`Cancel`), and execution (`Fire`) on the `DelaySystem`. It reads `final.redscripts` once scripts start so each callback maps back to the mod folder that owns it. Any mod listed in the INI exclusion list bypasses pacing.

When the per-frame budget is spent, `Fire` reschedules the callback through the game's own `StartOrig` with a bounded delay and checks `core.HandedBack` in case another thread cancelled the timer between the decision and the reschedule. A few engine quirks surfaced during testing:

- Equal-timestamp timers fire in reverse order.
- A timer callback runs on a worker thread, one at a time, and can fire nested inside another timer. `t_inTimer` detects that case and lets it run immediately so a waiter cannot deadlock behind itself.
- Omitting `isAffectedByTimeDilation` defaults to `true`.

One surprise from the game's timer table: on game version 2.5, cancellation code was inlined across multiple call sites, so the 2.5 build hooks the queue pop function instead (`#ifdef UP_GAME_250`).

## A Streamline double-load crash with OptiScaler

While testing with frame generation turned off, the game crashed on startup even with every custom plugin removed. Crash stacks pointed into `sl.interposer` calling a bad pointer inside `ucrtbase`.

Logs showed Streamline initializing twice when frame generation was disabled. On the first pass it loaded NVIDIA's downloaded `sl.dlss_g` (2.14.16) at base address `A`, and OptiScaler placed a Detours hook on `slGetPluginFunction` at `A+0x5a390`. Streamline then unloaded all plugins, freeing address `A`. On the second pass it loaded the game's bundled `sl.dlss_g` (2.14.1) at the same base address `A`. Only then did OptiScaler call `unhookDlssg` before re-hooking, writing six old bytes into the new plugin's code.

![Streamline double-load crash and the StaleHook.hpp fix](/images/cp2077/streamline-stale-hook.png)

`StaleHook.hpp` fixes this by patching Streamline's `FreeLibrary` import table entry. When Streamline unloads a DLL that exports `slGetPluginFunction`, the wrapper reads its `SizeOfImage`, calls the real `FreeLibrary`, and if that range is now `MEM_FREE`, immediately holds the address space with `VirtualAlloc`:

```cpp
const BOOL ok = g_free(m);
const DWORD error = GetLastError();
if (size)
{
    MEMORY_BASIC_INFORMATION i{};
    if (VirtualQuery(m, &i, sizeof i) && i.State == MEM_FREE)
    {
        if (VirtualAlloc(m, size, MEM_RESERVE | MEM_COMMIT, PAGE_READWRITE))
            ++g_kept;
        else
            ++g_missed;
    }
}
SetLastError(error);
return ok;
```

The second load of `sl.dlss_g` lands at a different address, so a late unhook writes harmlessly into unused memory.

## The nine-line exit crash fix

Earlier builds of ModMeter, [FrameFix](https://www.nexusmods.com/cyberpunk2077/mods/42565), and [Unified Pipeline](https://www.nexusmods.com/cyberpunk2077/mods/42569) shared an exit crash. When the game closed, RED4ext unloaded plugin DLLs while background watcher threads were still sleeping inside them. When a thread woke up, its code pages were gone.

`Stay.hpp` prevents unloading for the remainder of the process lifetime by pinning the module with `GET_MODULE_HANDLE_EX_FLAG_PIN` at startup:

```cpp
inline bool StayLoaded()
{
    static const char here = 0;
    HMODULE m = nullptr;
    return GetModuleHandleExW(
        GET_MODULE_HANDLE_EX_FLAG_PIN | GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS,
        reinterpret_cast<LPCWSTR>(&here),
        &m) != 0;
}
```

## When synthetic benchmarks mislead

`NavJoin.hpp` came from spotting `[U]/Navigation/Update` in the job logger. The engine enforces a 0.3 ms time limit between navigation tiles, but joins each tile edge by scanning the neighbor tile's polygons repeatedly. Replacing that inner scan with a per-join cache of neighbor border edges produced identical byte-for-byte results across 6,000 random test joins and ran far faster on large synthetic 6,000-triangle tiles.

When tested on real gameplay drives, individual joins were already tiny and the speedup was too small to notice. The long updates seen in earlier traces did not come from a single slow join. Lua turn-taking (`LuaTurns.hpp`) ended up disabled by default for the same reason: its average gain was minor and delaying `onUpdate` made camera mods feel uneven.

## Checking which mods still cost time

Unified Pipeline writes two CSV reports (`UnifiedPipeline-lua-mods.csv` and `UnifiedPipeline-governor.csv`) covering per-frame Lua callbacks and paced redscript timers. They do not measure `Observe` hooks or every game system, so treat them as a starting point alongside the profiling workflow from the [previous post](/post/2026-12-28-profiling-modded-cyberpunk-2077/).
