'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'

type Tone = 'success' | 'error'
interface ToastItem {
  id: number
  tone: Tone
  message: string
}

const ToastContext = createContext<((message: string, tone?: Tone) => void) | null>(null)

export { ToastContext }

/** Short confirmation messages, e.g. "Profile saved." Mounted once inside AppShell. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const show = useCallback((message: string, tone: Tone = 'success') => {
    const id = Date.now() + Math.random()
    setItems((current) => [...current, { id, tone, message }])
    setTimeout(() => setItems((current) => current.filter((t) => t.id !== id)), 4500)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2 border-2 bg-raised px-4 py-3 text-sm shadow-pixel-sm ${
              t.tone === 'success' ? 'border-success' : 'border-danger'
            }`}
          >
            {t.tone === 'success' ? (
              <CheckCircle2 size={18} className="text-success" aria-hidden />
            ) : (
              <XCircle size={18} className="text-danger" aria-hidden />
            )}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside a signed-in page (AppShell).')
  return ctx
}
