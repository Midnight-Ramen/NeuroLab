import { expect, it, vi } from 'vitest'
import { selectStationBoard, WebBluetoothUartTransport } from '@/services/signals/SpikerBitBleTransport'
import { readBoard, saveBoard } from '@/services/signals/ClassroomStation'

const make = (id:string, name:string) => ({id,name,addEventListener:vi.fn(),removeEventListener:vi.fn()})
const correct = make('our-id','BBC micro:bit [popoz]')
const neighbor = make('other-id','BBC micro:bit [lapaz]')
const saved = { sticker:'popoz', deviceId:'our-id', reconnect:true }
it('retries a dropped service lookup only once without reopening the picker', async () => {
  const getPrimaryService = vi.fn().mockRejectedValue(new Error('GATT Server is disconnected. Cannot retrieve services.'))
  const connect = vi.fn().mockResolvedValue({connected:false,getPrimaryService})
  const requestDevice = vi.fn().mockResolvedValue({...correct,gatt:{connect}})
  vi.stubGlobal('navigator',{bluetooth:{requestDevice}})
  try {
    await expect(new WebBluetoothUartTransport().requestAndConnect({station:{sticker:'popoz'}})).rejects.toThrow('disconnected')
    expect(requestDevice).toHaveBeenCalledTimes(1)
    expect(connect).toHaveBeenCalledTimes(2)
    expect(getPrimaryService).toHaveBeenCalledTimes(2)
  } finally { vi.unstubAllGlobals() }
})
it('recalls only the assigned origin ID among permitted nearby boards, regardless of order', async () => {
  const bt={requestDevice:vi.fn(),getDevices:vi.fn().mockResolvedValue([neighbor,correct])}
  expect(await selectStationBoard(bt,'microbit',[],saved)).toBe(correct)
  expect(bt.requestDevice).not.toHaveBeenCalled()
  bt.getDevices.mockResolvedValue([neighbor])
  await expect(selectStationBoard(bt,'microbit',[],saved)).rejects.toThrow('Permission expired')
  await expect(selectStationBoard({requestDevice:vi.fn()},'microbit',[],saved)).rejects.toThrow('Use Connect')
})
it('rejects a wrong picker selection even in debug and a same-name replacement', async () => {
  const bt={requestDevice:vi.fn().mockResolvedValue(neighbor)}
  await expect(selectStationBoard(bt,'all',[],{sticker:'popoz'})).rejects.toThrow('Wrong station')
  bt.requestDevice.mockResolvedValue(make('other-id',correct.name))
  await expect(selectStationBoard(bt,'microbit',[],{...saved,reconnect:false})).rejects.toThrow('Wrong station')
  bt.requestDevice.mockResolvedValue(correct)
  expect(await selectStationBoard(bt,'microbit',[],{sticker:'popoz'})).toBe(correct)
  expect(bt.requestDevice).toHaveBeenLastCalledWith({filters:[{namePrefix:correct.name}],optionalServices:[]})
})
it('persists only the board assignment and permits explicit forgetting', () => {
  saveBoard({sticker:'popoz',deviceId:'our-id'})
  expect(readBoard()).toEqual({sticker:'popoz',deviceId:'our-id'})
  saveBoard(null); expect(readBoard()).toBeNull()
})
