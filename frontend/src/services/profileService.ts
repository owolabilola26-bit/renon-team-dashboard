import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types/database'

/** Loads the signed in person's own profile row. Row Level Security guarantees it is theirs. */
export async function fetchOwnProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data as Profile | null
}
