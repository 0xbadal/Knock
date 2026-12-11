import { NextResponse } from "next/server";

export const runtime = "nodejs";

// A contact id is required; the real handler lives at contactMedia/[userId].
export function GET() {
  return NextResponse.json(
    { success: false, error: "userId is required" },
    { status: 400 },
  );
}
