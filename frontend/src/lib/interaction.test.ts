import { describe, expect, it } from 'vitest'
import { boxContains, formatArea, isClick, isSecondaryPress, tooltipPosition } from './interaction'

describe('isSecondaryPress', () => {
  it('treats the right mouse button as secondary', () => {
    expect(isSecondaryPress({ pointerType: 'mouse', button: 2, ctrlKey: false })).toBe(true)
  })

  it('treats Ctrl+click as secondary, the way Macs right-click', () => {
    expect(isSecondaryPress({ pointerType: 'mouse', button: 0, ctrlKey: true })).toBe(true)
  })

  it('keeps a plain left click primary', () => {
    expect(isSecondaryPress({ pointerType: 'mouse', button: 0, ctrlKey: false })).toBe(false)
  })

  it('never treats a finger or pen as secondary — they use long press instead', () => {
    expect(isSecondaryPress({ pointerType: 'touch', button: 0, ctrlKey: false })).toBe(false)
    expect(isSecondaryPress({ pointerType: 'pen', button: 2, ctrlKey: false })).toBe(false)
  })
})

describe('isClick', () => {
  it('treats a press and release on the same spot as a click', () => {
    expect(isClick({ x: 100, y: 100 }, { x: 100, y: 100 })).toBe(true)
  })

  it('forgives a small wobble', () => {
    expect(isClick({ x: 100, y: 100 }, { x: 103, y: 102 })).toBe(true)
  })

  it('treats 5 px or more as a drag', () => {
    // 3-4-5 triangle: exactly 5 px away, so this documents where the line sits.
    expect(isClick({ x: 100, y: 100 }, { x: 103, y: 104 })).toBe(false)
    expect(isClick({ x: 100, y: 100 }, { x: 160, y: 100 })).toBe(false)
  })
})

describe('boxContains', () => {
  const egypt = { x: 247, y: -317, width: 122, height: 97 }

  it('finds points inside, including the edges', () => {
    expect(boxContains(egypt, { x: 310, y: -270 })).toBe(true)
    expect(boxContains(egypt, { x: 247, y: -317 })).toBe(true)
  })

  it('rejects points outside', () => {
    expect(boxContains(egypt, { x: 200, y: -270 })).toBe(false)
    expect(boxContains(egypt, { x: 310, y: -100 })).toBe(false)
  })
})

describe('tooltipPosition', () => {
  const screen = { width: 1440, height: 860 }
  const tip = { width: 200, height: 60 }

  it('sits just below-right of the cursor', () => {
    expect(tooltipPosition({ x: 400, y: 300 }, tip, screen)).toEqual({ x: 416, y: 318 })
  })

  it('slides inwards near the right and bottom edges', () => {
    const pos = tooltipPosition({ x: 1430, y: 850 }, tip, screen)
    expect(pos.x + tip.width).toBeLessThanOrEqual(screen.width)
    expect(pos.y + tip.height).toBeLessThanOrEqual(screen.height)
  })

  it('never goes past the top-left either, even on a tiny screen', () => {
    const pos = tooltipPosition({ x: 5, y: 5 }, tip, { width: 150, height: 50 })
    expect(pos.x).toBeGreaterThanOrEqual(0)
    expect(pos.y).toBeGreaterThanOrEqual(0)
  })
})

describe('formatArea', () => {
  it('groups thousands and adds the unit', () => {
    expect(formatArea(1002450)).toBe('1,002,450 km²')
    expect(formatArea(316)).toBe('316 km²')
  })
})
