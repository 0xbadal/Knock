import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// GET /api/users/otp/status -> Express GET /api/users/otp/status
export function GET(request: Request) {
  return forward(request, "/api/users/otp/status");
}
