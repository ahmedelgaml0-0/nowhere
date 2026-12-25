import type { Country } from '../types/country'

// What people actually type, when it isn't the name or code in the data.
const NICKNAMES: Record<string, string> = {
  usa: 'US',
  america: 'US',
  uk: 'GB',
  britain: 'GB',
  england: 'GB',
  scotland: 'GB',
  wales: 'GB',
  uae: 'AE',
  emirates: 'AE',
  turkey: 'TR',
  holland: 'NL',
  burma: 'MM',
  'czech republic': 'CZ',
  drc: 'CD',
  "cote d'ivoire": 'CI',
  swaziland: 'SZ',
  'cabo verde': 'CV',
}

// Lowercase without accents, so "curacao" finds Curaçao and "turkiye" finds Türkiye.
const simplify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

// Lower is better; null means no match.
function rank(country: Country, query: string): number | null {
  const name = simplify(country.name)
  if (name === query || NICKNAMES[query] === country.id) return 0
  if (name.startsWith(query)) return 1
  if (country.id.toLowerCase() === query) return 2
  if (name.includes(` ${query}`)) return 3 // start of a later word: "korea" → South Korea
  if (simplify(country.capital).startsWith(query)) return 4
  // Too many accidental hits for one or two letters ("an" is inside half the world).
  if (query.length > 2 && name.includes(query)) return 5
  return null
}

// Best matches first, then alphabetical. An empty query returns every country.
export function searchCountries(countries: Country[], text: string): Country[] {
  const query = simplify(text)
  return countries
    .map((country) => ({ country, score: query ? rank(country, query) : 0 }))
    .filter((match): match is { country: Country; score: number } => match.score !== null)
    .sort((a, b) => a.score - b.score || a.country.name.localeCompare(b.country.name, 'en'))
    .map((match) => match.country)
}
