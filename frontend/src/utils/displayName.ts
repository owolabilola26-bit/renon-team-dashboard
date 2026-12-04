import type { Profile } from '@/types/database'

/** The name to show on screen: the preferred display name if set, otherwise the full name. */
export function getDisplayName(profile: Pick<Profile, 'display_name' | 'full_name'>): string {
  return profile.display_name?.trim() || profile.full_name
}

/** First word of the display name, for greetings such as "Welcome back, Lola". */
export function getFirstName(profile: Pick<Profile, 'display_name' | 'full_name'>): string {
  return getDisplayName(profile).split(/\s+/)[0]
}
