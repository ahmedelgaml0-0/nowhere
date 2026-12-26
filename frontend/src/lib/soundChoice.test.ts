import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadMuted, saveMuted } from './soundChoice'

describe('sound choice', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('starts with sound on, then remembers the choice both ways', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    })
    expect(loadMuted()).toBe(false)
    saveMuted(true)
    expect(loadMuted()).toBe(true)
    saveMuted(false)
    expect(loadMuted()).toBe(false)
  })

  it('survives a browser that blocks storage', () => {
    const blocked = () => {
      throw new DOMException('Denied', 'SecurityError')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    expect(() => saveMuted(true)).not.toThrow()
    expect(loadMuted()).toBe(false)
  })
})
