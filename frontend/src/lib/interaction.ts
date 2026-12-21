// Pure helpers for pointer interaction and display — no DOM, so they're unit tested.
import type { Point, Viewport } from './camera'
import type { Box } from '../types/country'

// Fingers and mice wobble; anything shorter than this between press and release is a click, not a drag.
export const CLICK_TOLERANCE = 5

export function isClick(start: Point, end: Point): boolean {
  return Math.hypot(end.x - start.x, end.y - start.y) < CLICK_TOLERANCE
}

// Cheap rectangle check that rules out almost every country before the expensive shape test.
export function boxContains(box: Box, p: Point): boolean {
  return p.x >= box.x && p.x <= box.x + box.width && p.y >= box.y && p.y <= box.y + box.height
}

interface Size {
  width: number
  height: number
}

const OFFSET = { x: 16, y: 18 } // sit below-right of the cursor so it never covers what you're pointing at
const EDGE = 10

// Keeps the tooltip fully on screen: it slides inwards instead of spilling past the right or bottom edge.
export function tooltipPosition(cursor: Point, size: Size, viewport: Viewport): Point {
  return {
    x: Math.max(EDGE, Math.min(cursor.x + OFFSET.x, viewport.width - size.width - EDGE)),
    y: Math.max(EDGE, Math.min(cursor.y + OFFSET.y, viewport.height - size.height - EDGE)),
  }
}

const areaFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

export const formatArea = (km2: number) => `${areaFormat.format(km2)} km²`
