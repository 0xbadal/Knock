import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// POST /api/users/editContact -> Express POST /api/users/editContact (requireAuth)
export function POST(request: Request) {
  return forward(request, "/api/users/editContact");
}
