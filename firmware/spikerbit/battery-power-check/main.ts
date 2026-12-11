/**
 * NeuroLab EMG-01 — Pre-Flight: Battery-Powered Micro:bit Boot Verification
 *
 * ZERO Bluetooth, ZERO Spiker:bit electrodes, ZERO motors.
 * Purpose: Verify that BBC micro:bit V2 powers on reliably from Spiker:bit 2x AA batteries
 * once USB is unplugged.
 *
 * Visual Sequence:
 * 1. Immediate startup burst (all 25 LEDs 250 ms -> Checkmark) proves power + CPU boot.
 * 2. Continuous bottom-right heartbeat pixel toggles every 500 ms so a blank screen cannot
 *    be confused with idle firmware.
 * 3. Button A toggles all 25 LEDs (load test on 3.3V battery rail).
 * 4. Button B flashes quick diagonal test pattern.
 */

let heartbeatOn = false
let allLedsOn = false

function showCheck(): void {
    basic.clearScreen()
    led.plot(4, 1)
    led.plot(3, 2)
    led.plot(0, 2)
    led.plot(1, 3)
    led.plot(2, 3)
}

function setAllLeds(on: boolean): void {
    for (let y = 0; y < 5; y += 1) {
        for (let x = 0; x < 5; x += 1) {
            if (on) led.plot(x, y)
            else led.unplot(x, y)
        }
    }
}

// Immediate startup indicator
setAllLeds(true)
basic.pause(250)
showCheck()

input.onButtonPressed(Button.A, function () {
    allLedsOn = !allLedsOn
    if (allLedsOn) {
        setAllLeds(true)
    } else {
        showCheck()
    }
})

input.onButtonPressed(Button.B, function () {
    allLedsOn = false
    basic.clearScreen()
    for (let i = 0; i < 5; i += 1) {
        led.plot(i, i)
        led.plot(4 - i, i)
    }
    basic.pause(400)
    showCheck()
})

loops.everyInterval(500, function () {
    if (allLedsOn) return
    heartbeatOn = !heartbeatOn
    if (heartbeatOn) {
        led.plot(0, 0)
        led.plot(4, 4)
    } else {
        led.unplot(0, 0)
        led.unplot(4, 4)
    }
})
