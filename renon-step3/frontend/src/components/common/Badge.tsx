import type { ReactNode } from 'react'

type Tone = 'accent' | 'outline' | 'info'

const tones: Record<Tone, string> = {
  accent: 'border-ink bg-accent text-on-accent',
  outline: 'border-line text-muted',
  info: 'border-info text-info',
}

export function Badge({ tone = 'outline', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-block border-2 px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>
}
