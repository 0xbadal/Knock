import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// GET /api/users/userSidebarInfo -> Express GET /api/users/userSidebarInfo (requireAuth)
export function GET(request: Request) {
  return forward(request, "/api/users/userSidebarInfo");
}
