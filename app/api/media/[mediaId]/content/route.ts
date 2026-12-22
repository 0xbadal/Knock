// Streams `/api/media/:id/content` from Express through the Next origin so the
// browser's HttpOnly session cookie reaches the authenticated content route.
// Unlike `forward`, this must not read the response as text or binary media
// would be corrupted.
export const runtime = "nodejs";

function expressBase(): string {
  const url = process.env.EXPRESS_URL;
  if (!url) throw new Error("EXPRESS_URL is not set");
  return url.replace(/\/+$/, "");
}

const PASSTHROUGH_HEADERS = [
  "content-type",
  "content-length",
  "content-disposition",
  "cache-control",
  "accept-ranges",
  "content-range",
  "x-content-type-options",
] as const;

async function proxyMedia(
  request: Request,
  { params }: { params: Promise<{ mediaId: string }> },
) {
  const { mediaId } = await params;
  const method = request.method.toUpperCase();

  const headers = new Headers();
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  const authorization = request.headers.get("authorization");
  if (authorization) headers.set("authorization", authorization);
  // Forward the media element's byte range so Express can answer with 206.
  const range = request.headers.get("range");
  if (range) headers.set("range", range);
  const ifRange = request.headers.get("if-range");
  if (ifRange) headers.set("if-range", ifRange);

  const upstreamUrl = `${expressBase()}/api/media/${encodeURIComponent(mediaId)}/content`;
  const search = new URL(request.url).search;
  let upstream: Response;
  try {
    upstream = await fetch(`${upstreamUrl}${search}`, {
      method,
      headers,
      cache: "no-store",
    });
  } catch (err) {
    console.error(`Proxy ${method} /api/media/${mediaId}/content failed:`, err);
    return Response.json({ error: "Backend unreachable" }, { status: 502 });
  }

  const responseHeaders = new Headers();
  for (const name of PASSTHROUGH_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  return new Response(method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = proxyMedia;
export const HEAD = proxyMedia;
