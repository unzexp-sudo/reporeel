import { bulkImport } from "@/server/services/admin/videos-admin";
import { badRequest } from "@/server/api/errors";
import { adminRoute, adminJson } from "@/app/api/admin/_lib";

export const dynamic = "force-dynamic";

export const POST = adminRoute("video.manage", "POST", async ({ context, request, ip }) => {
  const form = await request.formData();
  const files: { filename: string; contentType: string; size: number; body: ReadableStream | Buffer }[] = [];
  for (const [key, value] of form.entries()) {
    if (value instanceof File) files.push({ filename: value.name, contentType: value.type || "application/octet-stream", size: value.size, body: value.stream() });
    else void key;
  }
  if (files.length === 0) throw badRequest("At least one video file is required.");
  const result = await bulkImport({ user: context.user, role: context.role }, { ip, userAgent: request.headers.get("user-agent") }, files);
  return adminJson(result);
});