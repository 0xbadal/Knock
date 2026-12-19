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
  "x-content-type-options",
] as const;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ mediaId: string }> },
) {
  const { mediaId } = await params;

  const headers = new Headers();
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  const authorization = request.headers.get("authorization");
  if (authorization) headers.set("authorization", authorization);

  let upstream: Response;
  try {
    upstream = await fetch(
      `${expressBase()}/api/media/${encodeURIComponent(mediaId)}/content`,
      {
        method: "GET",
        headers,
        cache: "no-store",
      },
    );
  } catch (err) {
    console.error(`Proxy GET /api/media/${mediaId}/content failed:`, err);
    return Response.json({ error: "Backend unreachable" }, { status: 502 });
  }

  const responseHeaders = new Headers();
  for (const name of PASSTHROUGH_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}
