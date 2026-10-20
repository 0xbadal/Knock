import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// POST /api/users/number -> Express POST /api/users/number (requireAuth)
export function POST(request: Request) {
  return forward(request, "/api/users/number");
}
