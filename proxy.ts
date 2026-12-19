import { NextResponse, type NextRequest } from "next/server";
import { loginPathForNext } from "@/app/api/_lib/auth/redirect";

// Optimistic route guard: the Express session cookie is HttpOnly and set with
// Path=/, so the browser sends it to Next automatically. The API still
// verifies the JWT on every request; this only prevents rendering protected
// shells for visitors with no session and preserves the destination as
// `/login?next=...`.
const SESSION_COOKIE = "token";
const PROTECTED_PREFIXES = ["/chat", "/contacts", "/settings", "/dashboard", "/invite"];

function isProtectedPath(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (!isProtectedPath(pathname)) return NextResponse.next();

  if (request.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next();

  const loginPath = loginPathForNext(pathname + search);
  return NextResponse.redirect(new URL(loginPath, request.url));
}

export const config = {
  matcher: [
    "/chat/:path*",
    "/contacts/:path*",
    "/settings/:path*",
    "/dashboard/:path*",
    "/invite/:path*",
  ],
};
