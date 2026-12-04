'use client'

import type { ReactNode } from 'react'
import { Modal } from './Modal'

/** "Are you sure?" window for important actions such as deactivating an account. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  title: string
  children: ReactNode
  confirmLabel: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal title={title} onClose={onCancel}>
      <div className="mb-6 text-sm text-muted">{children}</div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={danger ? 'btn border-ink bg-danger text-page' : 'btn-primary'}
        >
          {busy ? 'Please wait…' : confirmLabel}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary">
          Cancel
        </button>
      </div>
    </Modal>
  )
}
