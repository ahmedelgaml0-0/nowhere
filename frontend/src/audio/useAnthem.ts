import { useEffect, useState } from 'react'
import { loadMuted, saveMuted } from '../lib/soundChoice'
import { ANTHEMS } from './anthems'
import { createAnthemPlayer } from './createAnthemPlayer'

export function useAnthem() {
  const [playing, setPlaying] = useState<string | null>(null)
  const [muted, setMutedState] = useState(loadMuted)
  const [missing, setMissing] = useState<string[]>([])
  // The player keeps its own copy of `muted`, so callbacks that use it never change identity.
  const [player] = useState(() =>
    createAnthemPlayer(
      { onChange: setPlaying, onMissing: (id) => setMissing((ids) => [...ids, id]) },
      loadMuted(),
    ),
  )

  // Nobody wants an anthem coming from a tab they've left.
  useEffect(() => {
    const onHide = () => document.hidden && player.stop(0.3)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      player.stop(0)
    }
  }, [player])

  const setMuted = (next: boolean) => {
    saveMuted(next)
    setMutedState(next)
    player.setMuted(next)
  }

  return {
    player,
    playing,
    muted,
    setMuted,
    anthemOf: (id: string) => (missing.includes(id) ? undefined : ANTHEMS[id]),
  }
}
