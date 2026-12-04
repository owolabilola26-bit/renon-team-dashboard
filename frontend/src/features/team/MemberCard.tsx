'use client'

import { Pencil } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import { Badge } from '@/components/common/Badge'
import { getDisplayName } from '@/utils/displayName'
import type { Profile } from '@/types/database'

interface Props {
  member: Profile
  isSelf: boolean
  /** The viewer is an administrator: shows email and the action buttons. */
  adminView: boolean
  busy?: boolean
  onEdit: () => void
  onDeactivate: () => void
  onReactivate: () => void
}

export function MemberCard({ member, isSelf, adminView, busy = false, onEdit, onDeactivate, onReactivate }: Props) {
  const name = getDisplayName(member)
  const deactivated = !member.is_active

  return (
    <li className={`flex flex-col gap-4 border-2 border-line bg-surface p-5 ${deactivated ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-4">
        <Avatar name={name} size="lg" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base">{name}</h3>
          <p className="text-sm text-muted">{member.professional_role || 'No role added yet'}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {member.is_admin && <Badge tone="accent">Admin</Badge>}
            {isSelf && <Badge>You</Badge>}
            {deactivated && <Badge tone="info">Deactivated</Badge>}
          </div>
        </div>
      </div>

      {adminView && <p className="truncate text-xs text-muted">{member.email}</p>}
      {member.skills && <p className="text-sm">{member.skills}</p>}
      {member.bio && <p className="text-sm text-muted">{member.bio}</p>}

      {adminView && (
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          <button type="button" className="btn-secondary" onClick={onEdit} disabled={busy} aria-label={`Edit ${name}`}>
            <Pencil size={14} aria-hidden /> Edit
          </button>
          {deactivated ? (
            <button type="button" className="btn-secondary" onClick={onReactivate} disabled={busy}>
              Reactivate
            </button>
          ) : (
            !isSelf && (
              <button type="button" className="btn-secondary" onClick={onDeactivate} disabled={busy}>
                Deactivate
              </button>
            )
          )}
        </div>
      )}
    </li>
  )
}
