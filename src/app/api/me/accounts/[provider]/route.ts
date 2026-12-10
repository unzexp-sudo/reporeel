import { type NextRequest } from "next/server";
import { withErrorHandling } from "@/server/api/errors";
import { enforceRateLimit } from "@/server/api/request";
import { jsonOk } from "@/server/api/errors";
import { requireUser } from "@/server/auth/session";
import { unlinkAccount } from "@/server/services/profiles";

export const dynamic = "force-dynamic";

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ provider: string }> }) => {
    const user = await requireUser();
    const limited = await enforceRateLimit(request, "userMutation", user.id);
    if (limited) return limited;
    const { provider } = await params;
    const accounts = await unlinkAccount(user.id, provider);
    return jsonOk({ accounts });
  },
);
