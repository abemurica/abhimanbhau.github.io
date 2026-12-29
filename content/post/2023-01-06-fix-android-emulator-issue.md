---
categories:
- Android
date: '2023-01-06T18:30:00Z'
seo:
  date_modified: 2020-01-06 18:30:00 -0600
tags:
- android
- avd
- android studio
- windows
- troubleshooting
title: Fixing "AVD Emulator process has terminated" on Windows 11
toc: true
---

After a fresh installation of Android Studio on Windows 11 with default settings and the Android Tiramisu (API level 33) Play Services AVD image, trying to debug a basic app failed with `AVD Emulator process has terminated.`

Killing `qemu.exe` in Task Manager, restarting Android Studio, and rebooting Windows did not fix it.

## Checking the logs

I opened `idea.log` at `C:\Users\<YOUR_USERNAME>\AppData\Local\Google\AndroidStudio2021.3\log\idea.log` and found this error right before each crash:

```
Emulator: API33_PLAY - Failed to sync vcpu reg
```

That message points to a hardware virtualization conflict involving Intel HAXM or another hypervisor.

## Solution 1: reinstall Intel HAXM via Android SDK Manager

`Failed to sync vcpu reg` often happens when the installed Intel HAXM version does not match what the Android Emulator expects, such as a standalone HAXM build installed from GitHub outside the Android SDK.

1. Open Control Panel > Programs and Features (or Settings > Apps > Apps & features on Windows 11) and uninstall any existing Intel HAXM installation.
2. In Android Studio, open Tools > SDK Manager and switch to the SDK Tools tab.
3. Uncheck Intel x86 Emulator Accelerator (HAXM installer) and click Apply so Android Studio registers it as uninstalled.
4. Once that finishes, check Intel x86 Emulator Accelerator (HAXM installer) again and click Apply to install the version bundled with the Android SDK.
5. Restart Windows so the driver reloads.

## Solution 2: stop competing virtualization software

If the emulator still crashes with the right HAXM version installed, check whether another hypervisor is running. Android Emulator, VirtualBox, VMware, and Docker Desktop (via WSL2) compete for hardware virtualization on Windows.

Power off any running VirtualBox or VMware VMs, and pause or quit Docker Desktop before starting the AVD. In my case, shutting down a running Kubuntu VM in VirtualBox let the Android Emulator boot immediately.
