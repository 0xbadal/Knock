import { forward } from "@/app/api/proxy";

// run on the Node.js runtime (not Edge).
export const runtime = "nodejs";

// POST /api/users/logout -> Express POST /api/users/logout
export function POST(request: Request) {
  return forward(request, "/api/users/logout");
}
