const KEY = 'nowhere:home'

// undefined: never asked. null: chose to skip. Otherwise a country id like "EG".
export type HomeChoice = string | null | undefined

// Stored only in this browser. Private windows can block storage, so every access is guarded.
export function loadHome(): HomeChoice {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === null) return undefined
    return saved || null
  } catch {
    return undefined
  }
}

export function saveHome(id: string | null): void {
  try {
    localStorage.setItem(KEY, id ?? '')
  } catch {
    // Can't remember it, so they'll simply be asked again next time.
  }
}
