import { createRef, useLayoutEffect, useState } from 'react'
import * as cam from '../lib/camera'
import type { Camera, Point, Viewport } from '../lib/camera'

const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// A plain object, not React state: the camera moves 60+ times a second and only one SVG attribute changes.
function createCamera() {
  const svgRef = createRef<SVGSVGElement>()
  const groupRef = createRef<SVGGElement>()
  let current: Camera = cam.HOME
  let frame = 0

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
    current = cam.normalize(next, vp)
    groupRef.current?.setAttribute('transform', cam.toTransform(current, vp))
  }

  const stop = () => cancelAnimationFrame(frame)

  const flyTo = (target: Camera, duration = 750) => {
    stop()
    const from = current
    const start = performance.now()
    const step = (now: number) => {
      const t = prefersReducedMotion() ? 1 : Math.min(1, (now - start) / duration)
      set(cam.interpolate(from, target, cam.easeInOut(t)))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  return {
    svgRef,
    groupRef,
    viewport,
    stop,
    flyTo,
    get: () => current,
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
