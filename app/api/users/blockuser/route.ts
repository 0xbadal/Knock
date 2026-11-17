import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// POST /api/users/blockuser -> Express POST /api/users/blockuser (requireAuth)
export function POST(request: Request) {
  return forward(request, "/api/users/blockuser");
}
