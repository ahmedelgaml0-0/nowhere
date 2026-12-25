import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import { nearbyCountries } from '../lib/nearby'
import { searchCountries } from '../lib/search'
import type { Country } from '../types/country'
import './CountryPicker.css'

interface Props {
  countries: Country[]
  onPick: (country: Country) => void
  quiet?: boolean // show nothing but the text box until something is typed
}

// Focus stays in the text box while the arrow keys move a highlight through the list (the ARIA "combobox" pattern).
export function CountryPicker({ countries, onPick, quiet = false }: Props) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(-1) // -1: nothing highlighted, so Enter can't pick by accident
  const listId = useId()
  // Read here and used here: the time zone only orders this list, and never leaves the page.
  const nearby = useMemo(
    () => nearbyCountries(countries, Intl.DateTimeFormat().resolvedOptions().timeZone),
    [countries],
  )
  const typed = query.trim() !== ''
  const matches = useMemo(
    () => (quiet && !typed ? [] : searchCountries(countries, query)),
    [countries, query, quiet, typed],
  )
  const suggested = quiet || typed ? [] : nearby // typing means they know what they want
  const results = [...suggested, ...matches] // one list for the arrow keys, two groups on screen
  const optionId = (index: number) => `${listId}-${index}`

  const moveTo = (index: number) => {
    setActive(index)
    document.getElementById(optionId(index))?.scrollIntoView({ block: 'nearest' })
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (!results.length) return
    if (e.key === 'ArrowDown') moveTo((active + 1) % results.length)
    else if (e.key === 'ArrowUp') moveTo(active <= 0 ? results.length - 1 : active - 1)
    else if (e.key === 'Enter' && results[active]) onPick(results[active])
    else return
    e.preventDefault() // otherwise the arrows would also move the text cursor
  }

  const options = (group: Country[], offset: number) =>
    group.map((country, i) => (
      <li
        key={country.id}
        id={optionId(offset + i)}
        role="option"
        aria-selected={offset + i === active}
        onPointerDown={(e) => e.pointerType === 'mouse' && e.preventDefault()} // keep focus in the text box
        onClick={() => onPick(country)}
      >
        {country.name}
      </li>
    ))

  return (
    <div className={quiet ? 'picker panel is-quiet' : 'picker panel'}>
      <input
        type="text"
        role="combobox"
        aria-label={quiet ? 'Search countries' : 'Search for your country'}
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={quiet ? 'Looking for somewhere?' : 'Type your country'}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(e.target.value.trim() ? 0 : -1) // while typing, Enter takes the best match
          document.getElementById(listId)?.scrollTo({ top: 0 })
        }}
        onKeyDown={onKeyDown}
      />
      <div id={listId} className="picker-list" role="listbox" aria-label="Countries" hidden={!results.length}>
        {suggested.length > 0 && (
          <>
            <ul role="group" aria-labelledby={`${listId}-near`}>
              <li id={`${listId}-near`} className="picker-heading" role="presentation">
                Around your time zone
              </li>
              {options(suggested, 0)}
            </ul>
            <div className="picker-heading" aria-hidden="true">
              All countries
            </div>
          </>
        )}
        <ul role="group" aria-label="All countries">
          {options(matches, suggested.length)}
        </ul>
      </div>
      {!results.length && (typed || !quiet) && (
        <p className="picker-empty" role="status">
          {countries.length ? 'No country by that name.' : 'Unfolding the map…'}
        </p>
      )}
    </div>
  )
}
