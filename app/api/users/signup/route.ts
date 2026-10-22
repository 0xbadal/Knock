import { forward } from "@/app/api/proxy";

// Prisma and argon2 are native, server-only dependencies, so this handler must
// run on the Node.js runtime (not Edge).
export const runtime = "nodejs";

// app/api/users/signup/route.ts -> POST /api/users/signup automatically.
// POST /api/users/signup -> Express POST /api/users/signup
export function POST(request: Request) {
  return forward(request, "/api/users/signup");
}
