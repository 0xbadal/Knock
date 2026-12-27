import { forward } from "@/app/api/proxy";

// Prisma and argon2 are server-only dependencies, so this handler must run on
// the Node.js runtime (not Edge).
export const runtime = "nodejs";

// POST /api/users/resetPassword -> Express POST /api/users/resetPassword
export function POST(request: Request) {
  return forward(request, "/api/users/resetPassword");
}
