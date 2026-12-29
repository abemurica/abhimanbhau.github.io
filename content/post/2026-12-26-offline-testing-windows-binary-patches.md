---
title: "Testing Windows binary patches offline before launching the game"
date: 2026-12-26
author: "Abhiman"
draft: false
description: "Using DONT_RESOLVE_DLL_REFERENCES, standalone unload reproducers, and real NVIDIA DLL tests to verify C++ binary hooks in seconds without starting the game."
categories:
  - "Systems Engineering"
  - "Testing"
tags:
  - "windows"
  - "cpp"
  - "reverse-engineering"
  - "testing"
  - "red4ext"
toc: true
---

Launching a heavily modded 3D game to test a four-byte memory patch takes minutes per iteration. When a patch breaks, you get a silent crash dump instead of a clear assertion failure. Moving verification into small standalone C++ executables cut the feedback loop down to a few seconds and caught bugs that live playtests missed.

![Testing Windows binary patches without launching the game](/images/diagrams/offline-binary-tests.png)

## Mapping the real game binary without executing it

`TestPatches.cpp` compiles the actual startup patcher (`Main.cpp` from [FrameFix](https://www.nexusmods.com/cyberpunk2077/mods/42565)) with a preprocessor override (`#define FRAMEFIX_GAME gGame`) and maps the real game executable into the test process using `DONT_RESOLVE_DLL_REFERENCES`:

```cpp
gGame = LoadLibraryExW(argv[1], nullptr, DONT_RESOLVE_DLL_REFERENCES);
```

Because Windows maps the PE sections without running entry points or resolving imports, the test can inspect real instruction bytes and data offsets directly in memory. In one pass it checks:

- Default INI behavior writes the expected lighting pool slot count and byte budget while leaving ray tracing cache frames untouched.
- Out-of-range user config values clamp safely (for example, `RayTracingKeepFrames = 1` raises to `60`).
- Unexpected bytes at target offsets cause the patcher to log `SKIPPED` and leave memory unmodified, protecting against game updates.
- Mod Settings overrides take precedence over `FrameFix.ini` only when `mod_settings.dll` is present, and malformed entries fall back cleanly.
- The eight-byte prologue signature for `BoneChecksum` matches the expected RVA.

## Reproducing the RED4ext exit crash in five lines

Earlier builds crashed on game exit because RED4ext unloaded plugin DLLs while background watcher threads were still asleep inside them. When the thread woke up, its code pages were gone.

`TestStay.cpp` reproduces that exact sequence without the game: load a tiny helper DLL (`TestStayDll.dll`), start a sleeping thread, call `FreeLibrary`, and wait 400 ms:

```cpp
HMODULE m = LoadLibraryW((d + L"TestStayDll.dll").c_str());
reinterpret_cast<void (*)(bool)>(GetProcAddress(m, "Go"))(c > 1 && v[1][0] == '1');
Sleep(100);
FreeLibrary(m);
Sleep(400);
puts("still alive");
```

Running with `0` crashes immediately when the sleeping thread wakes up in unmapped memory. Running with `1` invokes `StayLoaded()` (`GetModuleHandleExW` with `GET_MODULE_HANDLE_EX_FLAG_PIN | GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS`), pins the DLL until process exit, and prints `still alive`.

## Reproducing a Streamline reload crash with real DLLs

The startup crash between NVIDIA Streamline and OptiScaler happened because Streamline unloaded `sl.dlss_g` (2.14.16) and loaded another build (2.14.1) at the exact same base address, letting a late 6-byte Detours unhook overwrite the new plugin's `slGetPluginFunction`.

`TestStaleHook.cpp` loads the real `sl.interposer.dll` and both `sl.dlss_g` binaries directly, records six prologue bytes from pass 1, calls Streamline's `FreeLibrary` slot, loads pass 2, writes the six saved bytes back to the old address, and verifies five exported Streamline symbols (`slOnPluginLoad`, `slDLSSGGetState`, `slDLSSGSetOptions`, `slIsSupported`, `slHookPresent`) still resolve inside the new module's address range.

Without `StaleHook.hpp`, the test failed three out of three runs. With `StaleHook.hpp` keeping the unloaded address range reserved via `VirtualAlloc`, it passed three out of three runs and confirmed unrelated DLLs (`version.dll`) pass through untouched.

## Checking hook equivalence before chasing speed

For algorithmic replacements like `NavJoin.hpp` and `LuaGc.hpp`, speed means nothing if behavior diverges. Both carry offline checkers that run the original engine or LuaJIT code alongside the replacement across thousands of generated cases and compare results object by object. `TestNavJoin` ran 6,000 random tile joins with zero differing bytes and verified that four deliberately injected mistakes were caught before the code ever ran inside the game.
