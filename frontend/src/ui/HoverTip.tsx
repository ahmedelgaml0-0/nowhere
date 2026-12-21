import type { Ref } from 'react'
import type { Country } from '../types/country'
import './HoverTip.css'

interface Props {
  country: Country | null
  ref: Ref<HTMLDivElement>
}

// React decides WHAT the tip says; its position is written straight to the DOM by App, 60 times a second.
export function HoverTip({ country, ref }: Props) {
  return (
    <div ref={ref} className="hover-tip panel" hidden={!country} aria-hidden="true">
      {country && (
        <>
          {country.name}
          <span>{[country.region, country.capital].filter(Boolean).join(' · ')}</span>
        </>
      )}
    </div>
  )
}
