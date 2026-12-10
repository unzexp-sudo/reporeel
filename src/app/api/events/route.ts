import { type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/server/api/errors";
import { parseJson, enforceRateLimit } from "@/server/api/request";
import { getCurrentUser } from "@/server/auth/session";
import { eventInputSchema, isBotUserAgent, sanitizeProps, writeEvents, type EventRow } from "@/server/services/events";
import { STORAGE_KEYS } from "@/lib/constants";

export const dynamic = "force-dynamic";

const schema = z.object({
  events: z.array(eventInputSchema).max(20),
});

const ANON_MAX_AGE = 60 * 60 * 24 * 365;

export const POST = withErrorHandling(async (request: NextRequest) => {
  // Drop known bots by user agent (spec section 9).
  if (isBotUserAgent(request.headers.get("user-agent"))) {
    return new Response(null, { status: 202 });
  }

  const limited = await enforceRateLimit(request, "events");
  if (limited) return limited;

  const body = await parseJson(request, schema);
  const user = await getCurrentUser();

  // First-party anon id cookie for anonymous analytics.
  let anonId = request.cookies.get(STORAGE_KEYS.anonId)?.value || null;
  const createdAnon = !anonId;
  if (createdAnon) anonId = crypto.randomUUID();

  const referrer = request.headers.get("referer")?.slice(0, 500) ?? null;

  const rows: EventRow[] = body.events.map((event) => ({
    type: event.type,
    repoId: event.repoId ?? null,
    userId: user?.id ?? null,
    anonId,
    props: sanitizeProps(event.type, event.props),
    referrer: event.referrer ?? referrer,
    utm: event.utm ?? null,
  }));

  await writeEvents(rows);

  const response = new Response(null, { status: 202 });
  if (createdAnon) {
    response.headers.set(
      "Set-Cookie",
      `${STORAGE_KEYS.anonId}=${anonId}; Path=/; Max-Age=${ANON_MAX_AGE}; SameSite=Lax`,
    );
  }
  return response;
});
