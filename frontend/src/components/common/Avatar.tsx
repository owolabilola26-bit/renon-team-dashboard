import { initialsOf } from '@/utils/text'

const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' }

/** Initials in a yellow square. Profile photos are planned for later. */
export function Avatar({ name, size = 'md' }: { name: string; size?: keyof typeof sizes }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center border-2 border-ink bg-accent font-sans font-medium text-on-accent ${sizes[size]}`}
    >
      {initialsOf(name)}
    </span>
  )
}
