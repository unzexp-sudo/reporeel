import { parseJson } from "@/server/api/request";
import { stepUp } from "@/server/services/admin/mfa";
import { mfaStepUpSchema } from "@/server/services/admin/schemas";
import { adminMembershipGuard, adminJson, verifyOrigin } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const originError = verifyOrigin(request);
  if (originError) return originError;
  return adminMembershipGuard(request, async ({ membership }) => {
    const { code } = await parseJson(request, mfaStepUpSchema);
    await stepUp(membership.userId, membership.sessionId, code);
    return adminJson({ ok: true });
  });
}