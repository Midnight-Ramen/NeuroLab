/**
 * NeuroLab EMG-01 — Variant A: Standalone BLE UART Diagnostic Firmware (NL-SB1)
 *
 * Priorities:
 * - Immediate visible startup confirmation BEFORE Bluetooth initialization (works on battery even
 *   before Chrome connects).
 * - Distinct non-blocking LED patterns for Boot -> Advertising -> Connected -> Streaming -> Disconnected -> STOP.
 * - Standalone BLE UART counter + Button A diagnostic test with zero Spiker:bit acquisition and zero servo/motor output.
 */

const PROTO_VERSION = "1"
const FW_VARIANT = "diag"
const FW_VERSION = "1.1.0"
const DEVICE_ID = "NL-SB-DIAG-OPEN"
const CAPS = "cnt:led:btn"
const SERVO_PIN = "none"
const STREAM_INTERVAL_MS = 40 // 25 Hz diagnostic counter rate

let bleConnected = false
let streaming = false
let stopped = false
let customLedActive = false
let disconnectFlashRemaining = 0
let pulsePhase = false
let seq = 0
let diagCounter = 0
let ledMask: number[] = [0, 0, 0, 0, 0]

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

function updateStatusDisplay(): void {
    if (stopped) {
        drawMask([17, 10, 4, 10, 17]) // Solid 'X' STOP latch
        return
    }
    if (customLedActive) {
        drawMask(ledMask)
        return
    }
    if (disconnectFlashRemaining > 0) {
        // Alternate hollow diamond / corners cleanly after BLE disconnect
        drawMask(pulsePhase ? [17, 0, 0, 0, 17] : [4, 10, 17, 10, 4])
        return
    }
    if (!bleConnected) {
        // Advertising state (battery powered & ready): pulsing cross <-> center dot
        drawMask(pulsePhase ? [0, 4, 14, 4, 0] : [0, 0, 4, 0, 0])
        return
    }
    if (streaming) {
        // Connected & streaming telemetry: animated upward chevron
        drawMask(pulsePhase ? [4, 14, 21, 4, 4] : [4, 14, 21, 4, 0])
        return
    }
    // Connected idle: solid square ring
    drawMask([14, 17, 17, 17, 14])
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
        const token = parts.length > 1 ? parts[1] : "0"
        sendLine("A,P," + token)
        return
    }

    if (cmd == "S") {
        const enable = parts.length > 1 && parts[1] == "1"
        streaming = enable && !stopped
        customLedActive = false
        updateStatusDisplay()
        sendLine("A,S," + (streaming ? "1" : "0"))
        sendStatus()
        return
    }

    if (cmd == "L") {
        if (stopped) {
            sendLine("A,ERR,STOPPED")
            return
        }
        if (parts.length < 6) {
            sendLine("A,ERR,BAD_LED")
            return
        }
        const nextMask: number[] = []
        let allZero = true
        for (let i = 1; i <= 5; i += 1) {
            const v = parseInt(parts[i])
            if (isNaN(v) || v < 0 || v > 31) {
                sendLine("A,ERR,BAD_LED")
                return
            }
            if ((v | 0) != 0) allZero = false
            nextMask.push(v | 0)
        }
        ledMask = nextMask
        customLedActive = !allZero
        updateStatusDisplay()
        sendLine("A,L,1")
        return
    }

    if (cmd == "X") {
        stopped = true
        streaming = false
        customLedActive = false
        updateStatusDisplay()
        sendLine("A,X,1")
        sendStatus()
        return
    }

    if (cmd == "R") {
        stopped = false
        customLedActive = false
        updateStatusDisplay()
        sendLine("A,R,1")
        sendStatus()
        return
    }

    if (cmd == "W" || cmd == "M") {
        sendLine("A,ERR,UNSUPPORTED_DIAG")
        return
    }

    sendLine("A,ERR,UNKNOWN_CMD")
}

// 1. Immediate startup indicator BEFORE Bluetooth init (proves battery boot & SoftDevice start)
drawMask([31, 31, 31, 31, 31])
basic.pause(200)
drawMask([28, 18, 28, 18, 28]) // 'B' boot glyph
basic.pause(350)
basic.showString(control.deviceName())

// 2. Start BLE UART service cleanly
bluetooth.startUartService()
updateStatusDisplay()

input.onButtonPressed(Button.A, function () {
    // Allow physical board-to-Chrome packet test when BLE connected
    if (bleConnected) {
        sendLine("A,BTN,A")
    } else {
        // On-board visual indicator check when disconnected
        drawMask([14, 17, 31, 17, 17]) // 'A' advertising self-check
        basic.pause(300)
        updateStatusDisplay()
    }
})

bluetooth.onBluetoothConnected(function () {
    bleConnected = true
    streaming = false
    customLedActive = false
    disconnectFlashRemaining = 0
    seq = 0
    updateStatusDisplay()
    basic.pause(150)
    sendHandshake()
    sendStatus()
})

bluetooth.onBluetoothDisconnected(function () {
    bleConnected = false
    streaming = false
    customLedActive = false
    disconnectFlashRemaining = 4 // flash disconnected pattern ~2 s before resuming advertising glyph
    updateStatusDisplay()
})

bluetooth.onUartDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    const incoming = bluetooth.uartReadUntil(serial.delimiters(Delimiters.NewLine))
    handleCommand(incoming)
})

loops.everyInterval(STREAM_INTERVAL_MS, function () {
    if (!bleConnected || !streaming || stopped) return
    seq += 1
    diagCounter = (diagCounter + 1) % 1000000
    sendLine("D," + seq + "," + diagCounter + "," + control.millis())
})

loops.everyInterval(500, function () {
    pulsePhase = !pulsePhase
    if (disconnectFlashRemaining > 0) {
        disconnectFlashRemaining -= 1
    }
    updateStatusDisplay()
})
