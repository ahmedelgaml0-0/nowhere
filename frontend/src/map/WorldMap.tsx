import { useEffect, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { WORLD_WIDTH, mapPointAt, type Point } from '../lib/camera'
import { LONG_PRESS_MS, boxContains, isClick, isSecondaryPress } from '../lib/interaction'
import { isTyping } from '../lib/keyboard'
import type { Box, Country, DetailedShapes, World } from '../types/country'
import { CountryPaths } from './CountryPaths'
import { useCloseUp } from './useCloseUp'
import { useDaylight } from './useDaylight'
import type { CameraController } from './useCamera'
import './WorldMap.css'

interface Props {
  world: World
  detail: DetailedShapes | null // arrives after the world does, and only matters up close
  camera: CameraController
  hovered: Country | null
  selected: Country | null
  leaving: boolean // the camera is pulling away, so the selected country's light goes out
  onHover: (country: Country | null, point?: Point) => void
  onPrimaryClick: (country: Country | null) => void // left click or tap
  onSecondaryClick?: (country: Country | null) => void // right-click, Ctrl+click or long press
}

const ZOOM_STEP = 1.5
const KEY_PAN = 90 // pixels per arrow press

// A line every 150 map units = every 15° of longitude and latitude, built once.
const GRID_PATH = (() => {
  let d = ''
  for (let x = -1800; x <= 1800; x += 150) d += `M${x} -900V900`
  for (let y = -900; y <= 900; y += 150) d += `M-1800 ${y}H1800`
  return d
})()

const localPoint = (e: { clientX: number; clientY: number }, el: Element): Point => {
  const rect = el.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

interface Gesture {
  start: Point
  moved: boolean // went past the click tolerance, so it's a drag
  multiTouch: boolean // a second finger joined, so it's a pinch
  longPressed: boolean // the long press already fired, so lifting the finger isn't a tap
}

interface HighlightProps {
  country: Country | null
  detail: DetailedShapes | null
  kind: 'hovered' | 'selected' | 'selected leaving'
}

// Drawn on top of the world so its whole outline shows, instead of being half-covered by neighbours' borders.
function Highlight({ country, detail, kind }: HighlightProps) {
  if (!country) return null
  const path = detail?.shapes[country.id] ?? country.path
  return <path key={country.id} className={`highlight ${kind}`} d={path} fillRule="evenodd" />
}

export function WorldMap({ world, detail, camera, hovered, selected, leaving, onHover, onPrimaryClick, onSecondaryClick }: Props) {
  const { countries } = world
  useDaylight(camera)
  const closeUp = useCloseUp(camera)
  const shown = closeUp ? detail : null
  const pointers = useRef(new Map<number, Point>()) // every finger or mouse currently pressed
  const gesture = useRef<Gesture | null>(null)
  const shapes = useRef(new Map<string, { path: SVGPathElement; bounds: Box }>())
  const hoverFrame = useRef(0)
  const lastMouse = useRef<Point | null>(null)
  const longPressTimer = useRef(0)
  const lastPointerType = useRef('mouse')

  // Index the rendered paths by country id, with their true bounds, so hit testing never searches the DOM.
  useEffect(() => {
    const index = new Map<string, { path: SVGPathElement; bounds: Box }>()
    camera.svgRef.current?.querySelectorAll<SVGPathElement>('.countries path').forEach((path) => {
      // getBBox, not country.box: the data box only covers the main landmass (no Alaska, no French Guiana).
      if (path.dataset.id) index.set(path.dataset.id, { path, bounds: path.getBBox() })
    })
    shapes.current = index
  }, [countries, camera, shown])

  // Screen point → country. Works on the wrapped copies too, because the point is folded back first.
  const countryAt = (screen: Point): Country | null => {
    const p = mapPointAt(camera.get(), screen, camera.viewport())
    const domPoint = new DOMPoint(p.x, p.y)
    for (const country of countries) {
      const shape = shapes.current.get(country.id)
      if (shape && boxContains(shape.bounds, p) && shape.path.isPointInFill(domPoint)) return country
    }
    return null
  }

  // React's onWheel is passive, so preventDefault would be ignored and the page would scroll or zoom.
  useEffect(() => {
    const svg = camera.svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      onHover(null) // the map moves under the cursor, so the old hover is stale
      const speed = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 0.04 : 0.0016 // some mice report lines, not pixels
      camera.zoomAt(Math.exp(-e.deltaY * speed), localPoint(e, svg))
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [camera, onHover])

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
        onHover(null)
        camera.nudge(...pan[e.key])
      } else if (e.key === '+' || e.key === '=') camera.zoomBy(ZOOM_STEP)
      else if (e.key === '-' || e.key === '_') camera.zoomBy(1 / ZOOM_STEP)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [camera, onHover])

  useEffect(
    () => () => {
      cancelAnimationFrame(hoverFrame.current)
      clearTimeout(longPressTimer.current)
    },
    [],
  )

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    lastPointerType.current = e.pointerType
    // Right button and Ctrl+click belong to onContextMenu; they must not start a drag or count as a click.
    if (isSecondaryPress(e)) return

    e.currentTarget.setPointerCapture(e.pointerId) // keep receiving moves even if the pointer leaves the map
    const point = localPoint(e, e.currentTarget)
    clearTimeout(longPressTimer.current)
    if (pointers.current.size === 0) {
      gesture.current = { start: point, moved: false, multiTouch: false, longPressed: false }
      // Touch and pen get a long press, their version of a right-click. Without a handler, a slow tap stays a tap.
      if (e.pointerType !== 'mouse' && onSecondaryClick) {
        longPressTimer.current = window.setTimeout(() => {
          const g = gesture.current
          if (!g || g.moved || g.multiTouch) return
          g.longPressed = true
          navigator.vibrate?.(10) // a tiny buzz on Android confirms the press registered
          onSecondaryClick(countryAt(point))
        }, LONG_PRESS_MS)
      }
    } else if (gesture.current) {
      gesture.current.multiTouch = true
    }
    pointers.current.set(e.pointerId, point)
    camera.stop()
    onHover(null)
  }

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const previous = pointers.current.get(e.pointerId)
    const next = localPoint(e, e.currentTarget)

    if (!previous) {
      // Not pressed: hover. Mouse only — on touch there's no hover.
      if (e.pointerType !== 'mouse') return
      lastMouse.current = next
      // Hit testing big shapes isn't free, so do it at most once per frame, not on every event.
      if (!hoverFrame.current) {
        hoverFrame.current = requestAnimationFrame(() => {
          hoverFrame.current = 0
          const point = lastMouse.current
          // Mid-flight the map slides under a still cursor, so hovering would flicker through countries.
          if (point && !camera.isFlying()) onHover(countryAt(point), point)
        })
      }
      return
    }

    const g = gesture.current
    if (g && !g.moved && !isClick(g.start, next)) {
      g.moved = true
      clearTimeout(longPressTimer.current) // pressing then dragging is a pan, not a long press
    }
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

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!pointers.current.delete(e.pointerId)) return
    clearTimeout(longPressTimer.current)
    const g = gesture.current
    if (pointers.current.size > 0 || !g) return // still pinching
    gesture.current = null
    if (g.moved || g.multiTouch || g.longPressed) return // a drag, a pinch, or a long press already handled
    onPrimaryClick(countryAt(localPoint(e, e.currentTarget)))
  }

  const onPointerCancel = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId)
    clearTimeout(longPressTimer.current)
    gesture.current = null // the browser took the gesture away, so never treat it as a click
  }

  const onPointerLeave = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse') {
      lastMouse.current = null
      onHover(null)
    }
  }

  // Fires for right-click, two-finger trackpad click and Ctrl+click on a Mac — one handler covers them all.
  const onContextMenu = (e: ReactMouseEvent<SVGSVGElement>) => {
    if (!onSecondaryClick) return // nothing to offer yet, so leave the browser its own menu
    e.preventDefault()
    if (lastPointerType.current !== 'mouse') return // touch already has our own long-press timer
    onSecondaryClick(countryAt(localPoint(e, e.currentTarget)))
  }

  return (
    <svg
      ref={camera.svgRef}
      className={['world-map', hovered && 'is-over', !countries.length && 'is-loading'].filter(Boolean).join(' ')}
      tabIndex={0}
      role="region"
      aria-roledescription="map"
      aria-label="World map. Drag or use the arrow keys to pan. Scroll, pinch, or press plus and minus to zoom. Click or tap a country for details."
      // A click shouldn't focus the map, or closing search would outline the whole screen.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerLeave}
      onContextMenu={onContextMenu}
    >
      {/* The camera owns this group's transform; React never sets it, so the two can't fight. */}
      <g ref={camera.groupRef}>
        {/* Three copies side by side, so the map never ends. Each has its own colours: see useDaylight. */}
        {[-WORLD_WIDTH, 0, WORLD_WIDTH].map((x) => (
          <g key={x} className="part" transform={`translate(${x})`}>
            {/* 1 unit wider on each side, or a hairline would show between two copies */}
            <rect className="sea" x={-WORLD_WIDTH / 2 - 1} y={-1000} width={WORLD_WIDTH + 2} height={2000} />
            <path className="covered-sea" />
            <path className="front" />
            {x === 0 ? (
              <g id="world">
                <path className="grid" d={GRID_PATH} />
                <CountryPaths world={world} detail={shown} />
                <Highlight country={hovered} detail={shown} kind="hovered" />
                <Highlight country={selected} detail={shown} kind={leaving ? 'selected leaving' : 'selected'} />
              </g>
            ) : (
              <use href="#world" />
            )}
          </g>
        ))}
      </g>
    </svg>
  )
}
