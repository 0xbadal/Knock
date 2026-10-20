import { forward } from "@/app/api/proxy";

// Prisma and argon2 are native, server-only dependencies, so this handler must
// run on the Node.js runtime (not Edge).
export const runtime = "nodejs";

// app/api/users/login/route.ts -> POST /api/users/login automatically.
// POST /api/users/login -> Express POST /api/users/login
export function POST(request: Request) {
  return forward(request, "/api/users/login");
}
