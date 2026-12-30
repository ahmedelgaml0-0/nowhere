import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useAnthem } from './audio/useAnthem'
import { getDetailedShapes, getWorld } from './data/getWorld'
import { cameraForBox, type Point } from './lib/camera'
import { loadHome, saveHome } from './lib/homeCountry'
import { tooltipPosition } from './lib/interaction'
import { WorldMap } from './map/WorldMap'
import { useCamera } from './map/useCamera'
import { useIntro } from './map/useIntro'
import type { Country, DetailedShapes, World } from './types/country'
import { Brand } from './ui/Brand'
import { CountryCard } from './ui/CountryCard'
import { HoverTip } from './ui/HoverTip'
import { Search } from './ui/Search'
import { SoundToggle } from './ui/SoundToggle'
import { Welcome } from './ui/Welcome'

const EMPTY_WORLD: World = { countries: [], borders: '' }

export default function App() {
  const [world, setWorld] = useState(EMPTY_WORLD)
  const [detail, setDetail] = useState<DetailedShapes | null>(null)
  const { countries } = world
  const [error, setError] = useState(false)
  const [hovered, setHovered] = useState<Country | null>(null)
  const [selected, setSelected] = useState<Country | null>(null)
  // Mid-flight the country stays lit without its card: arriving, the card waits for landing; leaving, the light fades.
  const [journey, setJourney] = useState<'arriving' | 'leaving' | null>(null)
  const [initialHome] = useState(loadHome)
  const [welcoming, setWelcoming] = useState(initialHome === undefined)
  const [welcomeCount, setWelcomeCount] = useState(0) // a new key each time, so reopening starts fresh
  const trip = useRef(0)
  const tipRef = useRef<HTMLDivElement>(null)
  const tipPoint = useRef<Point | null>(null)
  // Lives in App, not WorldMap: buttons, search and "Get me lost" will all need to move the camera.
  const camera = useCamera()
  const { player, playing, muted, setMuted, anthemOf } = useAnthem()

  useEffect(() => {
    // Abort on unmount so a late response can't update a component that's gone.
    const controller = new AbortController()
    getWorld(controller.signal)
      .then((world) => {
        setWorld(world)
        // Fetched second so the first view isn't kept waiting. Without it, the map just stays a little simpler.
        getDetailedShapes(controller.signal).then(setDetail).catch(() => {})
      })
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

  // Left click or tap: open the country's card.
  const handleSelect = useCallback(
    (country: Country | null) => {
      setHovered(null)
      setJourney(null)
      // Clicking the ocean, or the country that's already open, closes the card.
      if (!country || country === selected) {
        setSelected(null)
        player.stop()
        return
      }
      setSelected(country)
      const flight = camera.flyTo(cameraForBox(country.box, camera.viewport()))
      player.play(country.id, flight.seconds)
    },
    [camera, player, selected],
  )

  // Closing the card plays the arrival backwards: pull away over the same place while country and anthem fade.
  const leave = useCallback(async () => {
    const thisTrip = ++trip.current
    setJourney('leaving')
    const flight = camera.cinematicOut()
    player.stop(Math.max(flight.seconds, 0.6))
    await flight.arrived
    if (thisTrip !== trip.current) return // already on the way somewhere else
    setSelected(null)
    setJourney(null)
  }, [camera, player])

  // Light the country up first, then fly to it, so the visitor watches it the whole way down.
  const travelTo = useCallback(
    async (country: Country) => {
      const thisTrip = ++trip.current
      setSelected(country)
      setJourney('arriving')
      const flight = camera.cinematicTo(cameraForBox(country.box, camera.viewport()))
      player.play(country.id, flight.seconds)
      await flight.arrived
      // Landed, or the visitor took over: show the card, unless a newer trip has already started.
      if (thisTrip === trip.current) setJourney(null)
    },
    [camera, player],
  )

  // Already there: no flight, card open.
  const openAt = useCallback(
    (country: Country) => {
      camera.jumpTo(cameraForBox(country.box, camera.viewport()))
      setSelected(country)
    },
    [camera],
  )

  useIntro({ countries, homeId: initialHome, flyTo: travelTo, openAt })

  const showWholeWorld = () => {
    setSelected(null)
    player.stop()
    camera.reset()
  }

  // Turning sound on while a country is open plays it, so the button always does something you can hear.
  const toggleSound = () => {
    setMuted(!muted)
    if (muted && selected) player.play(selected.id)
  }

  const toggleAnthem = (country: Country) => {
    if (playing === country.id) {
      player.stop()
      return
    }
    if (muted) setMuted(false) // pressing play is a clear enough answer
    player.play(country.id)
  }

  const handlePickHome = (country: Country) => {
    saveHome(country.id)
    setWelcoming(false)
    travelTo(country)
  }

  const openWelcome = () => {
    setWelcomeCount((n) => n + 1)
    setWelcoming(true)
  }

  const handleSkipWelcome = () => {
    if (loadHome() === undefined) saveHome(null) // reopening the welcome and closing it keeps the earlier choice
    setWelcoming(false)
  }

  // No hover effect on the country that's already selected.
  const hoverTarget = hovered === selected ? null : hovered

  return (
    <main>
      <WorldMap
        world={world}
        detail={detail}
        camera={camera}
        hovered={hoverTarget}
        selected={selected}
        leaving={journey === 'leaving'}
        onHover={handleHover}
        onPrimaryClick={handleSelect}
      />
      <HoverTip ref={tipRef} country={hoverTarget} />
      {/* aria-live: screen readers announce the card when a country is picked. */}
      <div aria-live="polite">
        {selected && !journey && (
          <CountryCard
            country={selected}
            anthem={anthemOf(selected.id)}
            anthemPlaying={playing === selected.id}
            onToggleAnthem={() => toggleAnthem(selected)}
            onClose={leave}
          />
        )}
      </div>
      <Brand onClick={showWholeWorld} />
      {/* Searching is only looking around: it never changes the saved home. */}
      <Search countries={countries} onPick={travelTo} onChangeHome={openWelcome} />
      <SoundToggle muted={muted} playing={playing !== null} onToggle={toggleSound} />
      <Welcome
        key={welcomeCount}
        open={welcoming && !error}
        countries={countries}
        onPick={handlePickHome}
        onSkip={handleSkipWelcome}
      />
      {error && <p className="status">Map unavailable. Reload to retry.</p>}
    </main>
  )
}
