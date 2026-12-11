import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// GET /api/users/contactMedia/:userId -> Express GET /api/users/contactMedia/:userId
export async function GET(
  request: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  const { userId } = await params;
  return forward(request, `/api/users/contactMedia/${encodeURIComponent(userId)}`);
}
