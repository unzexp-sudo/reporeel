import { getCurrentUser } from "@/server/auth/session";
import { CAPABILITIES, ROLE_CAPABILITIES } from "@/server/auth/permissions";
import { hasStepUp, isLockedOut, isMfaVerified } from "@/server/auth/admin-mfa";
import { adminMembershipGuard, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return adminMembershipGuard(request, async ({ membership }) => {
    const [user, mfaVerified, stepUpVerified, locked] = await Promise.all([
      getCurrentUser(),
      isMfaVerified(membership.sessionId),
      hasStepUp(membership.sessionId),
      isLockedOut(membership.userId),
    ]);
    return adminJson({
      user: user
        ? { id: user.id, email: user.email, name: user.displayName ?? user.username, image: user.avatarUrl }
        : null,
      role: membership.role,
      capabilities: (ROLE_CAPABILITIES[membership.role as keyof typeof ROLE_CAPABILITIES] ?? []) as readonly string[],
      allCapabilities: CAPABILITIES as readonly string[],
      mfaEnrolled: membership.totpEnrolled,
      mfaVerified,
      stepUpVerified,
      locked,
    });
  });
}