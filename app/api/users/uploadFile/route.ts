import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// POST /api/users/uploadFile -> Express DELETE /api/users/uploadFile (requireAuth)
export function POST(request: Request) {
  return forward(request, "/api/users/uploadFile");
}
