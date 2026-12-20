import { describe, expect, it } from 'vitest'
import {
  HOME,
  MAX_ZOOM,
  MIN_ZOOM,
  baseScale,
  clampY,
  interpolate,
  panBy,
  screenToWorld,
  wrap,
  zoomAt,
  type Camera,
  type Viewport,
} from './camera'

const desktop: Viewport = { width: 1440, height: 860 }
const tablet: Viewport = { width: 768, height: 1024 }
const phone: Viewport = { width: 390, height: 844 }
const landscapePhone: Viewport = { width: 844, height: 390 }
const screens = { desktop, tablet, phone, landscapePhone }

describe('wrap', () => {
  it('leaves points inside the world alone', () => {
    expect(wrap(0)).toBe(0)
    expect(wrap(1799)).toBe(1799)
    expect(wrap(-1800)).toBe(-1800)
  })

  it('crosses the 180° line to the other side', () => {
    expect(wrap(1800)).toBe(-1800)
    expect(wrap(1900)).toBe(-1700)
    expect(wrap(-1900)).toBe(1700)
  })

  it('handles going round the world more than once', () => {
    expect(wrap(3600)).toBe(0)
    expect(wrap(5400)).toBe(-1800)
    expect(wrap(-7300)).toBe(-100)
  })
})

describe('zoomAt', () => {
  const start: Camera = { x: 300, y: -200, zoom: 2 }
  const cursors = [
    { x: 200, y: 150 },
    { x: 1300, y: 700 },
    { x: 720, y: 430 },
  ]

  it('keeps the map point under the cursor in place', () => {
    for (const cursor of cursors) {
      for (const factor of [1.5, 0.7]) {
        const before = screenToWorld(start, cursor, desktop)
        const after = screenToWorld(zoomAt(start, factor, cursor, desktop), cursor, desktop)
        expect(after.x).toBeCloseTo(before.x, 6)
        expect(after.y).toBeCloseTo(before.y, 6)
      }
    }
  })

  it('does not move the camera when zooming at the screen centre', () => {
    const centre = { x: desktop.width / 2, y: desktop.height / 2 }
    const next = zoomAt(start, 1.5, centre, desktop)
    expect(next.x).toBeCloseTo(start.x)
    expect(next.y).toBeCloseTo(start.y)
  })

  it('stays within the zoom limits', () => {
    const centre = { x: 720, y: 430 }
    expect(zoomAt(start, 1000, centre, desktop).zoom).toBe(MAX_ZOOM)
    expect(zoomAt(start, 0.001, centre, desktop).zoom).toBe(MIN_ZOOM)
  })
})

describe('clampY', () => {
  it.each(Object.entries(screens))('never shows empty space past the poles on %s', (_, screen) => {
    for (const y of [-5000, 5000]) {
      const camera = panBy({ ...HOME, y }, 0, 0, screen)
      const top = screenToWorld(camera, { x: 0, y: 0 }, screen).y
      const bottom = screenToWorld(camera, { x: 0, y: screen.height }, screen).y
      expect(top).toBeGreaterThanOrEqual(-900 - 1e-9)
      expect(bottom).toBeLessThanOrEqual(900 + 1e-9)
    }
  })

  it('centres the world when it is shorter than the screen', () => {
    expect(clampY(400, 0.1, 1000)).toBe(0)
  })
})

describe('baseScale', () => {
  it.each(Object.entries(screens))('fills the full screen height at zoom 1 on %s', (_, screen) => {
    const visibleHeight = screen.height / baseScale(screen)
    expect(visibleHeight).toBeLessThanOrEqual(1800)
  })
})

describe('panBy', () => {
  it('moves the camera opposite to the drag, like pulling a sheet of paper', () => {
    const next = panBy(HOME, 100, 0, desktop)
    expect(next.x).toBeLessThan(HOME.x)
    expect(next.y).toBeCloseTo(HOME.y)
  })
})

describe('interpolate', () => {
  it('takes the short way across the 180° line', () => {
    const alaska: Camera = { x: -1600, y: -640, zoom: 1 }
    const russia: Camera = { x: 1700, y: -640, zoom: 1 }
    // Short way is 30° west over the Pacific; the long way's halfway point would be in Africa (x = 50).
    expect(interpolate(alaska, russia, 0.5).x).toBeCloseTo(-1750, 6)
  })

  it('arrives exactly at the target', () => {
    const target: Camera = { x: 310, y: -300, zoom: 4 }
    expect(interpolate(HOME, target, 1)).toEqual(target)
  })
})
