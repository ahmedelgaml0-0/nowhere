import { useEffect, useState } from 'react'
import { getCountries } from './data/getCountries'
import { WorldMap } from './map/WorldMap'
import type { Country } from './types/country'

export default function App() {
  const [countries, setCountries] = useState<Country[]>([])
  const [error, setError] = useState(false)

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

  return (
    <main>
      <WorldMap countries={countries} />
      {error && <p className="status">Map unavailable. Reload to retry.</p>}
    </main>
  )
}
