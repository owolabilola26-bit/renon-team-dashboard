'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { Alert } from '@/components/common/Alert'
import { TextArea, TextField } from '@/components/common/Field'
import { blankToNull } from '@/utils/text'
import type { Profile, ProfileDetails } from '@/types/database'

interface Props {
  profile: Profile
  submitLabel?: string
  /** Extra controls shown above the buttons (the admin window adds the access toggle here). */
  children?: ReactNode
  /** True when something outside the text fields changed, so Save should be available. */
  extraChanged?: boolean
  onSave: (details: ProfileDetails) => Promise<void>
  /** Shows a Cancel button when given. */
  onCancel?: () => void
  /** Keeps the buttons pinned to the bottom of a scrolling pop-up window. */
  stickyActions?: boolean
}

/** The editable profile fields. Used by My Profile and by the administrator's Edit member window. */
export function ProfileForm({ profile, submitLabel = 'Save changes', children, extraChanged = false, onSave, onCancel, stickyActions = false }: Props) {
  const [fullName, setFullName] = useState(profile.full_name)
  const [displayName, setDisplayName] = useState(profile.display_name ?? '')
  const [role, setRole] = useState(profile.professional_role ?? '')
  const [skills, setSkills] = useState(profile.skills ?? '')
  const [bio, setBio] = useState(profile.bio ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changed =
    extraChanged ||
    fullName.trim() !== profile.full_name ||
    displayName.trim() !== (profile.display_name ?? '') ||
    role.trim() !== (profile.professional_role ?? '') ||
    skills.trim() !== (profile.skills ?? '') ||
    bio.trim() !== (profile.bio ?? '')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (fullName.trim() === '') {
      setError('Full name is required.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave({
        full_name: fullName.trim(),
        display_name: blankToNull(displayName),
        professional_role: blankToNull(role),
        skills: blankToNull(skills),
        bio: blankToNull(bio),
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Your changes could not be saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <TextField label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required maxLength={100} />
      <TextField
        label="Display name"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        maxLength={60}
        hint="The name shown around the dashboard. Leave blank to use your full name."
      />
      <TextField
        label="Professional role"
        value={role}
        onChange={(e) => setRole(e.target.value)}
        maxLength={100}
        placeholder="e.g. Brand Designer and Developer"
        hint="Your job title in the team. You can change it any time. It has nothing to do with admin access."
      />
      <TextField
        label="Skills and expertise"
        value={skills}
        onChange={(e) => setSkills(e.target.value)}
        maxLength={500}
        placeholder="e.g. Figma, branding, React"
        hint="Helps the team see who can support which task."
      />
      <TextArea
        label="Short bio"
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        maxLength={500}
        hint={`${bio.length} of 500 characters`}
      />

      {children}

      {error && <Alert tone="error">{error}</Alert>}

      <div
        className={`flex flex-wrap gap-3 ${
          stickyActions ? 'sticky bottom-0 -mx-5 -mb-5 border-t-2 border-line bg-page px-5 py-4' : ''
        }`}
      >
        <button type="submit" className="btn-primary" disabled={saving || !changed}>
          {saving ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
