import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/features/theme/ThemeProvider'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button type="button" onClick={toggleTheme} className={`btn-secondary px-3 ${className}`} aria-label={`Switch to ${next} mode`}>
      {theme === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
      <span className="text-sm">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
    </button>
  )
}
