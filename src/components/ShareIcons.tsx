type IconProps = { className?: string }

export function ImageShareIcon({ className = '' }: IconProps) {
  return (
    <svg className={`share-glyph${className ? ` ${className}` : ''}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="9" cy="9" r="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="m5.5 17 4.2-4.2 3.1 3.1 2.1-2.1 3.6 3.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function VideoShareIcon({ className = '' }: IconProps) {
  return (
    <svg className={`share-glyph${className ? ` ${className}` : ''}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="14" height="14" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="m17 10 4-2v8l-4-2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m9 9 4 3-4 3V9Z" fill="currentColor" />
    </svg>
  )
}

export function ReplayIcon({ className = '' }: IconProps) {
  return (
    <svg className={`share-glyph${className ? ` ${className}` : ''}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M20 11a8 8 0 1 0-2.35 5.65M20 5v6h-6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m10 8.8 5 3.2-5 3.2V8.8Z" fill="currentColor" />
    </svg>
  )
}
