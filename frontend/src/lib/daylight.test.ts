import { describe, expect, it } from 'vitest'
import css from '../index.css?raw'
import { WORLD_WIDTH } from './camera'
import {
  LEAN, LIGHTS, advance, coveredSea, edgeLight, hasEntered, isCovered, lightOf, partAt, placeOf, shareOf,
  type Part, type View,
} from './daylight'

const WIDTH = 2130 // what a laptop shows of the world
const LINE = WORLD_WIDTH / 2 // where the map ends and starts again
const looking = (centre: number, width = WIDTH): View => ({ left: centre - width / 2, right: centre + width / 2, height: 1198 })
const arrived = (over: Partial<Part> = {}): Part => ({ light: 'dawn', before: 'night', heading: 1, covered: 0, screen: 1198, ...over })
const wait = (part: Part, n: number, view: View, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) part = advance(part, n, view, 0.1)
  return part
}

describe('parts of the endless map', () => {
  it('change number exactly where the map repeats', () => {
    expect([LINE - 1, LINE, -LINE, -LINE - 1].map(partAt)).toEqual([0, 1, 0, -1])
  })

  it('each have their own light: dawn, day, dusk and night going east, backwards going west', () => {
    expect([0, 1, 2, 3, 4, 5].map(lightOf)).toEqual(['night', 'dawn', 'day', 'dusk', 'night', 'dawn'])
    expect([-1, -2, -3, -4].map(lightOf)).toEqual(['dusk', 'day', 'dawn', 'night'])
  })

  it('count as entered once they fill enough of the screen to watch', () => {
    expect(shareOf(1, looking(LINE))).toBeCloseTo(0.5)
    expect(hasEntered(1, looking(LINE - WIDTH / 2 + 100))).toBe(false)
    expect(hasEntered(1, looking(LINE - WIDTH * 0.15))).toBe(true)
    expect(hasEntered(-1, looking(-LINE + WIDTH * 0.15))).toBe(true)
  })

  it('start with the colours next to them, so the line never shows before the light sets off', () => {
    expect(edgeLight(arrived({ covered: 2 }))).toBe('dawn')
    expect(edgeLight(arrived({ covered: 0.5 }))).toBe('night') // its far end is still the old colour
  })
})

describe('a light spreading over a new part', () => {
  const xs = (path: string) => [...path.matchAll(/(-?[\d.]+) -?[\d.]+/g)].map((m) => Number(m[1]))

  it.each(LIGHTS)('%s starts exactly on the line, on the side the visitor came in by', (light) => {
    expect(new Set(xs(coveredSea(arrived({ light })).front))).toEqual(new Set([-LINE]))
    expect(new Set(xs(coveredSea(arrived({ light, heading: -1 })).front))).toEqual(new Set([LINE]))
  })

  it.each(LIGHTS)('%s goes the way the visitor is going, and never leaves its part', (light) => {
    for (const heading of [1, -1] as const) {
      const average = (covered: number) => {
        const front = xs(coveredSea(arrived({ light, heading, covered })).front)
        for (const x of front) expect(Math.abs(x)).toBeLessThanOrEqual(LINE)
        return front.reduce((a, b) => a + b, 0) / front.length
      }
      for (let c = 0.1; c < 1; c += 0.1) expect((average(c + 0.1) - average(c)) * heading).toBeGreaterThan(0)
    }
  })

  it.each(LIGHTS)('%s covers its whole part in the end', (light) => {
    let part = arrived({ light })
    for (let x = LINE; !isCovered(part) && x < LINE + WORLD_WIDTH; x += 20) part = advance(part, 1, looking(x), 0.1)
    expect(isCovered(part)).toBe(true)
    expect(new Set(xs(coveredSea(part).front))).toEqual(new Set([LINE]))
  })

  it('is slow: about seven seconds to cross the screen, at any zoom', () => {
    for (const width of [WIDTH, 300]) {
      const view = { ...looking(LINE + width / 2, width), height: width / 2 }
      const { covered } = wait(arrived({ light: 'day' }), 1, view, 7)
      expect((covered * WORLD_WIDTH) / width).toBeCloseTo(1, 1)
    }
  })

  it('waits just past the screen, so new land is always covered in front of the visitor', () => {
    const view = looking(LINE)
    const part = wait(arrived({ light: 'day' }), 1, view, 120)
    expect(isCovered(part)).toBe(false)
    expect(part.covered * WORLD_WIDTH).toBeGreaterThan(WIDTH / 2)
    expect(wait(part, 1, view, 1)).toBe(part) // the same object: nothing to redraw
  })

  it('keeps up with a fast visitor instead of being left behind', () => {
    const east = advance(arrived(), 1, looking(LINE + 2000), 0.016)
    expect(east.covered * WORLD_WIDTH).toBeCloseTo(2000 - WIDTH / 2)
    const west = advance(arrived({ heading: -1 }), -1, looking(-LINE - 2000), 0.016)
    expect(west.covered * WORLD_WIDTH).toBeCloseTo(2000 - WIDTH / 2)
  })

  it('leans its own way', () => {
    const topMinusBottom = (light: Part['light']) => {
      const front = xs(coveredSea(arrived({ light, covered: 0.5 })).front)
      const third = Math.floor(front.length / 3)
      const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
      return mean(front.slice(0, third)) - mean(front.slice(-third))
    }
    expect(topMinusBottom('dusk')).toBeGreaterThan(100) // the top is ahead
    expect(topMinusBottom('dawn')).toBeLessThan(-100) // the bottom is ahead
    expect(Math.abs(topMinusBottom('day'))).toBeLessThan(40)
    expect(Object.keys(LEAN).sort()).toEqual([...LIGHTS].sort())
  })
})

it('places land from 0 at the west end to 1 at the east end', () => {
  expect(placeOf({ x: -LINE, y: -900, width: 0, height: 0 })).toEqual({ across: 0, down: 0 })
  expect(placeOf({ x: LINE - 100, y: -50, width: 200, height: 100 })).toEqual({ across: 1, down: 0.5 })
})

// WCAG contrast: 1 means the same brightness, 21 is black on white.
const brightness = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [dark, light] = [brightness(a), brightness(b)].sort((x, y) => x - y)
  return (light + 0.05) / (dark + 0.05)
}

const colors = Object.fromEntries([...css.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]))

describe('the colours in index.css', () => {
  it.each(LIGHTS)('keep the map readable at %s', (light) => {
    const of = (part: string) => colors[`${light}-${part}`]
    for (const land of ['land-0', 'land-1', 'land-2', 'land-3']) {
      expect(contrast(of(land), of('sea')), `${land} against the sea`).toBeGreaterThan(1.45)
      expect(contrast(of('border'), of(land)), `borders on ${land}`).toBeGreaterThan(4)
      expect(contrast(of('hover'), of(land)), `hover on ${land}`).toBeGreaterThan(1.5)
      expect(contrast(colors.accent, of(land)), `the chosen country next to ${land}`).toBeGreaterThan(2)
    }
  })
})
