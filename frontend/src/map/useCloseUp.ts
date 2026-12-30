import { useEffect, useState } from 'react'
import { clamp } from '../lib/camera'
import type { CameraController } from './useCamera'

const CLOSE_UP = 2 // screen pixels per map unit: from here on, the simplified shapes would start to look simplified
const SETTLE_MS = 120

// Thin from far away, where Europe would turn into a white tangle; stronger up close.
const borderWidth = (scale: number) => clamp(0.45 + 0.19 * scale, 0.55, 0.95).toFixed(2)

// True once the camera is resting close to the ground, which is when the detailed shapes are worth drawing.
export function useCloseUp(camera: CameraController): boolean {
  const [closeUp, setCloseUp] = useState(false)

  useEffect(() => {
    let timer = 0
    const unsubscribe = camera.onMove((scale) => {
      // A CSS variable, because the wrap-around copies of the world inherit it too.
      camera.groupRef.current?.style.setProperty('--border-width', borderWidth(scale))
      clearTimeout(timer)
      // Sharper screens, like most phones, give the simple shapes away sooner.
      if (scale * Math.sqrt(devicePixelRatio) < CLOSE_UP) setCloseUp(false)
      // Swapping every shape takes a moment, so it waits until the camera is still and no one can feel it.
      else timer = window.setTimeout(() => setCloseUp(true), SETTLE_MS)
    })
    camera.refresh() // report where the camera already is
    return () => {
      unsubscribe()
      clearTimeout(timer)
    }
  }, [camera])

  return closeUp
}
