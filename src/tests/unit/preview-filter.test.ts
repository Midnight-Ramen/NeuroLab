import { expect, it } from 'vitest'
import { previewFilter } from '@/features/code-studio/previewFilter'
import { idle } from '@/services/programming/Runner'

it('softens a brief dropout visually without mutating outputs or carrying history into another run', () => {
  const filter = previewFilter()
  const off = Object.freeze(idle())
  filter.render(off, 0)
  const on = filter.render({ ...off, angle: 180, led: true, pattern: 'heart' }, 50)
  expect(on.angle).toBe(99)
  expect(filter.render(off, 100)).toMatchObject({ angle: 74, led: true, pattern: 'heart' })
  expect(filter.render(off, 250).led).toBe(false)
  filter.reset()
  expect(filter.render(off, 260)).toEqual(idle())
})
