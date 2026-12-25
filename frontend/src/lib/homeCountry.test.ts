import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadHome, saveHome } from './homeCountry'

describe('home country', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('tells "never asked" apart from "chose to skip"', () => {
    expect(loadHome()).toBeUndefined()
    saveHome(null)
    expect(loadHome()).toBeNull()
  })

  it('remembers the chosen country', () => {
    saveHome('EG')
    expect(loadHome()).toBe('EG')
  })

  it('survives a browser that blocks storage', () => {
    const blocked = () => {
      throw new DOMException('Denied', 'SecurityError')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    expect(() => saveHome('EG')).not.toThrow()
    expect(loadHome()).toBeUndefined()
  })
})
