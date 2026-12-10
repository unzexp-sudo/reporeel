import { listVideos, uploadVideo } from "@/server/services/admin/videos-admin";
import { uuidSchema } from "@/lib/validators/common";
import { badRequest } from "@/server/api/errors";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const GET = adminRoute("video.manage", "GET", async ({ request }) => {
  const url = new URL(request.url);
  return adminJson(await listVideos({ cursor: url.searchParams.get("cursor") ?? undefined, limit: url.searchParams.get("limit") ?? undefined, status: url.searchParams.get("status") ?? undefined, q: url.searchParams.get("q") ?? undefined }));
});

export const POST = adminRoute("video.manage", "POST", async ({ context, request, ip }) => {
  const form = await request.formData();
  const repoId = form.get("repoId");
  const file = form.get("file");
  if (typeof repoId !== "string" || !uuidSchema.safeParse(repoId).success) throw badRequest("A valid repoId is required.");
  if (!(file instanceof File)) throw badRequest("A video file is required.");
  const result = await uploadVideo(
    { user: context.user, role: context.role },
    { ip, userAgent: request.headers.get("user-agent") },
    { repoId, filename: file.name, contentType: file.type || "application/octet-stream", size: file.size, body: file.stream() },
  );
  return adminJson(result, 201);
});