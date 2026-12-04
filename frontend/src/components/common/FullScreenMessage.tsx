import type { ReactNode } from 'react'
import { WordMark } from './Logo'

/** A centred message on its own screen: loading, setup problems, blocked accounts. */
export function FullScreenMessage({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <WordMark className="h-7" />
      <h1 className="text-xl">{title}</h1>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
      {actions && <div className="flex flex-wrap justify-center gap-3">{actions}</div>}
    </main>
  )
}

export function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center" aria-busy="true">
      <span className="sr-only">Loading</span>
      <span className="h-3 w-3 animate-pulse bg-accent" aria-hidden />
    </main>
  )
}
