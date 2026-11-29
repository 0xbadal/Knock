import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// POST /api/users/retriveMedia -> Express DELETE /api/users/retriveMedia (requireAuth)
export function POST(request: Request) {
  return forward(request, "/api/users/retriveMedia");
}
