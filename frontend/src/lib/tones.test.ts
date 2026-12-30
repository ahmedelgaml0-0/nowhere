import { describe, expect, it } from 'vitest'
import { TONES, toneOf } from './tones'

describe('toneOf', () => {
  it('gives every zone on Earth a shade that exists, half hours included', () => {
    for (let zone = -12; zone <= 14; zone += 0.25) {
      expect(toneOf(zone)).toBeGreaterThanOrEqual(0)
      expect(toneOf(zone)).toBeLessThan(TONES)
      expect(Number.isInteger(toneOf(zone))).toBe(true)
    }
  })

  it('never gives the same shade to zones one to three hours apart', () => {
    for (let zone = -12; zone <= 11; zone++) {
      for (const apart of [1, 2, 3]) expect(toneOf(zone)).not.toBe(toneOf(zone + apart))
    }
  })
})
