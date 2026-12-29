---
title: "Early systems projects: Android kernels, .NET patching, and a custom photo format"
date: 2017-02-15
author: "Abhiman"
draft: false
description: "Archive notes on early low-level projects from 2012 to 2017: Dell Streak 5 kernels, .NET assembly patching, memory-editor countermeasures, and SPhoto."
categories:
  - "Systems Engineering"
tags:
  - "c"
  - "csharp"
  - "android-kernel"
  - "reverse-engineering"
  - "archive"
toc: true
---

Before moving into cloud infrastructure and distributed systems, most of my side projects between 2012 and 2017 were low-level experiments across Android kernels, .NET binaries, and small custom file formats. This page collects short notes and links to those older repositories on [GitHub](https://github.com/abemurica).

## Custom Android kernels (2012 to 2013)

My earliest public repos were kernel forks for the Dell Streak 5: [x_Perf_kernel](https://github.com/abemurica/x_Perf_kernel) and [dellstreak5-kernel-3.4](https://github.com/abemurica/dellstreak5-kernel-3.4) (based on CAF MSM 3.4). Building and flashing custom Android kernels was my first hands-on look at Linux scheduling, governor tuning, and cross-compiling C toolchains.

## .NET binary patching and memory experiments (2015 to 2016)

In 2015 and 2016 I spent time inspecting how Windows executables load and how managed assemblies behave in memory:

- [DotPatcher](https://github.com/abemurica/DotPatcher): a small C# demo for injecting arbitrary code into a compiled .NET assembly.
- [DotProtector](https://github.com/abemurica/DotProtector): a companion experiment for wrapping compiled .NET executables.
- [AntiCE_Driver](https://github.com/abemurica/AntiCE_Driver): a minimal C# proof of concept showing how basic memory editors scan process memory and how to disrupt naive scans.

## Compilers, ARM hardware, and OS lab work (2016 to 2017)

During undergraduate systems courses at VIT Pune, I put together several small teaching implementations:

- [C-Compiler_Dummy](https://github.com/abemurica/C-Compiler_Dummy): a C implementation that compiles a subset of C into pseudo-assembly.
- [ScannerSim_ARMKit](https://github.com/abemurica/ScannerSim_ARMKit) and [LogicalScanner](https://github.com/abemurica/LogicalScanner): assembly programs simulating flatbed scanner logic on an NXP LPC2148 ARM development board.
- [SimplOS](https://github.com/abemurica/SimplOS): a C# operating-system simulator written for OS Lab Module V.

## SPhoto: image and audio in one file (2017)

[SPhoto](https://github.com/abemurica/SPhoto) was a small C# experiment in designing a container format that stores both still image bytes and an audio clip inside a single file, so a photo could carry a short ambient recording without needing a separate sidecar track.
