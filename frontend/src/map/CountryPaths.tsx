import { memo } from 'react'
import type { Country } from '../types/country'

interface Props {
  countries: Country[]
}

// memo: over 200 heavy paths should render once, not every time the parent's state changes.
export const CountryPaths = memo(function CountryPaths({ countries }: Props) {
  return (
    <g className="countries">
      {countries.map((c) => (
        // evenodd: inner rings become holes (e.g. Lesotho cut out of South Africa)
        <path key={c.id} d={c.path} fillRule="evenodd" data-id={c.id} />
      ))}
    </g>
  )
})
