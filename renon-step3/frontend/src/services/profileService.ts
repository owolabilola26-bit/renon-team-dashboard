import { supabase } from '@/lib/supabase'
import { friendlyMessage } from './errors'
import type { Profile, ProfileDetails } from '@/types/database'

/**
 * Every profile database call lives here, away from the screens.
 * The database (Row Level Security and triggers) decides who may do what:
 *  - a member can change only their own details,
 *  - only an administrator can change is_admin / is_active or edit someone else.
 * The buttons in the website are a convenience; they are not the security.
 */

/** Loads the signed in person's own profile row. Row Level Security guarantees it is theirs. */
export async function fetchOwnProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data as Profile | null
}

export async function listProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').order('full_name', { ascending: true })
  if (error) throw new Error(friendlyMessage(error))
  return (data ?? []) as Profile[]
}

/** How many people signed up and are waiting for approval (never approved before). */
export async function countPendingProfiles(): Promise<number> {
  const { count, error } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', false)
    .is('approved_at', null)
  if (error) throw new Error(friendlyMessage(error))
  return count ?? 0
}

export async function updateOwnProfile(id: string, details: ProfileDetails): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').update(details).eq('id', id).select().single()
  if (error) throw new Error(friendlyMessage(error))
  return data as Profile
}

/** Administrator only: details plus system permission. The database refuses this for anyone else. */
export async function adminUpdateProfile(id: string, changes: ProfileDetails & { is_admin: boolean }): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').update(changes).eq('id', id).select().single()
  if (error) throw new Error(friendlyMessage(error))
  return data as Profile
}

/**
 * Administrator only. Approving a new sign-up and re-activating a deactivated member are the
 * same switch. The database records approved_at the first time an account becomes active.
 */
export async function setProfileActive(id: string, active: boolean): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').update({ is_active: active }).eq('id', id).select().single()
  if (error) throw new Error(friendlyMessage(error))
  return data as Profile
}
