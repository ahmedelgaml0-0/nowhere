const KEY = 'nowhere:muted'

// Stored only in this browser. Private windows can block storage, so every access is guarded.
export function loadMuted(): boolean {
  try {
    return localStorage.getItem(KEY) === 'yes'
  } catch {
    return false
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(KEY, muted ? 'yes' : 'no')
  } catch {
    // Can't remember it; the choice still holds until the page closes.
  }
}
