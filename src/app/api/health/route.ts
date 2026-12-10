import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Liveness probe (spec section 3.6). */
export function GET() {
  return NextResponse.json({ ok: true, uptime: Math.round(process.uptime()) });
}
