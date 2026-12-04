'use client'

import { useState } from 'react'
import { Modal } from '@/components/common/Modal'
import { Toggle } from '@/components/common/Field'
import { useToast } from '@/components/common/Toast'
import { adminUpdateProfile } from '@/services/profileService'
import { getDisplayName } from '@/utils/displayName'
import { ProfileForm } from './ProfileForm'
import type { Profile } from '@/types/database'

interface Props {
  member: Profile
  isSelf: boolean
  onClose: () => void
  onSaved: (updated: Profile) => void
}

/**
 * Administrator-only window for editing a team member.
 * System permission (admin or member) is kept visibly separate from the professional role.
 * The database enforces that only administrators can change it.
 */
export function EditMemberModal({ member, isSelf, onClose, onSaved }: Props) {
  const toast = useToast()
  const [isAdmin, setIsAdmin] = useState(member.is_admin)

  return (
    <Modal title={`Edit ${getDisplayName(member)}`} onClose={onClose}>
      <ProfileForm
        profile={member}
        submitLabel="Save member"
        extraChanged={isAdmin !== member.is_admin}
        onCancel={onClose}
        stickyActions
        onSave={async (details) => {
          const updated = await adminUpdateProfile(member.id, { ...details, is_admin: isAdmin })
          toast(`${getDisplayName(updated)} was updated.`)
          onSaved(updated)
          onClose()
        }}
      >
        <fieldset className="space-y-3 border-2 border-line p-4">
          <legend className="px-2 text-sm font-medium">System access</legend>
          <Toggle
            label="Administrator access"
            hint="Admins can create and assign tasks, manage goals and approve new people."
            checked={isAdmin}
            onChange={setIsAdmin}
            disabled={isSelf}
          />
          {isSelf && <p className="text-xs text-muted">You cannot change your own access level.</p>}
        </fieldset>
      </ProfileForm>
    </Modal>
  )
}
