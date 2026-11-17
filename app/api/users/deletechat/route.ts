import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// DELETE /api/users/deletechat -> Express DELETE /api/users/deletechat (requireAuth)
export function DELETE(request: Request) {
  return forward(request, "/api/users/deletechat");
}
