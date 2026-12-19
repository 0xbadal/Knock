import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// POST|DELETE /api/users/unblockuser -> Express /api/users/unblockuser (requireAuth)
export function POST(request: Request) {
  return forward(request, "/api/users/unblockuser");
}

export function DELETE(request: Request) {
  return forward(request, "/api/users/unblockuser");
}
