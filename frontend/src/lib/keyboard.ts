export const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

type KeyPress = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>

// "ظ" is what the / key types on an Arabic keyboard. Matching the key's position instead (event.code)
// would clash with minus on German keyboards, which zooms the map out.
export function opensSearch({ key, ctrlKey, metaKey, altKey }: KeyPress): boolean {
  if (ctrlKey || metaKey || altKey) return false
  return key === '/' || key === 'ظ'
}
