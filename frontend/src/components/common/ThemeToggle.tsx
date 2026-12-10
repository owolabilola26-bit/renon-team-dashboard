'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme, type ThemePreference } from '@/features/theme/ThemeProvider'

const options: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
]

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { preference, setPreference } = useTheme()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const selected = options.find((option) => option.value === preference) ?? options[2]
  const SelectedIcon = selected.Icon

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function choose(value: ThemePreference) {
    setPreference(value)
    setOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <div ref={containerRef} className={`theme-control-fixed ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        className="theme-trigger"
        aria-label={`Theme: ${selected.label}. Change theme`}
        title={`Theme: ${selected.label}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <SelectedIcon size={18} aria-hidden />
      </button>
      {open && (
        <div id={menuId} className="theme-menu grid grid-cols-3 gap-1" role="group" aria-label="Preferred theme">
          {options.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              className="theme-menu-option aspect-square w-11 justify-center px-0"
              aria-pressed={preference === value}
              aria-label={`Use ${label.toLowerCase()} theme`}
              title={label}
              onClick={() => choose(value)}
            >
              <Icon size={18} aria-hidden />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
