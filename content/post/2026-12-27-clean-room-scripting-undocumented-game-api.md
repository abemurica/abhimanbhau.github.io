---
title: "Clean-room scripting inside an undocumented game API"
date: 2026-12-27
author: "Abhiman"
draft: false
description: "Lessons from writing lightweight Cyberpunk 2077 redscript plugins from scratch: GetNPCsAroundObject quirks, per-frame reaction budgets, and off-screen state machines."
categories:
  - "Gaming"
  - "Systems Engineering"
tags:
  - "cyberpunk-2077"
  - "redscript"
  - "clean-room"
  - "performance"
toc: true
---

Profiling a modded Cyberpunk 2077 installation showed a few crowd and vehicle mods spiking main-thread script time. To avoid modifying other authors' files, I built small clean-room replacements from observed in-game behavior alone: [Horn Sense](https://www.nexusmods.com/cyberpunk2077/mods/42574), [No Two Alike](https://www.nexusmods.com/cyberpunk2077/mods/42673), [Calm Crowd](https://www.nexusmods.com/cyberpunk2077/mods/42677), and [Daylight Driving](https://www.nexusmods.com/cyberpunk2077/mods/42675). Working against an undocumented redscript API turned up several engine quirks.

![Pacing crowd reactions and appearance swaps across frames](/images/diagrams/clean-room-redscript.png)

## Horn Sense: why calling an API on the wrong object returned zero

In `HornSense.reds`, honking the car horn should find nearby pedestrians and drivers within 25 meters and make civilians ahead of the vehicle dodge aside.

The first build queried `car.GetNPCsAroundObject(25.0)` and returned zero NPCs every time. Calling the exact same method on the player (`GetPlayer(game).GetNPCsAroundObject(25.0)`) at the exact same instant returned 10 to 15 nearby NPCs. Switching the query origin to the player fixed detection immediately.

Testing also showed that triggering a single NPC reaction (`HornSenseReact`) could take roughly 2 ms. Triggering 15 reactions inside a single honk callback would drop frames right when the player presses the horn. Instead, `OnHonk` runs one search, stores weak references (`wref<NPCPuppet>`) in `m_waiting`, and schedules `Step` through [Unified Pipeline](https://www.nexusmods.com/cyberpunk2077/mods/42569) (`UnifiedPipeline_Every(this, n"Step", 30, "HornSense")`). Each step pops one NPC (`PerStep() = 1`), skips quest, vendor, prevention, combat, or ragdolling NPCs, and cancels the task as soon as the queue empties.

## No Two Alike: swapping duplicate appearances without pop-in

Crowd duplicate randomizers often scan every nearby NPC on a tight timer and swap appearances immediately, which causes both CPU spikes and visible pop-in right in front of the camera.

`NoTwoAlike.reds` separates detection from swapping using a four-state machine per tracked NPC:

- `0` (fine): appearance is unique within the configured radius (default 80m).
- `1` (needs swap): another nearby NPC shares the same look.
- `2` (loading): a replacement look from the district wardrobe (`Wardrobe.reds`) has been requested.
- `3` (verify): swap completed and queued for verification.

If an NPC is within 35 meters and inside the player's view (accounting for zoom), the swap waits until the player looks away or moves farther off. If a character type has no unused look available, `stuck = true` marks that NPC so the system stops retrying it every cycle.

## Optional dependencies without two builds

Both scripts support Mod Settings pages when that mod is installed, without requiring it. Redscript's conditional compilation attribute keeps everything in one release:

```swift
@if(ModuleExists("ModSettingsModule"))
public final func Connect() -> Void { ModSettings.RegisterListenerToClass(this); }
@if(!ModuleExists("ModSettingsModule"))
public final func Connect() -> Void {}
```

That pattern compiles cleanly against both minimal installs and full mod lists with zero duplicate packages to maintain.
