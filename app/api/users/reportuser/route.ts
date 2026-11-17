import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// DELETE /api/users/reportuser -> Express DELETE /api/users/reportuser (requireAuth)
export function DELETE(request: Request) {
  return forward(request, "/api/users/reportuser");
}
