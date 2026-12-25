import { useEffect, useRef } from 'react'
import type { Country } from '../types/country'

const HOLD_MS = 1100 // let the world finish fading in and register before the camera moves

// Arriving deserves the flight. Reloading, or coming back with the Back button, just wants the page.
const isArrival = () => {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  return !entry || entry.type === 'navigate'
}

interface Options {
  countries: Country[]
  homeId: string | null | undefined
  flyTo: (country: Country) => void
  openAt: (country: Country) => void
}

// Returning visitors skip the welcome: a new visit flies home, a reload is simply already there.
export function useIntro({ countries, homeId, flyTo, openAt }: Options) {
  const skipped = useRef(false)

  // Someone already exploring shouldn't have the map pulled away from them.
  useEffect(() => {
    const skip = () => {
      skipped.current = true
    }
    const events = ['pointerdown', 'wheel', 'keydown'] as const
    events.forEach((type) => window.addEventListener(type, skip, { passive: true }))
    return () => events.forEach((type) => window.removeEventListener(type, skip))
  }, [])

  useEffect(() => {
    const home = countries.find((c) => c.id === homeId)
    if (!home) return
    if (!isArrival()) {
      openAt(home)
      return
    }
    const timer = setTimeout(() => {
      if (!skipped.current) flyTo(home)
    }, HOLD_MS)
    return () => clearTimeout(timer)
  }, [countries, homeId, flyTo, openAt])
}
