"""Standalone BrainBit Headband Pro physical verification utility.

Temporary hardware diagnostic using the official `pyneurosdk2` MIT SDK on Windows.
Does NOT record, export, display raw biosignal waveforms, or upload data.
"""

from __future__ import annotations

import _ctypes
import argparse
import ctypes
import math
import sys
import threading
import time

# Python 3.14 removed `POINTER` from private `_ctypes`; neurosdk.brainbit_2_sensor imports it there.
if not hasattr(_ctypes, "POINTER"):
    _ctypes.POINTER = ctypes.POINTER  # type: ignore[attr-defined]

from neurosdk.brainbit_2_sensor import BrainBit2Sensor  # noqa: E402
from neurosdk.cmn_types import (  # noqa: E402
    BrainBit2ChannelMode,
    GenCurrent,
    SensorCommand,
    SensorFamily,
    SensorFeature,
    SensorGain,
    SensorInfo,
    SensorParameter,
)
from neurosdk.scanner import Scanner  # noqa: E402

SCAN_FAMILIES = [
    SensorFamily.LEBrainBit2,
    SensorFamily.LEBrainBitPro,
    SensorFamily.LEBrainBitFlex,
    SensorFamily.LEHeadband,
    SensorFamily.LEBrainBit,
    SensorFamily.LEBrainBitBlack,
]


def _say(msg: str = "") -> None:
    print(msg, flush=True)


def _pick_target(found: list[SensorInfo], address: str | None) -> SensorInfo:
    if address:
        wanted = address.strip().lower()
        for info in found:
            if info.Address.strip().lower() == wanted:
                return info
        raise RuntimeError(f"Requested address {address!r} not found among {[f.Address for f in found]}.")
    if len(found) == 0:
        raise RuntimeError(
            "No BrainBit device discovered. Confirm battery is charged, headset LED blinks every ~2s, "
            "all BrainBit apps/tabs are closed, and headset is NOT paired in Windows Settings."
        )
    if len(found) > 1:
        summary = ", ".join(f"{f.Name} ({f.SensFamily.name}, {f.Address})" for f in found)
        raise RuntimeError(
            f"Found {len(found)} headsets ({summary}). Turn OFF the other units and test one headset first, "
            "or pass --address."
        )
    return found[0]


def _print_metadata(info: SensorInfo, sensor: object) -> None:
    _say("\n=== 2. Device Identity, Battery & Firmware ===")
    _say(f"Advertisement Name   : {info.Name}")
    _say(f"Advertisement Family : {info.SensFamily.name} ({info.SensFamily.value})")
    _say(f"Advertisement Model  : {info.SensModel}  (pair string: {info.SensFamily.value}.{info.SensModel})")
    _say(f"Address              : {info.Address}")
    _say(f"Pairing Required     : {info.PairingRequired}")
    _say(f"RSSI                 : {info.RSSI} dBm")
    _say(f"Connected State      : {sensor.state.name}")
    _say(f"Sensor Family        : {sensor.sens_family.name} ({sensor.sens_family.value})")
    _say(f"Serial Number        : {sensor.serial_number}")
    if sensor.is_supported_parameter(SensorParameter.BattPower):
        _say(f"Battery Level        : {sensor.batt_power}%")
    if sensor.is_supported_parameter(SensorParameter.FirmwareMode):
        _say(f"Firmware Mode        : {sensor.firmware_mode.name}")
    if sensor.is_supported_parameter(SensorParameter.FirmwareVersion):
        v = sensor.version
        _say(
            f"Firmware / Hardware  : FW {v.FwMajor}.{v.FwMinor}.{v.FwPatch} | "
            f"HW {v.HwMajor}.{v.HwMinor}.{v.HwPatch} | Ext {v.ExtMajor}"
        )
    if sensor.is_supported_parameter(SensorParameter.SamplingFrequency):
        _say(f"Sampling Frequency   : {sensor.sampling_frequency.name}")
    _say(f"Supported Features   : {[f.name for f in sensor.features]}")
    _say(f"Supported Commands   : {[c.name for c in sensor.commands]}")
    _say(f"Channels Count       : {sensor.channels_count}")
    if isinstance(sensor, BrainBit2Sensor):
        _say("Supported Channels   :")
        for ch in sensor.supported_channels:
            _say(f"  - ch[{ch.Num}] name={ch.Name!r} id={ch.Id.name} type={ch.ChType.name}")


def _fmt_ohms(val: float) -> str:
    if not math.isfinite(val) or val >= 1e9:
        return "Open/Inf"
    if val >= 1e6:
        return f"{val / 1e6:.2f} MOhm"
    if val >= 1e3:
        return f"{val / 1e3:.0f} kOhm"
    return f"{val:.0f} Ohm"


def _check_signal_and_contact(sensor: object, signal_sec: float, resist_sec: float) -> None:
    if isinstance(sensor, BrainBit2Sensor):
        ch_count = sensor.channels_count
        amp = sensor.amplifier_param
        amp.ChGain = [SensorGain.Gain6 for _ in range(ch_count)]
        amp.ChSignalMode = [BrainBit2ChannelMode.ChModeNormal for _ in range(ch_count)]
        amp.ChResistUse = [True for _ in range(ch_count)]
        amp.Current = GenCurrent.GenCurr6nA
        sensor.amplifier_param = amp

    lock = threading.Lock()

    # Follow BrainBit sample order: StartSignal/StopSignal first, then StartResist/StopResist.
    if sensor.is_supported_feature(SensorFeature.Signal) and sensor.is_supported_command(SensorCommand.StartSignal):
        _say(f"\n=== 3. Live EEG Acquisition Check ({signal_sec:.1f}s, zero waveforms recorded) ===")
        pkt_count = 0
        sample_widths: set[int] = set()
        non_finite = 0
        first_pack: int | None = None
        last_pack: int | None = None

        def on_signal(_s, data):
            nonlocal pkt_count, non_finite, first_pack, last_pack
            with lock:
                for item in data:
                    pkt_count += 1
                    if first_pack is None:
                        first_pack = item.PackNum
                    last_pack = item.PackNum
                    vals = getattr(item, "Samples", ())
                    sample_widths.add(len(vals))
                    for v in vals:
                        if not math.isfinite(v):
                            non_finite += 1

        sensor.signalDataReceived = on_signal
        started = time.monotonic()
        try:
            _say("Sending StartSignal...")
            sensor.exec_command(SensorCommand.StartSignal)
            time.sleep(signal_sec)
        finally:
            _say("Sending StopSignal...")
            try:
                sensor.exec_command(SensorCommand.StopSignal)
            except Exception as exc:
                _say(f"StopSignal warning   : {exc}")
            elapsed = max(1e-3, time.monotonic() - started)
            sensor.signalDataReceived = None

        with lock:
            _say(f"Signal Packets       : {pkt_count} over {elapsed:.2f}s (~{pkt_count / elapsed:.1f} Hz)")
            _say(f"Active Channel Widths: {sorted(sample_widths)} | Non-finite count: {non_finite}")
            _say(f"PackNum Range        : {first_pack} -> {last_pack}")
    else:
        _say("\n=== 3. Live EEG Acquisition skipped (Signal not supported) ===")

    time.sleep(0.5)

    if sensor.is_supported_feature(SensorFeature.Resist) and sensor.is_supported_command(SensorCommand.StartResist):
        _say(f"\n=== 4. Electrode Contact Probe ({resist_sec:.1f}s, non-persistent summary only) ===")
        resist_packets = 0
        latest_resist: list[float] = []
        latest_refs: list[float] = []

        def on_resist(_s, data):
            nonlocal resist_packets, latest_resist, latest_refs
            if not data:
                return
            with lock:
                resist_packets += len(data)
                latest_resist = list(getattr(data[-1], "Samples", []))
                latest_refs = list(getattr(data[-1], "Referents", []))

        sensor.resistDataReceived = on_resist
        try:
            _say("Sending StartResist...")
            sensor.exec_command(SensorCommand.StartResist)
            time.sleep(resist_sec)
        finally:
            _say("Sending StopResist...")
            try:
                sensor.exec_command(SensorCommand.StopResist)
            except Exception as exc:
                _say(f"StopResist warning   : {exc}")
            sensor.resistDataReceived = None

        with lock:
            _say(f"Resistance Packets   : {resist_packets}")
            if latest_resist:
                _say(f"Channel Contact ({len(latest_resist)} ch): {[_fmt_ohms(v) for v in latest_resist]}")
            if latest_refs:
                _say(f"Referent Contact ({len(latest_refs)}): {[_fmt_ohms(v) for v in latest_refs]}")
    else:
        _say("\n=== 4. Electrode Contact Probe skipped (Resist not supported) ===")


def main() -> int:
    parser = argparse.ArgumentParser(description="Standalone BrainBit Headband Pro verification (no recording).")
    parser.add_argument("--scan-seconds", type=float, default=8.0, help="BLE discovery duration in seconds")
    parser.add_argument("--signal-seconds", type=float, default=4.0, help="Live EEG stream count duration")
    parser.add_argument("--resist-seconds", type=float, default=4.0, help="Electrode contact probe duration")
    parser.add_argument("--address", type=str, default=None, help="Optional BLE address to select")
    parser.add_argument("--scan-only", action="store_true", help="Discover nearby BrainBit devices and exit")
    parser.add_argument("--skip-stream", action="store_true", help="Read metadata + reconnect without streaming")
    args = parser.parse_args()

    scanner = Scanner(SCAN_FAMILIES)
    sensor = None
    try:
        _say(f"=== 1. Scanning for BrainBit BLE advertisements ({args.scan_seconds:.1f}s) ===")
        scanner.start()
        time.sleep(args.scan_seconds)
        scanner.stop()
        found = scanner.sensors()
        _say(f"Discovered {len(found)} device(s).")
        for idx, item in enumerate(found, 1):
            _say(
                f"  [{idx}] {item.Name!r} | family={item.SensFamily.name}({item.SensFamily.value}) | "
                f"model={item.SensModel} | addr={item.Address} | pair={item.PairingRequired} | rssi={item.RSSI}"
            )
        if args.scan_only:
            return 0

        target = _pick_target(found, args.address)
        sensor = scanner.create_sensor(target)
        _print_metadata(target, sensor)

        if not args.skip_stream:
            _check_signal_and_contact(sensor, args.signal_seconds, args.resist_seconds)

        _say("\n=== 5. Disconnect & Reconnect Verification ===")
        sensor.disconnect()
        time.sleep(1.5)
        _say(f"After disconnect()   : {sensor.state.name}")
        sensor.connect()
        time.sleep(1.0)
        _say(f"After connect()      : {sensor.state.name}")
        if sensor.is_supported_parameter(SensorParameter.BattPower):
            _say(f"Battery on reconnect : {sensor.batt_power}%")
        sensor.disconnect()
        time.sleep(0.5)
        _say(f"Final state          : {sensor.state.name}")
        return 0
    except Exception as exc:
        _say(f"\nERROR: {exc}")
        return 1
    finally:
        if sensor is not None:
            try:
                sensor.disconnect()
            except Exception:
                pass
            del sensor
        del scanner


if __name__ == "__main__":
    sys.exit(main())
