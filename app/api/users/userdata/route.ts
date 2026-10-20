import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// GET /api/users/userdata -> Express GET /api/users/userdata (requireAuth)
export function GET(request: Request) {
  return forward(request, "/api/users/userdata");
}
