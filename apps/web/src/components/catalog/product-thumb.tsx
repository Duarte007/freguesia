
const SIZES = { sm: "size-12 rounded-xl", md: "size-20 rounded-xl", lg: "aspect-[4/3] w-full rounded-2xl" } as const;

/** A product photo, or a soft placeholder with a plate icon when the product has none. */
export function ProductThumb({
  url,
  name,
  size = "sm",
  className = "",
}: {
  url: string | null;
  /** Alt text; leave empty when the product name is right next to it. */
  name?: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const box = `${SIZES[size]} shrink-0 overflow-hidden ${className}`;
  // eslint-disable-next-line @next/next/no-img-element -- plain <img>: photos are shrunk on upload and served by the storage CDN
  if (url) return <img src={url} alt={name ?? ""} loading="lazy" decoding="async" className={`${box} bg-foreground/5 object-cover`} />;
  return (
    <span aria-hidden className={`${box} grid place-items-center bg-brand-soft text-brand/60`} data-testid="product-thumb-placeholder">
      <svg viewBox="0 0 24 24" className={size === "lg" ? "size-10" : "size-6"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="13" r="7" />
        <circle cx="12" cy="13" r="3.5" />
        <path d="M3 3v5a2 2 0 0 0 2 2V21M5 3v4M21 3c-1.5 1-2 3-2 5s1 2 2 2v11" />
      </svg>
    </span>
  );
}
