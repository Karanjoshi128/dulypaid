/**
 * A same-origin path to send someone to after sign-in, or the fallback.
 * Rejects "//host", "/\host" (browsers treat "\" as "/") and absolute URLs.
 */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  try {
    const base = "http://same-origin.invalid";
    const u = new URL(next, base);
    if (u.origin !== base) return fallback;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return fallback;
  }
}
