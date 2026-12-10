import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, normalize, sep } from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { env } from "@/lib/env";

/**
 * One storage seam (spec section 3.4). In production this is the private
 * Railway bucket over S3. In local development `S3_LOCAL_STUB=true` writes to
 * `.local-media/` and serves files through /api/media so the whole app works
 * without MinIO or a container runtime.
 */

export const LOCAL_MEDIA_ROOT = join(process.cwd(), ".local-media");
export const LOCAL_MEDIA_PREFIX = "/api/media/";

let s3Client: S3Client | null = null;

export function isLocalStub(): boolean {
  return env().S3_LOCAL_STUB || env().NODE_ENV === "test";
}

export type MediaDriver = "local" | "db" | "s3";

/**
 * Which backend serves media. "local" is development (.local-media), "db" keeps
 * small fixture assets in Postgres for staging deploys without a bucket, and
 * "s3" is the production path (Railway Buckets, presigned URLs).
 */
export function mediaDriver(): MediaDriver {
  if (isLocalStub()) return "local";
  return env().MEDIA_DRIVER === "db" ? "db" : "s3";
}

/** True when media is served by this app at /api/media/... instead of S3. */
export function usesAppMediaRoute(): boolean {
  return mediaDriver() !== "s3";
}

function getS3(): S3Client {
  if (!s3Client) {
    const config = env();
    s3Client = new S3Client({
      endpoint: config.S3_ENDPOINT,
      region: config.S3_REGION,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.S3_ACCESS_KEY_ID,
        secretAccessKey: config.S3_SECRET_ACCESS_KEY,
      },
    });
  }
  return s3Client;
}

function safeKey(key: string): string {
  const normalized = normalize(key).replace(/^\.\.(\/|\\|$)/, "");
  if (normalized.startsWith("..") || normalized.includes(`..${sep}`)) {
    throw new Error(`Unsafe storage key: ${key}`);
  }
  return normalized.replace(/^[/\\]+/, "");
}

function localPath(key: string): string {
  return join(LOCAL_MEDIA_ROOT, safeKey(key));
}

export async function putObject(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string,
  cacheControl = "public, max-age=31536000, immutable",
): Promise<void> {
  if (mediaDriver() === "local") {
    const target = localPath(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, body);
    return;
  }
  if (mediaDriver() === "db") {
    const { getDb } = await import("@/server/db");
    const { mediaObjects } = await import("@/server/db/schema");
    const bytes = Buffer.from(body);
    await getDb()
      .insert(mediaObjects)
      .values({ key: safeKey(key), bytes, contentType, sizeBytes: bytes.byteLength })
      .onConflictDoUpdate({
        target: mediaObjects.key,
        set: { bytes, contentType, sizeBytes: bytes.byteLength },
      });
    return;
  }
  await getS3().send(
    new PutObjectCommand({
      Bucket: env().S3_BUCKET_MEDIA,
      Key: safeKey(key),
      Body: body,
      ContentType: contentType,
      CacheControl: cacheControl,
    }),
  );
}

export async function putObjectFromFile(
  key: string,
  filePath: string,
  contentType: string,
): Promise<void> {
  const bytes = await readFile(filePath);
  await putObject(key, bytes, contentType);
}

/** Multipart upload for admin video uploads (spec section 3.4). */
export async function uploadStream(
  key: string,
  body: Readable | ReadableStream | Buffer,
  contentType: string,
  contentLength?: number,
): Promise<void> {
  if (mediaDriver() !== "s3") {
    const chunks: Buffer[] = [];
    if (body instanceof Readable) {
      for await (const chunk of body) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
      }
    } else if (body instanceof ReadableStream) {
      const reader = body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(Buffer.from(value));
      }
    } else {
      chunks.push(Buffer.from(body));
    }
    await putObject(key, Buffer.concat(chunks), contentType, "private, max-age=0");
    return;
  }

  const upload = new Upload({
    client: getS3(),
    params: {
      Bucket: env().S3_BUCKET_MEDIA,
      Key: safeKey(key),
      Body: body as never,
      ContentType: contentType,
      CacheControl: "private, max-age=0",
      ContentLength: contentLength,
    },
    queueSize: 3,
    partSize: 5 * 1024 * 1024,
  });
  await upload.done();
}

export async function getObjectBytes(key: string): Promise<Buffer> {
  if (mediaDriver() === "local") {
    return readFile(localPath(key));
  }
  if (mediaDriver() === "db") {
    const row = await readDbObject(key);
    return row.bytes;
  }
  const response = await getS3().send(
    new GetObjectCommand({ Bucket: env().S3_BUCKET_MEDIA, Key: safeKey(key) }),
  );
  const body = response.Body as { transformToByteArray: () => Promise<Uint8Array> };
  return Buffer.from(await body.transformToByteArray());
}

export function getObjectReadStream(key: string): Readable {
  if (isLocalStub()) {
    return createReadStream(localPath(key));
  }
  throw new Error("Use getObjectBytes for S3 objects; streaming is only available locally.");
}

export async function objectExists(key: string): Promise<boolean> {
  if (mediaDriver() === "local") {
    try {
      await stat(localPath(key));
      return true;
    } catch {
      return false;
    }
  }
  if (mediaDriver() === "db") {
    try {
      await readDbObject(key);
      return true;
    } catch {
      return false;
    }
  }
  try {
    await getS3().send(
      new HeadObjectCommand({ Bucket: env().S3_BUCKET_MEDIA, Key: safeKey(key) }),
    );
    return true;
  } catch {
    return false;
  }
}

export async function deleteObject(key: string): Promise<void> {
  if (mediaDriver() === "local") {
    await rm(localPath(key), { force: true });
    return;
  }
  if (mediaDriver() === "db") {
    const { getDb } = await import("@/server/db");
    const { mediaObjects } = await import("@/server/db/schema");
    const { eq } = await import("drizzle-orm");
    await getDb().delete(mediaObjects).where(eq(mediaObjects.key, safeKey(key)));
    return;
  }
  await getS3().send(
    new DeleteObjectCommand({ Bucket: env().S3_BUCKET_MEDIA, Key: safeKey(key) }),
  );
}

export async function deleteLocalPrefix(prefix: string): Promise<void> {
  await rm(localPath(prefix), { force: true, recursive: true });
}

async function readDbObject(key: string): Promise<{ bytes: Buffer; contentType: string }> {
  const { getDb } = await import("@/server/db");
  const { mediaObjects } = await import("@/server/db/schema");
  const { eq } = await import("drizzle-orm");
  const rows = await getDb()
    .select({ bytes: mediaObjects.bytes, contentType: mediaObjects.contentType })
    .from(mediaObjects)
    .where(eq(mediaObjects.key, safeKey(key)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new Error("media object not found: " + key);
  return { bytes: Buffer.from(row.bytes), contentType: row.contentType };
}

/**
 * Used by the /api/media route when media is served by the app (local stub or
 * the Postgres driver).
 */
export async function readLocalObject(key: string): Promise<{ bytes: Buffer; contentType: string }> {
  const safe = safeKey(key);
  if (mediaDriver() === "db") return readDbObject(safe);
  const bytes = await readFile(localPath(safe));
  return { bytes, contentType: contentTypeFor(safe) };
}

export function contentTypeFor(key: string): string {
  const ext = key.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "mp4":
      return "video/mp4";
    case "webm":
      return "video/webm";
    case "mov":
      return "video/quicktime";
    case "webp":
      return "image/webp";
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "vtt":
      return "text/vtt";
    default:
      return "application/octet-stream";
  }
}

export const BUCKETS = {
  media: () => env().S3_BUCKET_MEDIA,
  backups: () => env().S3_BUCKET_BACKUPS,
} as const;