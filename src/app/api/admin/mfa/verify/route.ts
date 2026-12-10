import { parseJson } from "@/server/api/request";
import { verifySession } from "@/server/services/admin/mfa";
import { mfaVerifySchema } from "@/server/services/admin/schemas";
import { adminMembershipGuard, adminJson, verifyOrigin } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const originError = verifyOrigin(request);
  if (originError) return originError;
  return adminMembershipGuard(request, async ({ membership }) => {
    const { code, recovery } = await parseJson(request, mfaVerifySchema);
    await verifySession(membership.userId, membership.sessionId, code, recovery ?? false);
    return adminJson({ ok: true });
  });
}