// Pure redirect helpers shared by the Next request proxy and client-side auth
// handling. Keeping the `next` validation here means every entry point (server
// redirects, expired-session fetch handling, login/signup links) applies the
// same open-redirect guard.

export function isSafeNext(next: string | null | undefined): next is string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return false;
  if (next.includes("\\") || /[\u0000-\u001f]/.test(next)) return false;
  return true;
}

export function readNextPathFromSearch(search: string): string | null {
  const next = new URLSearchParams(search).get("next");
  return isSafeNext(next) ? next : null;
}

/** Build `/login?next=…`, refusing unsafe paths and login self-loops. */
export function loginPathForNext(next: string | null | undefined): string {
  if (!isSafeNext(next)) return "/login";
  const pathname = next.split(/[?#]/, 1)[0];
  if (pathname === "/login") return "/login";
  return `/login?next=${encodeURIComponent(next)}`;
}
