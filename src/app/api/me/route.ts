import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { parseJson, enforceRateLimit } from "@/server/api/request";
import { jsonNoContent, jsonOk } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { deleteAccount, getConnectedAccounts, getOwnProfile, updateProfile } from "@/server/services/profiles";
import { SITE_LIMITS } from "@/lib/constants";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  displayName: z.string().max(80).nullable().optional(),
  bio: z.string().max(SITE_LIMITS.bioMaxLength).nullable().optional(),
  username: z
    .string()
    .min(SITE_LIMITS.usernameMin)
    .max(SITE_LIMITS.usernameMax)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  isPublic: z.boolean().optional(),
});

export const GET = withErrorHandling(async () => {
  const user = await requireUser();
  const [profile, accounts] = await Promise.all([getOwnProfile(user.id), getConnectedAccounts(user.id)]);
  return jsonOk({ profile, accounts });
});

export const PATCH = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const limited = await enforceRateLimit(request, "userMutation", user.id);
  if (limited) return limited;
  const body = await parseJson(request, patchSchema);
  const profile = await updateProfile(user.id, {
    displayName: body.displayName,
    bio: body.bio,
    username: body.username,
    isPublic: body.isPublic,
  });
  return jsonOk({ profile });
});

export const DELETE = withErrorHandling(async () => {
  const user = await requireUser();
  await deleteAccount(user.id);
  return jsonNoContent();
});
