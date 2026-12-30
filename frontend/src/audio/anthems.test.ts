import { expect, it } from 'vitest'
import raw from '../../public/data/countries.json?raw'
import { ANTHEMS } from './anthems'

// Neither mistake would crash anything: the country would just stay silent and nobody would know why.
it('every anthem belongs to a country on the map', () => {
  const ids = new Set(JSON.parse(raw).countries.map((country: { id: string }) => country.id))
  expect(Object.keys(ANTHEMS).filter((id) => !ids.has(id))).toEqual([])
})

it('every anthem has its clip, and every clip is listed', () => {
  const clips = Object.keys(import.meta.glob('../../public/anthems/*.mp3'))
  const ids = clips.map((path) => path.split('/').pop()!.replace('.mp3', ''))
  expect(ids.sort()).toEqual(Object.keys(ANTHEMS).sort())
})
