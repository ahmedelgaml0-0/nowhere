import { describe, expect, it } from 'vitest'
import detailedRaw from '../../public/data/countries-detailed.json?raw'
import lightRaw from '../../public/data/countries.json?raw'
import sourceRaw from '../../scripts/map-source.json?raw'
import type { Country, DetailedShapes, World } from '../types/country'

const { countries, borders }: World = JSON.parse(lightRaw)
const detailed: DetailedShapes = JSON.parse(detailedRaw)
const source: Country[] = JSON.parse(sourceRaw)

const pointCount = (path: string) => path.split(',').length - 1

// If one of these fails, run `npm run build:map`: the files the site loads no longer match the source.
describe('map files', () => {
  it('keep every country, tiny ones included', () => {
    expect(countries.map((c) => c.id)).toEqual(source.map((c) => c.id))
    for (const { id, path } of countries) {
      expect(pointCount(path), id).toBeGreaterThan(2)
      expect(pointCount(detailed.shapes[id] ?? ''), id).toBeGreaterThan(2)
    }
  })

  it('know the time zone of every country', () => {
    for (const { id, zone } of countries) {
      expect(zone, id).toBeGreaterThanOrEqual(-12)
      expect(zone, id).toBeLessThanOrEqual(14)
    }
  })

  // The whole world is drawn on every frame while dragging, so this is what keeps the map smooth.
  it('stay light enough to draw the whole world smoothly', () => {
    const total = countries.reduce((sum, c) => sum + pointCount(c.path), pointCount(borders))
    expect(total).toBeLessThan(60_000)
  })

  it('have borders at both levels, with more detail up close', () => {
    expect(pointCount(borders)).toBeGreaterThan(1000)
    expect(pointCount(detailed.borders)).toBeGreaterThan(pointCount(borders))
  })
})
