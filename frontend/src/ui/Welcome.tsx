import { useEffect } from 'react'
import type { Country } from '../types/country'
import { CountryPicker } from './CountryPicker'
import { Logo } from './Logo'
import { useDialog } from './useDialog'
import './Welcome.css'

interface Props {
  open: boolean
  countries: Country[]
  onPick: (country: Country) => void
  onSkip: () => void
}

export function Welcome({ open, countries, onPick, onSkip }: Props) {
  const dialogRef = useDialog(open)

  // On touch screens a focused text box would throw the keyboard over the welcome.
  useEffect(() => {
    if (open && !matchMedia('(hover: hover)').matches) dialogRef.current?.focus()
  }, [open, dialogRef])

  return (
    <dialog
      ref={dialogRef}
      className="welcome"
      tabIndex={-1}
      aria-labelledby="welcome-title"
      onCancel={(e) => {
        e.preventDefault() // Escape: let React close it, so state and screen agree
        onSkip()
      }}
      onKeyDown={(e) => e.stopPropagation()} // the map's own shortcuts listen on window
    >
      <div className="welcome-content">
        <Logo />
        <h1 id="welcome-title">Welcome to Nowhere</h1>
        <p>Every journey starts somewhere. Where’s yours?</p>
        <CountryPicker countries={countries} onPick={onPick} />
        <button className="welcome-skip" onClick={onSkip}>
          Just let me wander
        </button>
        <small>Best with sound. Your choice stays in this browser.</small>
      </div>
    </dialog>
  )
}
