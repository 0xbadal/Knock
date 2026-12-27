import { NextResponse, userAgent } from "next/server";

// Every Express data route is gated by `requireAuth` (api/lib/auth.ts), which
// reads an HttpOnly `token` cookie. The browser sends that cookie to Next
// automatically because the request is same-origin, so the proxy must carry the
// Cookie header downstream and replay any Set-Cookie back upstream.
function expressBase(): string {
  const url = process.env.EXPRESS_URL;
  if (!url) throw new Error("EXPRESS_URL is not set");
  return url.replace(/\/+$/, "");
}

export async function forward(request: Request, path: string): Promise<NextResponse> {
  const headers = new Headers();

  // Preserve whatever the caller sent (JSON, multipart boundary, urlencoded, ...)
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  if (path === "/api/users/forgetPassword") {
    const { browser, os } = userAgent(request);
    if (browser.name && os.name) {
      headers.set("X-Reset-Device", `${browser.name} on ${os.name}`);
    }
  }

  const authorization = request.headers.get("authorization");
  if (authorization) headers.set("authorization", authorization);

  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);

  const method = request.method.toUpperCase();

  // arrayBuffer keeps binary uploads byte-for-byte intact
  const body =
    method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();

  let upstream: Response;
  try {
    upstream = await fetch(`${expressBase()}${path}`, {
      method,
      headers,
      body,
      signal: path === "/api/users/uploadFile" ? request.signal : undefined,
      cache: "no-store",
    });
  } catch (err) {
    console.error(`Proxy ${method} ${path} failed:`, err);
    return NextResponse.json({ error: "Backend unreachable" }, { status: 502 });
  }

  // Relay the raw body and status so the Express error shapes (zod
  // `flattenError`, `{ error }`) reach the client untouched, then forward any
  // Set-Cookie (e.g. refreshed sessions) instead of dropping it.
  const text = await upstream.text();
  const response = new NextResponse(text || null, { status: upstream.status });
  for (const value of upstream.headers.getSetCookie()) {
    response.headers.append("set-cookie", value);
  }
  
  return response;
}
