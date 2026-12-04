'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

/** A pop-up window. Uses the browser's built-in <dialog>, which traps focus and closes on Escape. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className="m-auto w-[min(92vw,560px)] border-2 border-ink bg-page p-0 text-ink backdrop:bg-black/70"
    >
      <div className="flex items-center justify-between border-b-2 border-line px-5 py-4">
        <h2 className="text-lg">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-muted hover:text-ink">
          <X size={20} aria-hidden />
        </button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto px-5 py-5">{children}</div>
    </dialog>
  )
}
