/**
 * Official Renon logos, drawn from the brand document's own artwork (public/renon-*.svg).
 * Brand rules: keep the original proportions, never rotate or recolour outside the approved pairings.
 * Approved here: yellow on black (dark mode) and black on white (light mode). Colour follows the theme.
 */
function MaskedLogo({ src, ratio, label, className = '' }: { src: string; ratio: number; label: string; className?: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      className={`inline-block bg-ink dark:bg-accent ${className}`}
      style={{
        aspectRatio: String(ratio),
        WebkitMask: `url(${src}) center / contain no-repeat`,
        mask: `url(${src}) center / contain no-repeat`,
      }}
    />
  )
}

/** The full "Ren<>n" pixel wordmark. Set the height with a class such as h-6. */
export function WordMark({ className = 'h-6' }: { className?: string }) {
  return <MaskedLogo src="/renon-wordmark.svg" ratio={1296 / 230} label="Renon" className={className} />
}

/** The "<>" symbol on its own, for small spaces. */
export function SymbolMark({ className = 'h-5' }: { className?: string }) {
  return <MaskedLogo src="/renon-symbol.svg" ratio={401 / 158} label="Renon" className={className} />
}
