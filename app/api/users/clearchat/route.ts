import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// DELETE /api/users/clearchat -> Express DELETE /api/users/clearchat (requireAuth)
export function DELETE(request: Request) {
  return forward(request, "/api/users/clearchat");
}
