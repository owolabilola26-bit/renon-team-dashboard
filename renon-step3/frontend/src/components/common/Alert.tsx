import type { ReactNode } from 'react'

type Tone = 'error' | 'success' | 'info'

const tones: Record<Tone, string> = {
  error: 'border-danger text-danger',
  success: 'border-success text-success',
  info: 'border-info text-ink',
}

/** A short message box. Uses the brand colour tokens only. */
export function Alert({ tone = 'info', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`border-2 bg-raised px-4 py-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  )
}
