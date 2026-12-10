import { exportAuditCsv } from "@/server/services/admin/audit-admin";
import { adminRoute } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("audit.read", "GET", async ({ request }) => {
  const url = new URL(request.url);
  const csv = await exportAuditCsv({
    actor: url.searchParams.get("actor") ?? undefined,
    action: url.searchParams.get("action") ?? undefined,
    targetType: url.searchParams.get("targetType") ?? undefined,
    targetId: url.searchParams.get("targetId") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
  });
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=audit-log.csv",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
});