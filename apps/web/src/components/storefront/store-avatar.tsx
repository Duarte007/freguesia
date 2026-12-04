/** Round badge with the store's initials on its brand color (stores have no logo upload yet). */
export function StoreAvatar({ name, color, size = "md" }: { name: string; color: string | null; size?: "md" | "lg" }) {
  const initials = name
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^[A-ZÀ-Ú]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-2xl font-semibold text-white ${size === "lg" ? "size-16 text-xl" : "size-12 text-base"}`}
      style={{ backgroundColor: color ?? "var(--brand)" }}
    >
      {initials || name.slice(0, 1).toUpperCase()}
    </span>
  );
}
