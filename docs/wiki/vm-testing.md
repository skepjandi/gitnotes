# Testing in a macOS virtual machine

> **Status: Design.** The procedure below was verified for macOS desktop apps in other projects (a Tauri app and a Qt app). **GitNotēs ships only for iOS and Android, so nothing on this page has been run against GitNotēs.** Claims about the iOS Simulator and Expo web are marked `[INFERENCE]` until someone runs them.

A [Tart](https://tart.run) macOS VM lets an agent or a contributor drive a macOS guest with real mouse and keyboard input through its VNC server **without using the host desktop**: no windows on the host, no focus changes, no pointer movement. This repository's checks stay `yarn ts:check`, `yarn jest` and `yarn eslint`; a VM is for manual checks that those cannot make, and the PR must say what was not verified.

## What it can and cannot do for this app

| Need | VM answer |
|------|-----------|
| iOS device behavior (StoreKit, biometrics, background tasks, share sheet, Keychain) | **No.** A Tart guest is macOS; there is no iPhone. Use a device or Simulator on the host with the owner's say-so. |
| iOS Simulator inside the guest | `[INFERENCE]` Not verified. Nested virtualization and graphics acceleration in a Tart guest are limited; treat it as unavailable until someone runs it. |
| Android emulator inside the guest | `[INFERENCE]` Not verified; same limits, and the emulator needs hardware virtualization the guest may not expose. |
| The Expo web build (`yarn web`) in the guest's Safari | `[INFERENCE]` Possible for layout checks of screens that do not need the native Git module; the Rust engine ([Git Engine](./git-engine.md)) is native and absent on web. |
| Reading the accessibility tree of a macOS app | Works for macOS apps; not for iOS apps. |

If you need the procedure itself (boot, VNC input, accessibility tree, file transfer, quirks), it is the same as in the other projects: see below.

## Procedure (verified on macOS desktop apps, macOS 27.2 guest)

```bash
brew install cirruslabs/cli/tart                      # once
tart list                                             # reuse an existing VM; each is about 39 GB
tart clone ghcr.io/cirruslabs/macos-golden-gate-base gitnotes-test-vm   # only if none exists
python3 -m venv ~/.cache/tart-vm-testing/venv && ~/.cache/tart-vm-testing/venv/bin/pip install vncdotool Pillow
tart run --no-graphics --vnc-experimental gitnotes-test-vm &   # prints vnc://:PASSWORD@127.0.0.1:PORT
tart exec gitnotes-test-vm sw_vers -productVersion
```

- The guest agent (`tart exec`) runs as `admin` with passwordless `sudo`; no SSH needed.
- The screen is 1600x1000 points; the VNC framebuffer is 2x. Send input with [vncdotool](https://github.com/sibson/vncdotool) in points times 2.
- Wheel buttons are inverted over VNC; shifted characters and capitals need Shift held (a bare `_` arrives as `-`); Command-key chords are unreliable; a failed combo can leave modifiers pressed.
- Send files as a tarball through `tart exec -i`, not through the shared folder: bundle symlinks break.
- Keep 15 GB or more free on the host, never delete a VM or image without the owner's say-so, and `tart stop` the VM when done.

The agent skill `tart-vm-testing` carries the scripts and the full list of quirks.

## Evidence

Screenshots are for the report and for your eyes; [AGENTS.md](../../AGENTS.md#testing) forbids them as test evidence. State the guest's macOS version and what the VM could not show.
