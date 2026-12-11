/**
 * NeuroLab EMG-01 — Variant B: Spiker:bit EMG Streaming & Watchdog-Gated Actuator Firmware (NL-SB1)
 *
 * - Reads processed EMG envelope via Backyard Brains pxt-spikerbit (AnalogPin.P1, MUX P8=0, P9=0).
 * - Streams 25 Hz EMG envelope frames (0..1023; NO synthetic raw waveforms).
 * - Physical outputs (onboard J1 servo on AnalogPin.P0 and armed LED control) are disabled at boot,
 *   require explicit W,1 arming, disarm automatically on 1200 ms host watchdog timeout or disconnect,
 *   and never rearm automatically upon reconnect.
 */

const PROTO_VERSION = "1"
const FW_VARIANT = "emg"
const FW_VERSION = "1.0.0"
const DEVICE_ID = "NL-SB-EMG"
const CAPS = "emg-env:led:servo-p0"
const SERVO_PIN = "P0"

const STREAM_INTERVAL_MS = 40 // 25 Hz processed EMG envelope rate
const OUTPUT_WATCHDOG_MS = 1200
const WATCHDOG_CHECK_MS = 200
const MIN_SERVO_DEG = 0
const MAX_SERVO_DEG = 180

let bleConnected = false
let streaming = false
let fwArmed = false
let stopped = false
let pulsePhase = false
let disconnectFlashRemaining = 0
let seq = 0
let currentServoDeg = 0
let lastHostActivityMs = 0

function trimWhitespace(raw: string): string {
    let start = 0
    let end = raw.length
    while (start < end && (raw.charAt(start) == " " || raw.charAt(start) == "\r" || raw.charAt(start) == "\n" || raw.charAt(start) == "\t")) {
        start += 1
    }
    while (end > start && (raw.charAt(end - 1) == " " || raw.charAt(end - 1) == "\r" || raw.charAt(end - 1) == "\n" || raw.charAt(end - 1) == "\t")) {
        end -= 1
    }
    return raw.substr(start, end - start)
}

function clampServo(deg: number): number {
    if (deg < MIN_SERVO_DEG) return MIN_SERVO_DEG
    if (deg > MAX_SERVO_DEG) return MAX_SERVO_DEG
    return deg | 0
}

function drawMask(rows: number[]): void {
    for (let y = 0; y < 5; y += 1) {
        const mask = rows[y] & 31
        for (let x = 0; x < 5; x += 1) {
            const bit = 1 << (4 - x)
            if ((mask & bit) != 0) {
                led.plot(x, y)
            } else {
                led.unplot(x, y)
            }
        }
    }
}

function showStatusGlyph(): void {
    if (stopped) {
        drawMask([17, 10, 4, 10, 17]) // 'X' STOP latch
    } else if (disconnectFlashRemaining > 0) {
        drawMask(pulsePhase ? [17, 0, 0, 0, 17] : [4, 10, 17, 10, 4]) // Disconnect blink
    } else if (!bleConnected) {
        drawMask(pulsePhase ? [0, 4, 14, 4, 0] : [0, 0, 4, 0, 0]) // Advertising pulse
    } else if (fwArmed) {
        drawMask([31, 17, 21, 17, 31]) // Armed border + center
    } else if (streaming) {
        drawMask(pulsePhase ? [4, 14, 21, 4, 4] : [4, 14, 21, 4, 0]) // Read-only EMG streaming arrow
    } else {
        drawMask([14, 17, 17, 17, 14]) // Connected idle
    }
}

function releaseServoOutput(): void {
    // Remove 50 Hz PWM pulses on J1 P0 so servo de-energizes safely without holding stall torque.
    pins.analogWritePin(AnalogPin.P0, 0)
    currentServoDeg = 0
}

function sendLine(line: string): void {
    if (!bleConnected) return
    bluetooth.uartWriteLine(line)
}

function sendHandshake(): void {
    sendLine("H," + PROTO_VERSION + "," + FW_VARIANT + "," + FW_VERSION + "," + DEVICE_ID + "," + CAPS + "," + SERVO_PIN)
}

function sendStatus(): void {
    sendLine("K," + (streaming ? "1" : "0") + "," + (fwArmed ? "1" : "0") + "," + (stopped ? "1" : "0") + "," + currentServoDeg)
}

function startAcquisition(): void {
    spikerbit.startMuscleRecording()
    streaming = true
    seq = 0
    showStatusGlyph()
}

function stopAcquisition(): void {
    streaming = false
    spikerbit.stopRecord()
    showStatusGlyph()
}

function engageStop(reason: string): void {
    stopped = true
    fwArmed = false
    releaseServoOutput()
    stopAcquisition()
    sendLine("A,X," + reason)
    sendStatus()
}

function handleCommand(rawLine: string): void {
    const line = trimWhitespace(rawLine)
    if (line.length == 0) return

    const parts = line.split(",")
    const cmd = parts[0]

    if (cmd == "I") {
        sendHandshake()
        sendStatus()
        return
    }

    if (cmd == "P") {
        lastHostActivityMs = control.millis()
        const token = parts.length > 1 ? parts[1] : "0"
        sendLine("A,P," + token)
        return
    }

    if (cmd == "S") {
        const enable = parts.length > 1 && parts[1] == "1"
        if (enable && stopped) {
            sendLine("A,ERR,STOPPED")
            sendStatus()
            return
        }
        if (enable) {
            startAcquisition()
        } else {
            stopAcquisition()
        }
        sendLine("A,S," + (streaming ? "1" : "0"))
        sendStatus()
        return
    }

    if (cmd == "W") {
        const wantArm = parts.length > 1 && parts[1] == "1"
        if (wantArm) {
            if (stopped || !bleConnected) {
                fwArmed = false
                releaseServoOutput()
                sendLine("A,ERR,STOPPED")
                sendStatus()
                return
            }
            fwArmed = true
            lastHostActivityMs = control.millis()
            showStatusGlyph()
            sendLine("A,W,1")
            sendStatus()
        } else {
            fwArmed = false
            releaseServoOutput()
            showStatusGlyph()
            sendLine("A,W,0,DISARM")
            sendStatus()
        }
        return
    }

    if (cmd == "M") {
        if (stopped) {
            fwArmed = false
            releaseServoOutput()
            sendLine("A,ERR,STOPPED")
            return
        }
        if (!fwArmed) {
            releaseServoOutput()
            sendLine("A,ERR,UNARMED")
            return
        }
        if (parts.length < 2) {
            sendLine("A,ERR,BAD_SERVO")
            return
        }
        const parsedDeg = parseInt(parts[1])
        if (isNaN(parsedDeg)) {
            sendLine("A,ERR,BAD_SERVO")
            return
        }
        const safeDeg = clampServo(parsedDeg)
        lastHostActivityMs = control.millis()
        currentServoDeg = safeDeg
        pins.servoWritePin(AnalogPin.P0, safeDeg)
        sendLine("A,M," + safeDeg)
        return
    }

    if (cmd == "L") {
        if (stopped) {
            sendLine("A,ERR,STOPPED")
            return
        }
        if (!fwArmed) {
            sendLine("A,ERR,UNARMED")
            return
        }
        if (parts.length < 6) {
            sendLine("A,ERR,BAD_LED")
            return
        }
        const rows: number[] = []
        for (let i = 1; i <= 5; i += 1) {
            const v = parseInt(parts[i])
            if (isNaN(v) || v < 0 || v > 31) {
                sendLine("A,ERR,BAD_LED")
                return
            }
            rows.push(v | 0)
        }
        lastHostActivityMs = control.millis()
        drawMask(rows)
        sendLine("A,L,1")
        return
    }

    if (cmd == "X") {
        engageStop("HOST_STOP")
        return
    }

    if (cmd == "R") {
        stopped = false
        fwArmed = false // Safety rule: reset clears STOP latch only, never auto-rearms.
        releaseServoOutput()
        showStatusGlyph()
        sendLine("A,R,1")
        sendStatus()
        return
    }

    sendLine("A,ERR,UNKNOWN_CMD")
}

// Immediate startup indicator BEFORE Bluetooth init (proves battery boot)
drawMask([31, 31, 31, 31, 31])
basic.pause(200)
drawMask([31, 16, 30, 16, 31]) // 'E' EMG boot glyph
basic.pause(350)

bluetooth.startUartService()
releaseServoOutput()
showStatusGlyph()

bluetooth.onBluetoothConnected(function () {
    bleConnected = true
    fwArmed = false // Safety rule #5: never rearm on connection/reconnection.
    streaming = false
    disconnectFlashRemaining = 0
    seq = 0
    releaseServoOutput()
    showStatusGlyph()
    basic.pause(150)
    sendHandshake()
    sendStatus()
})

bluetooth.onBluetoothDisconnected(function () {
    bleConnected = false
    fwArmed = false
    disconnectFlashRemaining = 4
    releaseServoOutput()
    stopAcquisition()
})

bluetooth.onUartDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    const incoming = bluetooth.uartReadUntil(serial.delimiters(Delimiters.NewLine))
    handleCommand(incoming)
})

loops.everyInterval(STREAM_INTERVAL_MS, function () {
    if (!bleConnected || !streaming || stopped) return
    seq += 1
    let power = spikerbit.musclePowerSignal() | 0
    if (power < 0) power = 0
    if (power > 1023) power = 1023
    sendLine("E," + seq + "," + power + "," + control.millis())
})

loops.everyInterval(WATCHDOG_CHECK_MS, function () {
    if (!fwArmed) return
    if (!bleConnected || stopped || (control.millis() - lastHostActivityMs) > OUTPUT_WATCHDOG_MS) {
        fwArmed = false
        releaseServoOutput()
        showStatusGlyph()
        sendLine("A,W,0,WATCHDOG")
        sendStatus()
    }
})

loops.everyInterval(500, function () {
    pulsePhase = !pulsePhase
    if (disconnectFlashRemaining > 0) {
        disconnectFlashRemaining -= 1
    }
    showStatusGlyph()
})
