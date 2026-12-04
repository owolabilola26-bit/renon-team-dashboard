import type { ReactNode } from 'react'

/** Shown when a list has nothing in it yet, or a section is not built yet. Always says what happens next. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border-2 border-dashed border-line px-6 py-12 text-center">
      <h2 className="text-lg">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
    </div>
  )
}
