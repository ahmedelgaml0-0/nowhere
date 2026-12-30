import type { DetailedShapes, World } from '../types/country'

async function load<T>(file: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`/data/${file}`, { signal })
  if (!res.ok) throw new Error(`Failed to load ${file} (${res.status})`)
  return res.json()
}

// The one place the app gets its data from — swap these for API calls later and nothing else changes.
// Both files are made by scripts/build-map.mjs.
export const getWorld = (signal?: AbortSignal) => load<World>('countries.json', signal)
export const getDetailedShapes = (signal?: AbortSignal) => load<DetailedShapes>('countries-detailed.json', signal)
