import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// GET /api/users/retriveMedia/:id -> Express GET /api/users/retriveMedia/:id
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return forward(request, `/api/users/retriveMedia/${encodeURIComponent(id)}`);
}
