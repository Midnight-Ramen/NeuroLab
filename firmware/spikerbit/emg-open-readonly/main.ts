// Instructor bench only. Open BLE; no pairing or confidentiality.
const PROTO_VERSION = "1"
const FW_VARIANT = "emg"
const FW_VERSION = "1.0.0"
const DEVICE_ID = "NL-SB-EMG-OPEN"
const CAPS = "emg-env"
const SERVO_PIN = "none"

const STREAM_INTERVAL_MS = 40 // 25 Hz processed EMG envelope rate
const STREAM_WATCHDOG_MS = 1200
const WATCHDOG_CHECK_MS = 200

let bleConnected = false
let streaming = false
let stopped = false
let pulsePhase = false
let disconnectFlashRemaining = 0
let seq = 0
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
    } else if (streaming) {
        drawMask(pulsePhase ? [4, 14, 21, 4, 4] : [4, 14, 21, 4, 0]) // Read-only EMG streaming arrow
    } else {
        drawMask([14, 17, 17, 17, 14]) // Connected idle
    }
}

function sendLine(line: string): void {
    if (!bleConnected) return
    bluetooth.uartWriteLine(line)
}

function sendHandshake(): void {
    sendLine("H," + PROTO_VERSION + "," + FW_VARIANT + "," + FW_VERSION + "," + DEVICE_ID + "," + CAPS + "," + SERVO_PIN)
}

function sendStatus(): void {
    sendLine("K," + (streaming ? "1" : "0") + ",0," + (stopped ? "1" : "0") + ",0")
}

function startAcquisition(): void {
    spikerbit.startMuscleRecording()
    lastHostActivityMs = control.millis()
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
    stopAcquisition()
    sendLine("A,X," + reason)
    sendStatus()
}

function handleCommand(rawLine: string): void {
    const line = trimWhitespace(rawLine)
    if (!bleConnected || line.length == 0) return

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

    // Accept the host's safe disarm request as a no-op. No arm, LED or motor handlers.
    if (line == "W,0") {
        sendStatus()
        return
    }

    if (cmd == "X") {
        engageStop("HOST_STOP")
        return
    }

    if (cmd == "R") {
        stopped = false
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
drawMask([30, 17, 30, 20, 18]) // R: read-only bench
basic.pause(350)

bluetooth.startUartService()
showStatusGlyph()

bluetooth.onBluetoothConnected(function () {
    bleConnected = true
    streaming = false
    disconnectFlashRemaining = 0
    seq = 0
    showStatusGlyph()
    basic.pause(150)
    sendHandshake()
    sendStatus()
})

bluetooth.onBluetoothDisconnected(function () {
    bleConnected = false
    disconnectFlashRemaining = 4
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
    if (!streaming) return
    if (!bleConnected || (control.millis() - lastHostActivityMs) > STREAM_WATCHDOG_MS) {
        stopAcquisition()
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
