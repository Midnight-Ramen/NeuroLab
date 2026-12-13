export interface SavedBoard { sticker: string; deviceId: string }
const key = 'neurolab:spikerbit:station:v1'

export function readBoard(): SavedBoard | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null')
    return value && typeof value.sticker === 'string' && /^[a-z]{5}$/.test(value.sticker) &&
      typeof value.deviceId === 'string' && value.deviceId ? {sticker:value.sticker,deviceId:value.deviceId} : null
  } catch { return null }
}
export function saveBoard(board: SavedBoard | null) {
  try {
    if (board) localStorage.setItem(key, JSON.stringify(board))
    else localStorage.removeItem(key)
  } catch { /* Storage is optional; keep this session's assignment in memory. */ }
}

export function pairingHelp(message: string) {
  if (/authentication failed/i.test(message)) return 'The board was found, but UART access was denied. For EMG, verify the authenticated HEX and Windows bond. Pair with the displayed PIN if needed. OPEN is for counters only.'
  if (/gatt server is disconnected/i.test(message)) return 'Board selected, but the link dropped during setup. Close other connected tabs, tap Reset once (no A+B), wait for the pulsing + and retry.'
  if (/cancel|chooser|selected/i.test(message)) return 'Power on the labeled board and select its five-letter name. No matching board? Check the sticker and pairing mode.'
  if (/service|characteristic|handshake/i.test(message)) return 'Run the matching NeuroLab HEX in normal mode (tap Reset once after pairing), then select the board again.'
  if (/security|auth|pair|network|gatt/i.test(message)) return 'Keep the board nearby and close other BLE connections. For passkey firmware, pair once in Windows, press A for the PIN, reset once, then retry.'
  return 'Check power and the station label, then retry with the picker.'
}
