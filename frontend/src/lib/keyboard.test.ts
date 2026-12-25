import { describe, expect, it } from 'vitest'
import { opensSearch } from './keyboard'

const press = (key: string, held = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, ...held })

describe('opensSearch', () => {
  it('opens on the / key', () => {
    expect(opensSearch(press('/'))).toBe(true)
  })

  it('opens on the same key of an Arabic keyboard', () => {
    expect(opensSearch(press('ظ'))).toBe(true)
  })

  it('ignores other keys, including the ones that move the map', () => {
    for (const key of ['-', '+', 'a', 'ArrowLeft', 'Enter']) expect(opensSearch(press(key))).toBe(false)
  })

  it('leaves browser shortcuts like Ctrl+/ alone', () => {
    expect(opensSearch(press('/', { ctrlKey: true }))).toBe(false)
    expect(opensSearch(press('/', { metaKey: true }))).toBe(false)
  })
})
