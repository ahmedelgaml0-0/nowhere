import type { Box } from '../types/country'
import { WORLD_WIDTH } from './camera'

export const LIGHTS = ['night', 'dawn', 'day', 'dusk'] as const
export type Light = (typeof LIGHTS)[number]

// How each light leans while it spreads: above 0 the top is ahead, below 0 the bottom, 0 is straight.
export const LEAN: Record<Light, number> = { night: 0.2, dawn: -0.2, day: 0, dusk: 0.12 }

// Every trip round the world is a part of its own, numbered from 0, where the visit starts: 1 is the next one east, −1 west.
export interface Part {
  light: Light // its own light
  before: Light // what it looked like when the visitor arrived
  heading: 1 | -1 // the way the visitor was going, so the way the light goes: 1 east, −1 west
  covered: number // how far the light has got: 0 is the line it starts from, 1 the other end of the part
  screen: number // height of the view on arrival, so the front's waves fit it
}

// What the visitor sees, in map units that keep counting from one part into the next.
export interface View {
  left: number
  right: number
  height: number
}

const SCREENS_PER_SECOND = 1 / 7 // a slow walk across the screen, at any zoom
const ENTERED = 0.3 // share of the screen the new part fills before its light sets off, so there's room to watch it

export const partAt = (x: number) => Math.floor(x / WORLD_WIDTH + 0.5)
const westEnd = (n: number) => (n - 0.5) * WORLD_WIDTH

export function lightOf(n: number): Light {
  return LIGHTS[((n % LIGHTS.length) + LIGHTS.length) % LIGHTS.length]
}

export function shareOf(n: number, { left, right }: View): number {
  const from = Math.max(left, westEnd(n))
  const to = Math.min(right, westEnd(n + 1))
  return Math.max(0, to - from) / (right - left)
}

export const hasEntered = (n: number, view: View) => shareOf(n, view) >= ENTERED

// A leaning front has further to go, and the last countries need a moment to finish turning.
const fullCover = (light: Light) => 1 + Math.abs(LEAN[light]) + 0.1
export const isCovered = (part: Part) => part.covered >= fullCover(part.light)

// The colours a new part starts with: whatever the part next to it looks like at the line between them.
export function edgeLight(neighbour: Part): Light {
  return isCovered(neighbour) ? neighbour.light : neighbour.before
}

export function advance(part: Part, n: number, view: View, seconds: number): Part {
  const width = view.right - view.left
  const [behind, ahead] =
    part.heading > 0 ? [view.left - westEnd(n), view.right - westEnd(n)] : [westEnd(n + 1) - view.right, westEnd(n + 1) - view.left]
  const full = fullCover(part.light)
  // Just past the screen it waits, so new land is always covered in front of the visitor and never behind their back.
  const waitAt = ahead / WORLD_WIDTH + (full - 1) + 0.15
  const walked = Math.max(part.covered, Math.min(waitAt, part.covered + (seconds * SCREENS_PER_SECOND * width) / WORLD_WIDTH))
  // A fast visitor leaves it behind. Nobody sees that stretch, so it catches up with the edge of the screen.
  const covered = Math.min(full, Math.max(walked, behind / WORLD_WIDTH))
  return covered === part.covered ? part : { ...part, covered }
}

// Where a piece of land is within the part, from 0 to 1, so CSS can tell when the light reaches it.
export function placeOf({ x, y, width, height }: Box): { across: number; down: number } {
  return { across: (x + width / 2) / WORLD_WIDTH + 0.5, down: (y + height / 2) / TALL + 0.5 }
}

const TALL = 1800 // map units from pole to pole

// WorldMap.css repeats this for the countries: how far each height trails the corner that leads.
const trailing = (lean: number, down: number) => Math.max(0, lean * down, lean * (down - 1))

// The front as a line, and the sea it has already covered, as two SVG paths inside the part.
export function coveredSea({ light, heading, covered, screen }: Part): { front: string; sea: string } {
  const start = (-heading * WORLD_WIDTH) / 2
  const step = Math.max(8, screen / 24)
  const points: string[] = []
  for (let y = -TALL / 2 - 60; y <= TALL / 2 + 60; y += step) {
    const gone = (covered - trailing(LEAN[light], y / TALL + 0.5)) * WORLD_WIDTH
    // Straight as it leaves the line, then uneven: two waves drifting opposite ways, as if feeling the way forward.
    const loose = Math.min(1, Math.max(0, gone) / (screen * 0.3))
    const wave = 0.022 * Math.sin((7 * y) / screen + 22 * covered) + 0.014 * Math.sin((17 * y) / screen - 38 * covered)
    const reach = Math.max(0, Math.min(WORLD_WIDTH, gone + wave * loose * screen))
    points.push(`${(start + heading * reach).toFixed(1)} ${y.toFixed(1)}`)
  }
  const [top, bottom] = [points[0].split(' ')[1], points[points.length - 1].split(' ')[1]]
  const front = `M${points.join('L')}`
  return { front, sea: `${front}L${start} ${bottom}L${start} ${top}Z` }
}
