import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// GET /api/users/link -> Express GET /api/users/link (requireAuth)
export function GET(request: Request) {
  return forward(request, "/api/users/link");
}
