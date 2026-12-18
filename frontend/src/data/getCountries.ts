import type { Country } from '../types/country'

// The one place the app gets its data from — swap this for an API call later and nothing else changes.
export async function getCountries(signal?: AbortSignal): Promise<Country[]> {
  const res = await fetch('/data/countries.json', { signal })
  if (!res.ok) throw new Error(`Failed to load countries (${res.status})`)
  return res.json()
}
