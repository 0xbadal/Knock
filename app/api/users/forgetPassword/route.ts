import { forward } from "@/app/api/proxy";

// Prisma and Resend are server-only dependencies, so this handler must run on
// the Node.js runtime (not Edge).
export const runtime = "nodejs";

// POST /api/users/forgetPassword -> Express POST /api/users/forgetPassword
export function POST(request: Request) {
  return forward(request, "/api/users/forgetPassword");
}
