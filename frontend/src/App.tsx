import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getCountries } from './data/getCountries'
import { cameraForBox, type Point } from './lib/camera'
import { tooltipPosition } from './lib/interaction'
import { WorldMap } from './map/WorldMap'
import { useCamera } from './map/useCamera'
import type { Country } from './types/country'
import { CountryCard } from './ui/CountryCard'
import { HoverTip } from './ui/HoverTip'

export default function App() {
  const [countries, setCountries] = useState<Country[]>([])
  const [error, setError] = useState(false)
  const [hovered, setHovered] = useState<Country | null>(null)
  const [selected, setSelected] = useState<Country | null>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const tipPoint = useRef<Point | null>(null)
  // Lives in App, not WorldMap: buttons, search and "Get me lost" will all need to move the camera.
  const camera = useCamera()

  useEffect(() => {
    // Abort on unmount so a late response can't update a component that's gone.
    const controller = new AbortController()
    getCountries(controller.signal)
      .then(setCountries)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(true)
      })
    return () => controller.abort()
  }, [])

  // Position is written straight to the DOM: it changes every frame and React has nothing to re-render.
  const placeTip = useCallback(() => {
    const tip = tipRef.current
    const point = tipPoint.current
    if (!tip || !point) return
    const size = { width: tip.offsetWidth, height: tip.offsetHeight }
    const { x, y } = tooltipPosition(point, size, camera.viewport())
    // `translate`, not `transform`: the appear animation owns transform, and sharing it made the tip slide in from the corner.
    tip.style.translate = `${x}px ${y}px`
  }, [camera])

  // A new name changes the tip's size, so measure again once React has rendered it.
  useLayoutEffect(placeTip, [hovered, placeTip])

  // useCallback keeps these the same function between renders, so effects that depend on them don't re-run.
  const handleHover = useCallback(
    (country: Country | null, point?: Point) => {
      tipPoint.current = point ?? null
      setHovered(country) // same country as before → React skips the re-render
      placeTip()
    },
    [placeTip],
  )

  const handleSelect = useCallback(
    (country: Country | null) => {
      setHovered(null)
      // Clicking the ocean, or the country that's already open, closes the card.
      if (!country || country === selected) {
        setSelected(null)
        return
      }
      setSelected(country)
      camera.flyTo(cameraForBox(country.box, camera.viewport()))
    },
    [camera, selected],
  )

  const closeCard = useCallback(() => setSelected(null), [])

  // No hover effect on the country that's already selected.
  const hoverTarget = hovered === selected ? null : hovered

  return (
    <main>
      <WorldMap
        countries={countries}
        camera={camera}
        hovered={hoverTarget}
        selected={selected}
        onHover={handleHover}
        onSelect={handleSelect}
      />
      <HoverTip ref={tipRef} country={hoverTarget} />
      {/* aria-live: screen readers announce the card when a country is picked. */}
      <div aria-live="polite">{selected && <CountryCard country={selected} onClose={closeCard} />}</div>
      {error && <p className="status">Map unavailable. Reload to retry.</p>}
    </main>
  )
}
