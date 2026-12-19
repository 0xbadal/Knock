import { forward } from "@/app/api/proxy";

// The cursor is a query parameter (`?beforeSeq=…`), not a path segment: the
// Express handler reads `req.query.beforeSeq`. This used to live under
// `history/[cursor]/`, which meant a request to `/api/users/<id>/history`
// matched no route at all and Next answered 404.
export async function GET(
    request: Request,
    { params }: { params: Promise<{ conversationId: string }> },
) {
    const { conversationId } = await params;
    const searchParams = new URL(request.url).searchParams;
    const query = searchParams.toString();

    return forward(
        request,
        `/api/users/${encodeURIComponent(conversationId)}/history${query ? `?${query}` : ""}`,
    );
}
