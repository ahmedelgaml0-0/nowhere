import { describe, expect, it } from 'vitest'
import {
  HOME,
  MAX_ZOOM,
  MIN_ZOOM,
  baseScale,
  cameraForBox,
  clampY,
  interpolate,
  mapPointAt,
  panBy,
  planFlight,
  pullBack,
  scaleOf,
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

describe('mapPointAt', () => {
  it('folds a click on the right-hand copy back onto the real world', () => {
    // Camera just west of the 180° line, so the right half of the screen shows the copy of Alaska.
    const camera: Camera = { x: 1750, y: -600, zoom: 2 }
    const rightSide = { x: desktop.width - 100, y: desktop.height / 2 }
    const raw = screenToWorld(camera, rightSide, desktop)
    expect(raw.x).toBeGreaterThan(1800) // past the edge of the real world…
    const point = mapPointAt(camera, rightSide, desktop)
    expect(point.x).toBeCloseTo(raw.x - 3600) // …so it folds back to the Alaska side
    expect(point.y).toBeCloseTo(raw.y)
  })
})

describe('cameraForBox', () => {
  const egypt = { x: 246.9, y: -316.6, width: 122.1, height: 96.7 }
  const vatican = { x: 124.4, y: -419.1, width: 0.1, height: 0.1 }
  const russia = { x: -1800, y: -818, width: 3600, height: 400 }

  it('centres the country on desktop', () => {
    const camera = cameraForBox(egypt, desktop)
    expect(camera.x).toBeCloseTo(egypt.x + egypt.width / 2)
    expect(camera.y).toBeCloseTo(egypt.y + egypt.height / 2)
  })

  it('makes the country fit comfortably on screen', () => {
    const camera = cameraForBox(egypt, desktop)
    const scale = scaleOf(camera, desktop)
    expect(egypt.width * scale).toBeLessThanOrEqual(desktop.width * 0.46 + 1e-6)
    expect(egypt.height * scale).toBeLessThanOrEqual(desktop.height * 0.42 + 1e-6)
  })

  it('caps the zoom for tiny and huge countries', () => {
    expect(cameraForBox(vatican, desktop).zoom).toBe(9)
    expect(cameraForBox(russia, desktop).zoom).toBe(1.2)
  })

  it('lifts the country above the card on phones', () => {
    const camera = cameraForBox(egypt, phone)
    const centre = egypt.y + egypt.height / 2
    // Camera looks slightly below the country, so the country appears above the middle of the screen.
    expect(camera.y).toBeGreaterThan(centre)
  })
})

describe('planFlight', () => {
  const egypt: Camera = { x: 308, y: -268, zoom: 5 }
  const expectCamera = (actual: Camera, expected: Camera) => {
    expect(actual.x).toBeCloseTo(expected.x, 6)
    expect(actual.y).toBeCloseTo(expected.y, 6)
    expect(actual.zoom).toBeCloseTo(expected.zoom, 6)
  }

  it('starts where the camera is and lands exactly on the target', () => {
    const flight = planFlight(HOME, egypt, desktop)
    expectCamera(flight.at(0), HOME)
    expect(flight.at(1)).toEqual(egypt)
    expectCamera(flight.at(1 - 1e-9), egypt) // no visible jump on the last frame
  })

  it('pulls back to show the world on a long trip between two close-ups', () => {
    const japan: Camera = { x: 1380, y: -370, zoom: 5 }
    expect(planFlight(egypt, japan, desktop).at(0.5).zoom).toBeLessThan(2.5)
  })

  it('crosses the 180° line the short way', () => {
    const alaska: Camera = { x: -1600, y: -640, zoom: 3 }
    const russia: Camera = { x: 1700, y: -640, zoom: 3 }
    expect(planFlight(alaska, russia, desktop).at(0.5).x).toBeCloseTo(-1750, 6)
  })

  it('handles a pure zoom, with nowhere to pan', () => {
    const closer: Camera = { ...HOME, zoom: 4 }
    const flight = planFlight(HOME, closer, desktop)
    expect(flight.length).toBeGreaterThan(0)
    expectCamera(flight.at(0.5), { ...HOME, zoom: 2 }) // halfway from 1× to 4× feels like 2×, not 2.5×
  })

  it('takes longer for farther places', () => {
    const near = planFlight(egypt, { ...egypt, x: egypt.x + 100 }, desktop)
    const far = planFlight(egypt, { ...egypt, x: egypt.x + 1200 }, desktop)
    expect(far.length).toBeGreaterThan(near.length)
  })
})

describe('pullBack', () => {
  it('rises to the widest view over the same place', () => {
    const japan: Camera = { x: 1380, y: -200, zoom: 6 }
    expect(pullBack(japan, desktop)).toEqual({ x: 1380, y: -200, zoom: MIN_ZOOM })
  })

  it.each(Object.entries(screens))('never ends past the poles on %s', (_, screen) => {
    const greenland: Camera = { x: -400, y: -750, zoom: 3 }
    const top = screenToWorld(pullBack(greenland, screen), { x: 0, y: 0 }, screen).y
    expect(top).toBeGreaterThanOrEqual(-900 - 1e-9)
  })

  it('only ever zooms out on the way', () => {
    const japan: Camera = { x: 1380, y: -370, zoom: 6 }
    const flight = planFlight(japan, pullBack(japan, desktop), desktop)
    const zooms = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => flight.at(t).zoom)
    expect(zooms).toEqual([...zooms].sort((a, b) => b - a))
  })
})
