import { getCurrentUser } from "@/server/auth/session";
import { ApiError } from "@/server/api/errors";
import { beginEnrollment } from "@/server/services/admin/mfa";
import { adminMembershipGuard, adminJson, verifyOrigin } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const originError = verifyOrigin(request);
  if (originError) return originError;
  return adminMembershipGuard(request, async ({ membership }) => {
    if (membership.totpEnrolled) throw new ApiError(400, "already_enrolled", "Two-factor authentication is already set up.");
    const user = await getCurrentUser();
    const email = user?.email ?? "admin";
    const enrollment = await beginEnrollment(membership.sessionId, email);
    return adminJson(enrollment);
  });
}