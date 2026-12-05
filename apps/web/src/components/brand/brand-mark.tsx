/** The app icon (same drawing as app/icon.svg), inline so it needs no request. */
export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden>
      <rect width="512" height="512" rx="112" fill="#c2410c" />
      <path d="M128 208h256l-22 150a40 40 0 0 1-40 34H190a40 40 0 0 1-40-34z" fill="#fff" />
      <path d="M176 208c0-54 36-88 80-88s80 34 80 88" fill="none" stroke="#fff" strokeWidth="28" strokeLinecap="round" />
      <path d="M206 290h100" stroke="#c2410c" strokeWidth="24" strokeLinecap="round" />
    </svg>
  );
}
