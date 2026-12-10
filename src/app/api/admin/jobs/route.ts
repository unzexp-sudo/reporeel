import { getJobsOverview } from "@/server/services/admin/jobs-admin";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("jobs.read", "GET", async () => adminJson(await getJobsOverview()));