import timeZones from '../data/timeZones.json'
import type { Box, Country } from '../types/country'
import { wrap } from './camera'

const MIN_AREA = 1000 // km²: keeps tiny islands from crowding out the neighbours people expect

// "Africa/Cairo" → "EG". Every browser shares its time zone, so this needs no permission and no network.
export function countryOfTimeZone(timeZone: string): string | undefined {
  return Object.entries(timeZones).find(([, zones]) => zones.split(' ').includes(timeZone))?.[0]
}

const centre = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

// Empty space between two countries, 0 when their boxes touch. Centre distance settles ties.
function distanceBetween(a: Box, b: Box): number {
  const dx = Math.abs(wrap(centre(a).x - centre(b).x))
  const dy = Math.abs(centre(a).y - centre(b).y)
  const gapX = Math.max(0, dx - (a.width + b.width) / 2)
  const gapY = Math.max(0, dy - (a.height + b.height) / 2)
  return Math.hypot(gapX, gapY) * 10 + Math.hypot(dx, dy)
}

// The visitor's likely country and its closest neighbours, alphabetical so the guess isn't singled out.
export function nearbyCountries(countries: Country[], timeZone: string, count = 6): Country[] {
  const id = countryOfTimeZone(timeZone)
  const likely = countries.find((c) => c.id === id)
  if (!likely) return []
  const neighbours = countries
    .filter((c) => c !== likely && c.area >= MIN_AREA)
    .map((country) => ({ country, distance: distanceBetween(likely.box, country.box) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count - 1)
    .map((n) => n.country)
  return [likely, ...neighbours].sort((a, b) => a.name.localeCompare(b.name, 'en'))
}
