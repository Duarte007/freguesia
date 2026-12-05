/** A same-site path to return to (no open redirects); falls back to "/". */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (next.startsWith("/welcome")) return "/";
  return next;
}
