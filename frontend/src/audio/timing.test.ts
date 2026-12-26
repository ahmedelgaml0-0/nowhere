import { describe, expect, it } from 'vitest'
import { FADE_OUT, fadeLevels, planPlayback } from './timing'

describe('planPlayback', () => {
  it('reaches full volume as the camera lands', () => {
    expect(planPlayback(25, 3.4).fadeIn).toBe(3.4)
  })

  it('stays gentle when the flight is short, missing, or already over', () => {
    for (const flight of [0.75, 0, -2]) expect(planPlayback(25, flight).fadeIn).toBeGreaterThan(2)
  })

  it('fades to silence exactly as the clip ends, however long the flight was', () => {
    for (const flight of [0, 0.75, 3.4]) expect(planPlayback(25, flight).fadeOutAt + FADE_OUT).toBe(25)
  })
})

describe('fadeLevels', () => {
  it('ends exactly on the target, both ways', () => {
    expect(fadeLevels(0.07, 0.7).at(-1)).toBeCloseTo(0.7)
    expect(fadeLevels(0.7, 0).at(-1)).toBe(0)
  })

  it('only ever moves towards the target', () => {
    const up = fadeLevels(0.07, 0.7)
    const down = fadeLevels(0.7, 0)
    expect(up).toEqual([...up].sort((a, b) => a - b))
    expect(down).toEqual([...down].sort((a, b) => b - a))
  })

  it('starts slower than a straight line, which is what makes it sound gentle', () => {
    expect(fadeLevels(0, 1, 4)[0]).toBeLessThan(0.25)
  })
})
