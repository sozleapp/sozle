interface LogoMarkProps {
  className?: string
  title?: string
}

/** Sözlə's compact tile/wordmark symbol. Pure SVG keeps it crisp everywhere. */
export function LogoMark({ className = '', title }: LogoMarkProps) {
  return (
    <svg
      className={`logo-mark${className ? ` ${className}` : ''}`}
      viewBox="0 0 48 48"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id="sozle-logo" x1="6" y1="5" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#67e8c2" />
          <stop offset="0.52" stopColor="#23c995" />
          <stop offset="1" stopColor="#0d9f79" />
        </linearGradient>
        <linearGradient id="sozle-shine" x1="12" y1="9" x2="31" y2="31" gradientUnits="userSpaceOnUse">
          <stop stopColor="white" stopOpacity=".72" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#sozle-logo)" />
      <rect x="3" y="3" width="42" height="42" rx="12" fill="none" stroke="white" strokeOpacity=".25" />
      <path d="M11 13c5-5 15-7 24-3" fill="none" stroke="url(#sozle-shine)" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M32.8 17.1c-1.9-2.1-4.8-3.3-8.1-3.3-4.8 0-8.1 2.3-8.1 5.8 0 3.4 2.5 5 7.7 6.1 3.8.8 5 1.5 5 3.2 0 1.8-1.8 3-4.7 3-3.5 0-6.5-1.4-8.7-4l-3.4 3.3c2.7 3.5 6.8 5.3 12 5.3 5.8 0 9.6-2.8 9.6-7.2 0-3.8-2.5-5.7-8.1-6.9-3.6-.8-4.7-1.4-4.7-2.8 0-1.3 1.4-2.2 3.6-2.2 2.7 0 4.9 1 6.6 2.7l3.3-3Z"
        fill="#04231a"
      />
      <circle cx="38" cy="37" r="3" fill="#dffcf2" fillOpacity=".9" />
    </svg>
  )
}
