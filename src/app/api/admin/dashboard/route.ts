import { getDashboard } from "@/server/services/admin/dashboard-admin";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("dashboard.read", "GET", async () => adminJson(await getDashboard()));