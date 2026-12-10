import { parseJson } from "@/server/api/request";
import { confirmEnrollment } from "@/server/services/admin/mfa";
import { mfaEnrollConfirmSchema } from "@/server/services/admin/schemas";
import { adminMembershipGuard, adminJson, verifyOrigin } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const originError = verifyOrigin(request);
  if (originError) return originError;
  return adminMembershipGuard(request, async ({ membership }) => {
    const { code } = await parseJson(request, mfaEnrollConfirmSchema);
    const { recoveryCodes } = await confirmEnrollment(membership.userId, membership.sessionId, code);
    return adminJson({ recoveryCodes });
  });
}