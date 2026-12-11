'use client'

import { useTheme, type ThemePreference } from '@/features/theme/ThemeProvider'

const options: { value: ThemePreference; label: string; description: string }[] = [
  { value: 'light', label: 'Light', description: 'Use the light appearance.' },
  { value: 'dark', label: 'Dark', description: 'Use the dark appearance.' },
  { value: 'system', label: 'System', description: 'Follow your device setting.' },
]

export function ThemePreferenceOptions() {
  const { preference, setPreference } = useTheme()

  return (
    <fieldset className="grid gap-2 sm:grid-cols-3">
      <legend className="sr-only">Color theme</legend>
      {options.map(({ value, label, description }) => (
        <label
          key={value}
          className={`flex min-h-14 cursor-pointer items-start gap-3 border-2 p-3 transition-colors hover:bg-raised ${preference === value ? 'border-ink bg-raised' : 'border-line bg-surface'}`}
        >
          <input
            type="radio"
            name="renon-theme-preference"
            value={value}
            checked={preference === value}
            onChange={() => setPreference(value)}
            className="mt-1 h-4 w-4 shrink-0 accent-info focus-visible:outline-offset-4"
          />
          <span>
            <span className="block text-sm font-medium">{label}</span>
            <span className="mt-0.5 block text-xs text-muted">{description}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
