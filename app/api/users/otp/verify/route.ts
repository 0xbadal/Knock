import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// POST /api/users/otp/verify -> Express POST /api/users/otp/verify
export function POST(request: Request) {
  return forward(request, "/api/users/otp/verify");
}
