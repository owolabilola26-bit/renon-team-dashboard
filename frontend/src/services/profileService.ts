import type { Profile, ProfileDetails } from '@/types/database'

async function request<T>(action: string, values: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch('/api/data', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, ...values }) })
  const body = await response.json() as { error?: string; data: T }
  if (!response.ok) throw new Error(body.error || 'The request could not be completed')
  return body.data as T
}

/** Loads the signed in person's own profile row. Row Level Security guarantees it is theirs. */
export async function fetchOwnProfile(userId: string): Promise<Profile | null> {
  return request<Profile | null>('profile.own', { userId })
}

export async function listProfiles(): Promise<Profile[]> {
  return request<Profile[]>('profile.list')
}

/** How many people signed up and are waiting for approval (never approved before). */
export async function countPendingProfiles(): Promise<number> {
  return request<number>('profile.pendingCount')
}

export async function updateOwnProfile(id: string, details: ProfileDetails): Promise<Profile> {
  return request<Profile>('profile.updateOwn', { id, details })
}

/** Administrator only: details plus system permission. The database refuses this for anyone else. */
export async function adminUpdateProfile(id: string, changes: ProfileDetails & { is_admin: boolean }): Promise<Profile> {
  return request<Profile>('profile.adminUpdate', { id, changes })
}

/**
 * Administrator only. Approving a new sign-up and re-activating a deactivated member are the
 * same switch. The database records approved_at the first time an account becomes active.
 */
export async function setProfileActive(id: string, active: boolean): Promise<Profile> {
  return request<Profile>('profile.setActive', { id, active })
}
