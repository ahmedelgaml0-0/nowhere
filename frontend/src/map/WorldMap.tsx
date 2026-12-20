import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { WORLD_WIDTH, type Point } from '../lib/camera'
import type { Country } from '../types/country'
import { CountryPaths } from './CountryPaths'
import type { CameraController } from './useCamera'
import './WorldMap.css'

interface Props {
  countries: Country[]
  camera: CameraController
}

const ZOOM_STEP = 1.5
const KEY_PAN = 90 // pixels per arrow press

const localPoint = (e: { clientX: number; clientY: number }, el: Element): Point => {
  const rect = el.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

export function WorldMap({ countries, camera }: Props) {
  const pointers = useRef(new Map<number, Point>()) // every finger or mouse currently pressed

  // React's onWheel is passive, so preventDefault would be ignored and the page would scroll or zoom.
  useEffect(() => {
    const svg = camera.svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const speed = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 0.04 : 0.0016 // some mice report lines, not pixels
      camera.zoomAt(Math.exp(-e.deltaY * speed), localPoint(e, svg))
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [camera])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Leave browser shortcuts (Ctrl +) and text fields alone.
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return
      const pan: Record<string, [number, number]> = {
        ArrowLeft: [-KEY_PAN, 0],
        ArrowRight: [KEY_PAN, 0],
        ArrowUp: [0, -KEY_PAN],
        ArrowDown: [0, KEY_PAN],
      }
      if (pan[e.key]) {
        e.preventDefault()
        camera.nudge(...pan[e.key])
      } else if (e.key === '+' || e.key === '=') camera.zoomBy(ZOOM_STEP)
      else if (e.key === '-' || e.key === '_') camera.zoomBy(1 / ZOOM_STEP)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [camera])

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId) // keep receiving moves even if the pointer leaves the map
    pointers.current.set(e.pointerId, localPoint(e, e.currentTarget))
    camera.stop()
  }

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const previous = pointers.current.get(e.pointerId)
    if (!previous) return // just hovering, not pressed
    const next = localPoint(e, e.currentTarget)
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1]

    if (other) {
      // Pinch: zoom by how far the fingers spread, around the point between them.
      const before = midpoint(previous, other)
      const after = midpoint(next, other)
      camera.panBy(after.x - before.x, after.y - before.y)
      camera.zoomAt(distance(next, other) / Math.max(1, distance(previous, other)), after)
    } else {
      camera.panBy(next.x - previous.x, next.y - previous.y)
    }
    pointers.current.set(e.pointerId, next)
  }

  const onPointerEnd = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId)
  }

  return (
    <svg
      ref={camera.svgRef}
      className="world-map"
      tabIndex={0}
      role="region"
      aria-roledescription="map"
      aria-label="World map. Drag or use the arrow keys to pan. Scroll, pinch, or press plus and minus to zoom."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      {/* The camera owns this group's transform; React never sets it, so the two can't fight. */}
      <g ref={camera.groupRef}>
        <g id="world">
          <CountryPaths countries={countries} />
        </g>
        {/* Copies one world-width either side, so the 180° seam never shows while wrapping. */}
        <use href="#world" x={-WORLD_WIDTH} />
        <use href="#world" x={WORLD_WIDTH} />
      </g>
    </svg>
  )
}
