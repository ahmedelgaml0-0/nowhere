import { useLayoutEffect } from 'react'
import { HOME, scaleOf } from '../lib/camera'
import {
  LEAN, advance, coveredSea, edgeLight, hasEntered, isCovered, lightOf, partAt, shareOf,
  type Light, type Part, type View,
} from '../lib/daylight'
import { prefersReducedMotion, type CameraController } from './useCamera'

const COLOURS = ['sea', 'land-0', 'land-1', 'land-2', 'land-3', 'hover', 'border', 'grid']

// Enter a new part of the endless map and its own light spreads over it, the way you're going. Every other part stays as it is.
export function useDaylight(camera: CameraController) {
  useLayoutEffect(() => {
    // The map on screen is three copies side by side: west, middle, east. Each one shows whichever part is there.
    const copies = [...(camera.groupRef.current?.querySelectorAll<SVGGElement>('.part') ?? [])]
    const worn = copies.map(() => '') // the colours each copy has on, to skip repainting the same ones
    const parts = new Map<number, Part>([[0, { light: lightOf(0), before: lightOf(0), heading: 1, covered: 2, screen: 1 }]])
    let middle = NaN // the part in the centre of the screen
    let frame = 0
    let last: number | null = null // time of the previous frame, while something is spreading

    const view = (): View => {
      const { width, height } = camera.viewport()
      const scale = scaleOf(camera.get(), camera.viewport())
      const centre = HOME.x + camera.travelled()
      return { left: centre - width / scale / 2, right: centre + width / scale / 2, height: height / scale }
    }

    const enter = (n: number, screen: number) => {
      const heading = parts.has(n - 1) ? 1 : -1
      const neighbour = parts.get(n - heading)
      const light = lightOf(n)
      const before = neighbour ? edgeLight(neighbour) : lightOf(n - heading)
      parts.set(n, { light, before, heading, covered: prefersReducedMotion() ? 2 : 0, screen })
    }

    const paint = (copy: SVGGElement, side: 'from' | 'to', light: Light) =>
      COLOURS.forEach((colour) => copy.style.setProperty(`--${side}-${colour}`, `var(--${light}-${colour})`))

    const dress = (copy: SVGGElement, i: number, n: number) => {
      const part = parts.get(n)
      const spreading = part && !isCovered(part)
      const beside = parts.get(n - 1) ?? parts.get(n + 1)
      const light = part ? part.light : beside ? edgeLight(beside) : lightOf(n)
      const outfit = spreading ? `${part.before} ${light} ${part.heading}` : light
      if (outfit !== worn[i]) {
        worn[i] = outfit
        paint(copy, 'from', spreading ? part.before : light)
        paint(copy, 'to', light)
        copy.style.setProperty('--heading', String(part?.heading ?? 1))
        copy.style.setProperty('--lean', String(LEAN[light]))
      }
      // In small steps nobody can see, because each one recolours over 200 countries. The sea's edge moves every frame.
      copy.style.setProperty('--covered', spreading ? (Math.round(part.covered * 300) / 300).toFixed(3) : '0')
      const { sea, front } = spreading ? coveredSea(part) : { sea: '', front: '' }
      copy.querySelector('.covered-sea')?.setAttribute('d', sea)
      copy.querySelector('.front')?.setAttribute('d', front)
    }

    const dressAll = () => copies.forEach((copy, i) => dress(copy, i, middle + i - 1))

    const step = (now: number) => {
      const seen = view()
      const seconds = last === null ? 1 / 60 : Math.min(0.1, (now - last) / 1000) // back from another tab, don't leap ahead
      last = now
      let moving = false
      for (const [n, part] of parts) {
        if (isCovered(part)) continue
        const next = advance(part, n, seen, seconds)
        if (next === part) continue
        moving = true
        parts.set(n, next)
        // Reaching the far line with the next part already in view: carry straight on into it.
        const beyond = n + part.heading
        if (isCovered(next) && !parts.has(beyond) && shareOf(beyond, seen) > 0) enter(beyond, seen.height)
      }
      dressAll()
      frame = moving ? requestAnimationFrame(step) : 0
      if (!moving) last = null
    }

    const look = () => {
      const seen = view()
      const centre = partAt((seen.left + seen.right) / 2)
      const entered = [centre, centre - 1, centre + 1].filter((n) => !parts.has(n) && hasEntered(n, seen))
      entered.forEach((n) => enter(n, seen.height))
      if (centre !== middle || entered.length) {
        middle = centre
        dressAll()
      }
      if (!frame && [...parts.values()].some((part) => !isCovered(part))) frame = requestAnimationFrame(step)
    }

    look()
    const unsubscribe = camera.onMove(look)
    return () => {
      unsubscribe()
      cancelAnimationFrame(frame)
    }
  }, [camera])
}
