import { useEffect, useState } from 'react'
import { isTyping, opensSearch } from '../lib/keyboard'
import type { Country } from '../types/country'
import { CountryPicker } from './CountryPicker'
import './Search.css'
import { useDialog } from './useDialog'

interface Props {
  countries: Country[]
  onPick: (country: Country) => void
  onChangeHome: () => void
}

// Kept faint on purpose: the map is for wandering, and this is for whoever goes looking.
export function Search({ countries, onPick, onChangeHome }: Props) {
  const [open, setOpen] = useState(false)
  const dialogRef = useDialog(open)
  const close = () => setOpen(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!opensSearch(e) || isTyping(e.target) || document.querySelector('dialog[open]')) return
      e.preventDefault() // don't type the slash into the box, or open Firefox's own quick find
      setOpen(true)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <>
      <button className="search-button" onClick={() => setOpen(true)} aria-label="Search countries" title="Search ( / )">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
      </button>
      <dialog
        ref={dialogRef}
        className="search"
        aria-label="Search countries"
        onCancel={(e) => {
          e.preventDefault() // Escape: let React close it, so state and screen agree
          close()
        }}
        onClick={(e) => e.target === e.currentTarget && close()} // a click on the map around the box
        onKeyDown={(e) => e.stopPropagation()} // the map's own shortcuts listen on window
      >
        {/* Mounted only while open, so every search starts empty. */}
        {open && (
          <div className="search-content">
            <CountryPicker
              quiet
              countries={countries}
              onPick={(country) => {
                close()
                onPick(country)
              }}
            />
            <button
              className="search-home"
              onClick={() => {
                close()
                onChangeHome()
              }}
            >
              Change home country
            </button>
          </div>
        )}
      </dialog>
    </>
  )
}
