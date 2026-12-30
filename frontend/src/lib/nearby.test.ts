import { describe, expect, it } from 'vitest'
import data from '../../public/data/countries.json?raw'
import type { Country } from '../types/country'
import { countryOfTimeZone, nearbyCountries } from './nearby'

// The real data, because the point is that real neighbours come out.
const countries: Country[] = JSON.parse(data).countries
const near = (zone: string) => nearbyCountries(countries, zone).map((c) => c.id)

describe('countryOfTimeZone', () => {
  it('maps a time zone to its country', () => {
    expect(countryOfTimeZone('Africa/Cairo')).toBe('EG')
    expect(countryOfTimeZone('America/New_York')).toBe('US')
  })

  it('knows the old names some browsers still report', () => {
    expect(countryOfTimeZone('Asia/Calcutta')).toBe('IN')
    expect(countryOfTimeZone('Europe/Kiev')).toBe('UA')
  })

  it('gives up on zones that belong to no country', () => {
    expect(countryOfTimeZone('UTC')).toBeUndefined()
    expect(countryOfTimeZone('')).toBeUndefined()
  })
})

describe('nearbyCountries', () => {
  it('always includes the likely country, among six', () => {
    for (const [zone, id] of [
      ['Africa/Cairo', 'EG'],
      ['Europe/Berlin', 'DE'],
      ['Asia/Tokyo', 'JP'],
      ['America/New_York', 'US'],
      ['Asia/Singapore', 'SG'],
      ['Pacific/Auckland', 'NZ'],
    ]) {
      expect(near(zone)).toHaveLength(6)
      expect(near(zone)).toContain(id)
    }
  })

  it('surrounds it with real neighbours', () => {
    expect(near('Africa/Cairo')).toEqual(expect.arrayContaining(['LY', 'SD']))
    expect(near('America/New_York')).toEqual(expect.arrayContaining(['CA', 'MX']))
    expect(near('America/New_York')).not.toContain('NL') // its box once stretched to its Caribbean islands
  })

  it('is alphabetical, so the guess is not singled out', () => {
    const names = nearbyCountries(countries, 'Africa/Cairo').map((c) => c.name)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')))
  })

  it('returns nothing when the time zone gives no clue', () => {
    expect(near('UTC')).toEqual([])
  })
})
