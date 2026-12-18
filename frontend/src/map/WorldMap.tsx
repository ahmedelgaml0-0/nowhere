import type { Country } from '../types/country'
import { CountryPaths } from './CountryPaths'
import './WorldMap.css'

interface Props {
  countries: Country[]
}

// Static for now: the viewBox frames the whole 3600 × 1800 world. The camera replaces this in step 3.
export function WorldMap({ countries }: Props) {
  return (
    <svg
      className="world-map"
      viewBox="-1800 -900 3600 1800"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="World map"
    >
      <CountryPaths countries={countries} />
    </svg>
  )
}
