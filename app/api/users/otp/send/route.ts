import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// POST /api/users/otp/send -> Express POST /api/users/otp/send
export function POST(request: Request) {
  return forward(request, "/api/users/otp/send");
}
