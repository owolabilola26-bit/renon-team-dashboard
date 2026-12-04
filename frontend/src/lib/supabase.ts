import { createBrowserClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

/** True when both environment variables are present. */
export const isSupabaseConfigured = Boolean(url && key)

/** Browser-side Supabase client (for components). */
export function createClient() {
  return createBrowserClient(
    url || 'https://not-configured.invalid',
    key || 'not-configured'
  )
}

/** Server-side Supabase client (for server components/middleware). */
export const supabase = createBrowserClient(
  url || 'https://not-configured.invalid',
  key || 'not-configured'
)
