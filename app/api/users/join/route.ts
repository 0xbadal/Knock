import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// POST /api/users/join -> Express POST /api/users/join (requireAuth)
export function POST(request: Request) {
  return forward(request, "/api/users/join");
}
