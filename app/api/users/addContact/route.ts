import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// POST /api/users/addContact -> Express POST /api/users/addContact (requireAuth)
export function POST(request: Request) {
  return forward(request, "/api/users/addContact");
}
