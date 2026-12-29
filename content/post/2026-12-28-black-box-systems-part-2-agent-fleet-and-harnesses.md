---
title: "Directing AI agents on a black-box C++ system (Part 2): model tiering, Git worktrees, and offline kill-gates"
date: 2026-12-28
author: "Abhiman"
draft: false
description: "Operating a director-and-worker AI agent fleet across Opus, Sonnet, and Haiku without blowing API budgets, colliding on files, or trusting unverified agent claims."
categories:
  - "Systems Engineering"
  - "AI Engineering"
series:
  - "Directing AI Agents on a Black-Box C++ System"
tags:
  - "ai-agents"
  - "cpp"
  - "git-worktrees"
  - "testing"
  - "windows"
toc: true
---

Using one frontier model to inspect binaries, write C++ hooks, run benchmarks, edit documentation, and manage web assets burns through rate limits fast and degrades context quality after a few compactions. Splitting the workflow into a three-tier hierarchy turned out to look a lot like running a small engineering team, complete with the same coordination failures.

![Model tiering, Git worktrees, and offline kill-gates](/images/diagrams/series-p2-agent-fleet.png)

## Director, builders, and scouts

Once the codebase grew past a single plugin, I stopped letting the frontier model write every line directly and split roles by cost and blast radius:

- Director (frontier tier): holds the architecture, defines clean-room boundaries, writes tight task briefs, reviews diffs, and re-runs claimed wins locally before merging anything. Never writes mechanical edits or runs wide exploratory probes.
- Builders (mid tier): implement concrete C++ modules and unit tests inside isolated Git worktrees. Each worker gets one focused task, a short history, and a mandatory offline test target.
- Scouts (fast, low-cost tier): run wide parallel hypothesis tests against local harnesses and handle mechanical tasks (formatting, asset rendering, page updates). Twenty fast-tier probes cost less than a handful of frontier turns, so throwing speculative ideas at a local harness and discarding losers becomes cheap.

This split also forced better scoping. Whenever a task was too vague to hand to a fresh worker in ten lines, the problem was almost always that I had not defined the acceptance test yet.

## Why offline harnesses beat agent speculation

Left to themselves, coding agents will happily spend ten turns debating whether an optimization is worth building, complete with confident estimates that collapse on first contact with real data.

The fix is replacing debate with a 3-second local kill-gate. Before any C++ hook or LuaJIT tweak was allowed near a live game session, it had to pass an offline harness:

- Mapping the real PE executable with `LoadLibraryExW(..., DONT_RESOLVE_DLL_REFERENCES)` to verify byte signatures, config clamps, and `SKIPPED` guards without starting the game.
- Embedding LuaJIT directly inside Python (`lupa`) to benchmark GC slicing strategies and catch regressions in seconds.
- Reproducing DLL-unload exit crashes and third-party hook address collisions in 20-line standalone executables against the real DLLs.
- Running byte-for-byte equivalence checks comparing original and replacement code across thousands of random inputs, plus deliberately injecting broken mutations to confirm the checker catches them.

When an idea failed in the harness, it died immediately. When a scout claimed a win, the director re-ran the harness independently before promoting the code.

## Isolation with Git worktrees and single-writer rules

Parallel coding agents editing the same working tree will overwrite each other's headers, break builds, and leave half-applied diffs when one worker hits a limit. Giving each builder its own local Git worktree eliminated file collisions and made failed experiments trivial to discard.

Shared host resources still required a strict single-writer lock:

- One owner of the GUI and game process at a time. Two agents trying to drive mouse input or launch benchmarks simultaneously corrupt both runs.
- Never overwrite hard-linked deployment files. Mod managers like Vortex deploy into the game directory using NTFS hard links back to staging storage. Editing a deployed file in place mutates the staging copy silently; test kits must move folders aside or drop only new files.

## Failure modes that show up at scale

Running 10 to 20 parallel subagents surfaced operational bugs that never appear in single-chat demos:

- Quota deaths mid-flight: several parallel workers terminated abruptly when API usage limits hit. Keeping tasks small and committing intermediate artifacts inside worktrees meant partial results could still be inspected and salvaged instead of lost. Once session credit usage crossed 84%, fan-out had to stop completely and small fixes went back to the director directly.
- Headless hangs on modal dialogs: external compilers and Windows tools sometimes spawn GUI popups on errors (for example, a script compiler opening an error dialog box). A subagent waiting on that subprocess hangs forever unless every build step runs under a hard timeout and logs stdout/stderr directly.
- Relayed approvals get ignored: fresh subagents treat second-hand permission ("the user said it is fine") skeptically when a task touches system state or live runs. Quoting the operator's exact scope and constraints inside the worker brief avoided stalled handoffs.
- PowerShell alias collisions: naming a helper function `Group` silently invoked PowerShell's built-in `Group-Object` alias instead of the helper. Prefixing custom harness functions (`Invoke-*`, `Test-*`) prevented shadow bugs.
- Long-context drift: workers with long conversation histories gradually forgot formatting rules and invariants. Spawning a fresh worker with a short, explicit brief consistently produced cleaner diffs than keeping one worker alive across five tasks.

Part 3 examines the hardest runtime problem from the project: designing an EC2-style burst-credit scheduler for uncooperative plugins, the GC starvation bug that froze the runtime, and why licensing boundaries need careful verification: [Part 3: EC2-style burst-credit scheduling for uncooperative plugins](/post/2026-12-28-black-box-systems-part-3-burst-credit-scheduler/).
