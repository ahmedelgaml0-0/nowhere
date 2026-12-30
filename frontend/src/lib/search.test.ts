import { describe, expect, it } from 'vitest'
import type { Country } from '../types/country'
import { searchCountries } from './search'

const make = (id: string, name: string, capital: string): Country => ({
  id,
  name,
  capital,
  region: '',
  zone: 0,
  area: 0,
  languages: '',
  path: '',
  box: { x: 0, y: 0, width: 0, height: 0 },
})

const countries = [
  make('KR', 'South Korea', 'Seoul'),
  make('EG', 'Egypt', 'Cairo'),
  make('TR', 'Türkiye', 'Ankara'),
  make('US', 'United States', 'Washington D.C.'),
  make('GB', 'United Kingdom', 'London'),
  make('AX', 'Åland Islands', 'Mariehamn'),
  make('NE', 'Niger', 'Niamey'),
  make('NG', 'Nigeria', 'Abuja'),
  make('KP', 'North Korea', 'Pyongyang'),
  make('AL', 'Albania', 'Tirana'),
]
const find = (text: string) => searchCountries(countries, text).map((c) => c.name)

describe('searchCountries', () => {
  it('lists everything alphabetically when nothing is typed, with accents sorted naturally', () => {
    expect(find('')).toHaveLength(countries.length)
    expect(find('  ').slice(0, 3)).toEqual(['Åland Islands', 'Albania', 'Egypt'])
  })

  it('ignores case, accents and stray spaces', () => {
    expect(find(' EGYPT ')).toEqual(['Egypt'])
    expect(find('turkiye')).toEqual(['Türkiye'])
    expect(find('aland')).toEqual(['Åland Islands'])
  })

  it('finds a country by its capital or code', () => {
    expect(find('cairo')).toEqual(['Egypt'])
    expect(find('gb')).toEqual(['United Kingdom'])
  })

  it('understands everyday nicknames', () => {
    expect(find('usa')).toEqual(['United States'])
    expect(find('uk')).toEqual(['United Kingdom'])
    expect(find('turkey')).toEqual(['Türkiye'])
  })

  it('puts an exact name before longer ones', () => {
    expect(find('niger')).toEqual(['Niger', 'Nigeria'])
  })

  it('matches later words in a name', () => {
    expect(find('korea')).toEqual(['North Korea', 'South Korea'])
  })

  it('returns nothing for nonsense', () => {
    expect(find('zzzz')).toEqual([])
  })
})
