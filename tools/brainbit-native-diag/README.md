# BrainBit Headband Pro — Native Python Diagnostic Utility

Standalone instructor-only physical hardware verification utility using BrainBit's official `pyneurosdk2==1.0.15` (`MIT License — Copyright (c) 2023 BrainBit LLC`). **Not a NeuroLab web runtime dependency.** Does not record, save, export, or upload physiological waveforms.

## Setup (Windows, Python >= 3.7, 64-bit)

```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
```

## Run (One Headset Powered On, Chrome Bluetooth Tabs Disconnected)

```powershell
.\.venv\Scripts\python.exe .\headband_pro_diag.py
```

Optional metadata + reconnect check without streaming (`--skip-stream`) or discovery probe (`--scan-only --scan-seconds 2`).

**Note:** Do not pair BrainBit headsets in Windows Settings → Bluetooth & devices, and close Chrome `chrome://bluetooth-internals` or any BrainBit app before running so Windows BLE does not return `AccessDenied`.
