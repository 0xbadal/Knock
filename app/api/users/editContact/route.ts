import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// PATCH /api/users/editContact -> Express PATCH /api/users/editContact (requireAuth)
export function PATCH(request: Request) {
  return forward(request, "/api/users/editContact");
}
