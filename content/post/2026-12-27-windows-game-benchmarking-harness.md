---
title: "Building a repeatable Windows game-benchmarking and crash-triage harness"
date: 2026-12-27
author: "Abhiman"
draft: false
description: "Pixel-polled menu waits, acceleration-proof mouse automation, a 30-line pure-Python Windows minidump parser, and the PowerShell pitfalls I hit along the way."
categories:
  - "Systems Engineering"
  - "Performance"
tags:
  - "windows"
  - "powershell"
  - "python"
  - "minidump"
  - "benchmarking"
toc: true
---

Manual A/B testing in a live 3D game drifts fast. Traffic spawns change, time of day shifts, fixed sleep timers miss slow loads, and background crashes get missed when a run closes early. While profiling Cyberpunk 2077, I wrote a small PowerShell and Python harness (`Bench.ps1`, `Drive.ps1`, and `dump.py`) to make runs repeatable and automatically inspect crash dumps afterward.

![Automated Windows game-benchmarking and crash triage](/images/diagrams/windows-bench-harness.png)

## Replacing fixed sleeps with pixel polling

Hard-coded `Start-Sleep` calls break as soon as a mod list grows or shader cache warms up. `Test-Menu` in `Bench.ps1` takes a quick screenshot and samples four pixels along the main menu's red panel (scaled relative to `1280x720` so it works at 1440p and 4K):

```powershell
function Test-Menu {
  [void](Save-Shot _probe)
  Add-Type -AssemblyName System.Drawing
  $b = [Drawing.Bitmap]::new('C:\Games\CP2077-Perf\shots\_probe.png')
  try {
    $ok = 0
    foreach ($y in 560,600,640,680) {
      $c = $b.GetPixel([int](250 * $b.Width / 1280), [int]($y * $b.Height / 720))
      if ($c.R -gt 60 -and $c.G -lt 45 -and $c.B -lt 50) { $ok++ }
    }
    $ok -ge 3
  } finally { $b.Dispose() }
}
```

`Wait-Menu` polls `Test-Menu` every three seconds and sends `Space` to clear intro screens, failing loudly if the menu never appears.

## Defeating Windows pointer acceleration across resolutions

Relative mouse moves drift between 1440p and 4K when Windows pointer acceleration scales movement by velocity. `Click-To` avoids that by slamming the cursor to `(0, 0)` first and stepping horizontally and vertically at one constant step size (`8` units per step), so the cursor lands on the same UI target at any resolution.

## Synchronizing CPU counters and environment snapshots

During each run, `Watch-Cpu` samples `TotalProcessorTime.Ticks` (100 ns units), working set, and private memory once per second alongside the frame-time capture. When a capture finishes, `Finish` copies the active `UserSettings.json` and logs the loaded `red4ext` and `winmm` module count straight into the capture directory. That stops a common benchmarking mistake: comparing two runs that accidentally used different graphics presets or mod sets.

For live mod comparisons, drives alternate `off / on / on / off` segments so gradual drift does not tilt results toward one configuration.

## A 30-line pure-Python Windows minidump parser

Checking `%LOCALAPPDATA%\REDEngine\ReportQueue` manually in WinDbg after every test run gets tedious, which is how an earlier crash went unnoticed. `dump.py` parses Windows `.dmp` files using only Python's standard `struct` module:

```python
# Stream 4: loaded modules, Stream 14: already unloaded modules
# Stream 6: exception record + thread context (RIP at +0xF8, RSP at +0x98)
# Stream 3: thread stack memory
```

It reads both Stream 4 (currently loaded modules) and Stream 14 (unloaded modules), maps the faulting `RIP` and touched address to `Module+RVA`, and scans the crashing thread's stack from `RSP` for return addresses inside any known module. Reading Stream 14 was what proved an exit crash was waking up inside an already-unloaded plugin DLL.

## Two Windows traps worth remembering

- PowerShell variables are case-insensitive: `$s` and `$S` refer to the same variable. A collision between the two silently wrote test settings into the saves directory and caused one benchmark run to execute at 4K path tracing instead of 1440p.
- Vortex deploys mods via hard links: overwriting a deployed file inside the game folder modifies Vortex's staging copy directly. Test harnesses need to swap or back up files cleanly outside the deployed hard links and keep a separate save backup before automated runs.
