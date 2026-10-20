import { forward } from "@/app/api/proxy";

export const runtime = "nodejs";

// GET /api/users/userContactInfo -> Express GET /api/users/userContactInfo.
//
// NOTE: app/api/lib/data.tsx calls this with GET, but the Express handler in
// api/controller/routes/data-route.ts is declared with `.post(...)` and never
// responds. Both sides must be aligned before this endpoint works.
export function GET(request: Request) {
  return forward(request, "/api/users/userContactInfo");
}
