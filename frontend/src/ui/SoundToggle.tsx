import './SoundToggle.css'

interface Props {
  muted: boolean
  playing: boolean
  onToggle: () => void
}

export function SoundToggle({ muted, playing, onToggle }: Props) {
  const label = muted ? 'Turn sound on' : 'Turn sound off'
  return (
    <button className={playing ? 'sound-toggle is-playing' : 'sound-toggle'} onClick={onToggle} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" />
        {muted ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />}
      </svg>
    </button>
  )
}
