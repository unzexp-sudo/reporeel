import { NextResponse } from "next/server";
import { withErrorHandling } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { exportUserData } from "@/server/services/profiles";

export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async () => {
  const user = await requireUser();
  const data = await exportUserData(user.id);
  return new NextResponse(JSON.stringify(data, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="reporeel-data.json"',
    },
  });
});
