// Pure camera maths — no React, no DOM — so every rule here can be unit tested.
// Map units: x = longitude × 10, y = −latitude × 10, so the world is 3600 × 1800.
import type { Box } from '../types/country'

export const WORLD_WIDTH = 3600
const HALF_WIDTH = WORLD_WIDTH / 2
const HALF_HEIGHT = 900

export const MIN_ZOOM = 1
export const MAX_ZOOM = 12

// How much of the world fits on screen at zoom 1: ~213° of longitude by ~134° of latitude.
const VISIBLE_WIDTH = 2130
const VISIBLE_HEIGHT = 1340
const MOBILE_MAX_WIDTH = 760

export interface Camera {
  x: number // map point at the centre of the screen
  y: number
  zoom: number
}

export interface Viewport {
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

// 27°E, 17.8°N: Africa, Europe and most of Asia in view.
export const HOME: Camera = { x: 270, y: -178, zoom: 1 }

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

// Keeps x in [-1800, 1800), so panning east forever circles the globe.
export function wrap(x: number): number {
  return ((((x + HALF_WIDTH) % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH) - HALF_WIDTH
}

// Pixels per map unit at zoom 1. Taking the max makes the map fill the screen on any shape.
export function baseScale({ width, height }: Viewport): number {
  const floor = width <= MOBILE_MAX_WIDTH ? 0.54 : 0.45 // small windows still show a readable amount
  return Math.max(width / VISIBLE_WIDTH, height / VISIBLE_HEIGHT, floor)
}

export function scaleOf(camera: Camera, viewport: Viewport): number {
  return baseScale(viewport) * camera.zoom
}

// Keeps both poles at or past the screen edges, so no empty band appears above or below the world.
export function clampY(y: number, scale: number, screenHeight: number): number {
  const limit = Math.max(0, HALF_HEIGHT - screenHeight / (2 * scale))
  return clamp(y, -limit, limit)
}

export function normalize(camera: Camera, viewport: Viewport): Camera {
  const zoom = clamp(camera.zoom, MIN_ZOOM, MAX_ZOOM)
  return {
    x: wrap(camera.x),
    y: clampY(camera.y, baseScale(viewport) * zoom, viewport.height),
    zoom,
  }
}

export function screenToWorld(camera: Camera, point: Point, viewport: Viewport): Point {
  const scale = scaleOf(camera, viewport)
  return {
    x: camera.x + (point.x - viewport.width / 2) / scale,
    y: camera.y + (point.y - viewport.height / 2) / scale,
  }
}

// Same as screenToWorld, but folded back into the real world, so a click on a wrapped copy finds the original country.
export function mapPointAt(camera: Camera, point: Point, viewport: Viewport): Point {
  const p = screenToWorld(camera, point, viewport)
  return { x: wrap(p.x), y: p.y }
}

// Drag semantics: moving the pointer right by dx pulls the map right, so the camera moves left.
export function panBy(camera: Camera, dx: number, dy: number, viewport: Viewport): Camera {
  const scale = scaleOf(camera, viewport)
  return normalize({ ...camera, x: camera.x - dx / scale, y: camera.y - dy / scale }, viewport)
}

// Find the map point under the cursor, change zoom, then move the camera so that point is under the cursor again.
export function zoomAt(camera: Camera, factor: number, point: Point, viewport: Viewport): Camera {
  const zoom = clamp(camera.zoom * factor, MIN_ZOOM, MAX_ZOOM)
  const anchor = screenToWorld(camera, point, viewport)
  const scale = baseScale(viewport) * zoom
  return normalize(
    {
      x: anchor.x - (point.x - viewport.width / 2) / scale,
      y: anchor.y - (point.y - viewport.height / 2) / scale,
      zoom,
    },
    viewport,
  )
}

// Frames a country: centred, filling ~46% of the width or ~42% of the height, whichever is tighter.
export function cameraForBox(box: Box, viewport: Viewport): Camera {
  const mobile = viewport.width <= MOBILE_MAX_WIDTH
  const base = baseScale(viewport)
  const fitWidth = (viewport.width * 0.46) / box.width
  const fitHeight = (viewport.height * (mobile ? 0.32 : 0.42)) / box.height
  const zoom = clamp(Math.min(fitWidth, fitHeight) / base, 1.2, 9) // 1.2 so huge countries still feel "arrived at"
  // On phones the card covers the bottom of the screen, so lift the country a little.
  const lift = mobile && viewport.height > 480 ? Math.min(65, viewport.height * 0.06) : 0
  return {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2 + lift / (zoom * base),
    zoom,
  }
}

// Straight up from here: the widest view, still over the same place rather than back at the starting point.
export function pullBack(camera: Camera, viewport: Viewport): Camera {
  return normalize({ ...camera, zoom: MIN_ZOOM }, viewport)
}

// The one SVG attribute the whole camera boils down to.
export function toTransform(camera: Camera, viewport: Viewport): string {
  const scale = scaleOf(camera, viewport)
  const tx = viewport.width / 2 - camera.x * scale
  const ty = viewport.height / 2 - camera.y * scale
  return `translate(${tx} ${ty}) scale(${scale})`
}

// Slow start, slow end: movement feels physical instead of mechanical.
export const easeInOut = (t: number) => t * t * (3 - 2 * t)

// x takes the short way round, so a flight from Alaska to Russia crosses the Pacific, not the whole world.
export function interpolate(from: Camera, to: Camera, t: number): Camera {
  return {
    x: wrap(from.x + wrap(to.x - from.x) * t),
    y: from.y + (to.y - from.y) * t,
    zoom: from.zoom + (to.zoom - from.zoom) * t,
  }
}

export interface Flight {
  length: number // how long the trip feels, so far-away places can take longer
  at: (t: number) => Camera // t from 0 to 1
}

const ARC = Math.SQRT2 // how far the camera pulls back on long trips; higher = more dramatic

// Pans and zooms as one curve at a steady perceived speed, like a drone shot.
// Formula: van Wijk & Nuij, "Smooth and efficient zooming and panning" (2003).
export function planFlight(from: Camera, to: Camera, viewport: Viewport): Flight {
  const w0 = viewport.width / scaleOf(from, viewport) // how much of the world is visible at each end
  const w1 = viewport.width / scaleOf(to, viewport)
  const dx = wrap(to.x - from.x)
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy)

  const cameraAt = (progress: number, visible: number): Camera => ({
    x: wrap(from.x + dx * progress),
    y: from.y + dy * progress,
    zoom: from.zoom * (w0 / visible),
  })

  // Already there: nothing to pan, so it's a pure zoom (the curve below would divide by zero).
  if (distance < 1e-3) {
    const zoomSpan = Math.log(w1 / w0)
    return {
      length: Math.abs(zoomSpan) / ARC,
      at: (t) => (t >= 1 ? to : cameraAt(t, w0 * Math.exp(zoomSpan * t))),
    }
  }

  const arc2 = ARC * ARC
  const bend = (w: number, sign: 1 | -1) => {
    const b = (w1 * w1 - w0 * w0 + sign * arc2 * arc2 * distance * distance) / (2 * w * arc2 * distance)
    return Math.log(Math.sqrt(b * b + 1) - b)
  }
  const r0 = bend(w0, 1)
  const length = (bend(w1, -1) - r0) / ARC

  return {
    length,
    at: (t) => {
      if (t >= 1) return to // land exactly, free of rounding error
      const r = ARC * length * t + r0
      const travelled = (w0 / arc2) * (Math.cosh(r0) * Math.tanh(r) - Math.sinh(r0))
      return cameraAt(travelled / distance, (w0 * Math.cosh(r0)) / Math.cosh(r))
    },
  }
}
