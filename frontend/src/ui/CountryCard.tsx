import { useEffect } from 'react'
import type { Anthem } from '../audio/anthems'
import { formatArea } from '../lib/interaction'
import type { Country } from '../types/country'
import './CountryCard.css'

interface Props {
  country: Country
  anthem?: Anthem
  anthemPlaying: boolean
  onToggleAnthem: () => void
  onClose: () => void
}

export function CountryCard({ country, anthem, anthemPlaying, onToggleAnthem, onClose }: Props) {
  // The card listens for Escape only while it exists, so the key does nothing when there's no card.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const facts: [string, string][] = [
    ['Capital', country.capital],
    ['Area', formatArea(country.area)],
    ['Languages', country.languages],
  ]

  return (
    // key: a new country remounts the card, so the "appear" animation plays again.
    <article key={country.id} className="country-card panel" aria-labelledby="country-name">
      <button className="card-close" onClick={onClose} aria-label="Close details">
        ×
      </button>
      <small className="card-region">{country.region}</small>
      <h2 id="country-name">{country.name}</h2>
      {anthem && (
        <button
          className="card-anthem"
          onClick={onToggleAnthem}
          aria-label={`${anthemPlaying ? 'Stop' : 'Play'} the anthem, ${anthem.title}`}
          title={`Music by ${anthem.composer}. Played by the United States Navy Band.`}
        >
          <span aria-hidden="true">{anthemPlaying ? '■' : '♪'}</span>
          {anthem.title}
        </button>
      )}
      <dl>
        {facts
          .filter(([, value]) => value) // some places have no capital; skip the row rather than show a blank
          .map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
    </article>
  )
}
