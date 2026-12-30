import { createRef, useLayoutEffect, useState } from 'react'
import * as cam from '../lib/camera'
import type { Camera, Point, Viewport } from '../lib/camera'

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

interface Flight {
  seconds: number // known at take-off, so the music can aim for the landing
  arrived: Promise<boolean> // false if a drag, a scroll or another flight interrupts it
}

// A plain object, not React state: the camera moves 60+ times a second and only one SVG attribute changes.
function createCamera() {
  const svgRef = createRef<SVGSVGElement>()
  const groupRef = createRef<SVGGElement>()
  let current: Camera = cam.HOME
  let travelled = 0 // map units east of the start, laps included; `current.x` forgets those
  let frame = 0
  let finish: ((arrived: boolean) => void) | null = null // set only while a flight is in progress
  const listeners = new Set<(scale: number) => void>()

  const viewport = (): Viewport => {
    const rect = svgRef.current?.getBoundingClientRect()
    return { width: rect?.width || innerWidth, height: rect?.height || innerHeight }
  }

  const centre = (): Point => {
    const { width, height } = viewport()
    return { x: width / 2, y: height / 2 }
  }

  const set = (next: Camera) => {
    const vp = viewport()
    const before = current.x
    current = cam.normalize(next, vp)
    travelled += cam.wrap(current.x - before) // the short way, so crossing 180° is one small step
    groupRef.current?.setAttribute('transform', cam.toTransform(current, vp))
    const scale = cam.scaleOf(current, vp)
    listeners.forEach((listener) => listener(scale))
  }

  const settle = (arrived: boolean) => {
    const done = finish
    finish = null
    done?.(arrived)
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    settle(false)
  }

  const animate = (duration: number, cameraAt: (t: number) => Camera): Flight => {
    stop()
    const still = prefersReducedMotion()
    const arrived = new Promise<boolean>((resolve) => {
      finish = resolve
      let start: number | null = null
      const step = (now: number) => {
        // Start on the first drawn frame: a tab opened in the background waits instead of missing the flight.
        start ??= now
        const t = still ? 1 : Math.min(1, (now - start) / duration)
        set(cameraAt(cam.easeInOut(t)))
        if (t < 1) frame = requestAnimationFrame(step)
        else settle(true)
      }
      frame = requestAnimationFrame(step)
    })
    return { seconds: still ? 0 : duration / 1000, arrived }
  }

  const flyTo = (target: Camera, duration = 750) => {
    const from = current
    return animate(duration, (t) => cam.interpolate(from, target, t))
  }

  // The slow, sweeping version, for moments that deserve it.
  const cinematicTo = (target: Camera) => {
    const flight = cam.planFlight(current, target, viewport())
    return animate(cam.clamp(flight.length * 1500, 2000, 3400), flight.at)
  }

  // The way out, a little quicker than the way in: arriving is the show, leaving shouldn't keep anyone waiting.
  const cinematicOut = (): Flight => {
    if (current.zoom < cam.MIN_ZOOM * 1.05) return { seconds: 0, arrived: Promise.resolve(true) } // already wide
    return animate(1700, cam.planFlight(current, cam.pullBack(current, viewport()), viewport()).at)
  }

  return {
    svgRef,
    groupRef,
    viewport,
    stop,
    flyTo,
    cinematicTo,
    cinematicOut,
    jumpTo: (target: Camera) => {
      stop()
      set(target)
    },
    isFlying: () => finish !== null,
    // Returns the function that unsubscribes, ready to be an effect's cleanup.
    onMove: (listener: (scale: number) => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    get: () => current,
    travelled: () => travelled,
    refresh: () => set(current),
    panBy: (dx: number, dy: number) => {
      stop()
      set(cam.panBy(current, dx, dy, viewport()))
    },
    zoomAt: (factor: number, point: Point) => {
      stop()
      set(cam.zoomAt(current, factor, point, viewport()))
    },
    // Moves the view by screen pixels with a short glide: +dx looks east.
    nudge: (dx: number, dy: number) => flyTo(cam.panBy(current, -dx, -dy, viewport()), 160),
    zoomBy: (factor: number) => flyTo(cam.zoomAt(current, factor, centre(), viewport()), 250),
    reset: () => flyTo(cam.HOME),
  }
}

export type CameraController = ReturnType<typeof createCamera>

export function useCamera(): CameraController {
  // useState with an initialiser creates the camera exactly once per component lifetime.
  const [camera] = useState(createCamera)

  useLayoutEffect(() => {
    camera.refresh() // place the map before the first paint, so it never flashes at the wrong spot
    const svg = camera.svgRef.current
    if (!svg) return
    const observer = new ResizeObserver(() => camera.refresh()) // re-clamp when the screen changes size
    observer.observe(svg)
    return () => {
      observer.disconnect()
      camera.stop()
    }
  }, [camera])

  return camera
}
