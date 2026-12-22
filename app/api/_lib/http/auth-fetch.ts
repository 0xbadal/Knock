import { loginPathForCurrentPage } from "@/app/api/helper";

let redirecting = false;

export function redirectToLogin() {
  if (typeof window === "undefined" || redirecting) return;
  if (window.location.pathname === "/login") return;

  redirecting = true;
  window.location.replace(loginPathForCurrentPage());
}

/**
 * Fetch wrapper for authenticated API endpoints.
 *
 * A 401 can happen after the optimistic route guard has already allowed the
 * page through (expired/revoked cookie), so every protected request goes
 * through here instead of each hook redirecting on its own. Public endpoints
 * (login, signup, OTP, number lookup) deliberately keep using `fetch`, since a
 * 401 there means bad credentials rather than an expired session.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const response = await fetch(input, { credentials: "include", ...init });
  if (response.status === 401) redirectToLogin();
  return response;
}
