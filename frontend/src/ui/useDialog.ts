import { useEffect, useRef } from 'react'

// showModal, not the `open` attribute: it traps focus, focuses the first field and makes the map behind untouchable.
export function useDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog || dialog.open === open) return
    if (open) dialog.showModal()
    else dialog.close()
  }, [open])
  return ref
}
