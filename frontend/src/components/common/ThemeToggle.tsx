'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Monitor, Moon, Sun } from 'lucide-react'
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
        aria-label={`Theme preference: ${selected.label}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <SelectedIcon size={18} aria-hidden />
        <span>{selected.label}</span>
        <ChevronDown size={16} aria-hidden className={open ? 'rotate-180' : ''} />
      </button>
      {open && (
        <div id={menuId} className="theme-menu" role="group" aria-label="Preferred theme">
          {options.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              className="theme-menu-option"
              aria-pressed={preference === value}
              onClick={() => choose(value)}
            >
              <Icon size={18} aria-hidden />
              <span>{label}</span>
              {preference === value && <span className="theme-menu-current">Current</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
