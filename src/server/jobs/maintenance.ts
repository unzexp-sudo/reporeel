import { and, asc, desc, eq, gte, inArray, lt, lte } from "drizzle-orm";
import { db } from "@/server/db";
import {
  repos,
  starSnapshots,
} from "@/server/db/schema";
import { events } from "@/server/db/schema";
import { enrichRepos } from "@/server/github/enrich";
import { sendAlert } from "@/server/jobs/alerts";

/** Maintenance job bodies (spec section 13). Idempotent; singleton queues prevent overlap. */

function toDayString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** repos.sync: refresh metadata for approved and published repos in batches of 200. */
export async function syncRepos(): Promise<number> {
  const targets = await db
    .select({
      id: repos.id,
      owner: repos.owner,
      name: repos.name,
      licenseSpdx: repos.licenseSpdx,
      aiMeta: repos.aiMeta,
    })
    .from(repos)
    .where(inArray(repos.status, ["approved", "published"]))
    .orderBy(asc(repos.updatedAt))
    .limit(200);

  if (targets.length === 0) return 0;

  const enriched = await enrichRepos(targets.map((repo) => ({ owner: repo.owner, name: repo.name })));
  const byKey = new Map(enriched.map((repo) => [(repo.owner + "/" + repo.name).toLowerCase(), repo]));

  let updated = 0;
  for (const target of targets) {
    const data = byKey.get((target.owner + "/" + target.name).toLowerCase());
    if (!data) continue;
    const licenseChanged = Boolean(target.licenseSpdx && data.licenseSpdx && target.licenseSpdx !== data.licenseSpdx);
    await db
      .update(repos)
      .set({
        owner: data.owner,
        name: data.name,
        description: data.description,
        homepageUrl: data.homepageUrl,
        language: data.language,
        licenseSpdx: data.licenseSpdx,
        topics: data.topics,
        stars: data.stars,
        forks: data.forks,
        openIssues: data.openIssues,
        isArchived: data.isArchived,
        isFork: data.isFork,
        ghPushedAt: data.pushedAt ? new Date(data.pushedAt) : null,
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
        ...(licenseChanged
          ? { aiMeta: { ...(target.aiMeta as object), license_changed: true } }
          : {}),
      })
      .where(eq(repos.id, target.id));
    updated += 1;
  }
  return updated;
}

/** stars.snapshot: record today's stars and refresh the 1d/7d/30d deltas. */
export async function snapshotStars(): Promise<number> {
  const targets = await db
    .select({ id: repos.id, stars: repos.stars, forks: repos.forks, status: repos.status, aiScore: repos.aiScore })
    .from(repos)
    .where(inArray(repos.status, ["published", "approved", "candidate"]));

  const today = toDayString(new Date());
  let recorded = 0;
  for (const repo of targets) {
    if (repo.status === "candidate" && Number(repo.aiScore ?? 0) < 4) continue;
    await db
      .insert(starSnapshots)
      .values({ repoId: repo.id, day: today, stars: repo.stars, forks: repo.forks })
      .onConflictDoNothing();
    recorded += 1;

    const snapshots = await db
      .select({ day: starSnapshots.day, stars: starSnapshots.stars })
      .from(starSnapshots)
      .where(
        and(
          eq(starSnapshots.repoId, repo.id),
          gte(starSnapshots.day, toDayString(new Date(Date.now() - 31 * 86_400_000))),
        ),
      )
      .orderBy(desc(starSnapshots.day));

    const starsOn = (daysAgo: number): number | null => {
      const targetDay = toDayString(new Date(Date.now() - daysAgo * 86_400_000));
      const found = snapshots.find((snapshot) => snapshot.day <= targetDay);
      return found ? found.stars : null;
    };
    const base = snapshots[0]?.stars ?? repo.stars;
    const one = starsOn(1);
    const seven = starsOn(7);
    const thirty = starsOn(30);
    await db
      .update(repos)
      .set({
        starsDelta1d: one != null ? base - one : 0,
        starsDelta7d: seven != null ? base - seven : 0,
        starsDelta30d: thirty != null ? base - thirty : 0,
        updatedAt: new Date(),
      })
      .where(eq(repos.id, repo.id));
  }
  return recorded;
}

/** events.prune: delete raw events older than 90 days. */
export async function pruneEvents(): Promise<number> {
  const cutoff = new Date(Date.now() - 90 * 86_400_000);
  const result = await db.delete(events).where(lt(events.ts, cutoff)).returning({ id: events.id });
  return result.length;
}

/** repos.health: flag archived, stale (no push in 12 months) and license-changed repos. */
export async function healthCheck(): Promise<number> {
  const targets = await db
    .select({
      id: repos.id,
      owner: repos.owner,
      name: repos.name,
      isArchived: repos.isArchived,
      ghPushedAt: repos.ghPushedAt,
      aiMeta: repos.aiMeta,
    })
    .from(repos)
    .where(inArray(repos.status, ["published", "approved"]));

  const staleCutoff = Date.now() - 365 * 86_400_000;
  const problems: string[] = [];
  for (const repo of targets) {
    const flags: string[] = [];
    if (repo.isArchived) flags.push("archived");
    if (!repo.ghPushedAt || repo.ghPushedAt.getTime() < staleCutoff) flags.push("stale");
    const meta = repo.aiMeta as { license_changed?: boolean } | null;
    if (meta?.license_changed) flags.push("license_changed");
    if (flags.length > 0) {
      problems.push(repo.owner + "/" + repo.name + " (" + flags.join(", ") + ")");
      await db
        .update(repos)
        .set({ aiMeta: { ...(repo.aiMeta as object), health_flags: flags } })
        .where(eq(repos.id, repo.id));
    }
  }
  if (problems.length > 0) {
    await sendAlert("repos.health flagged repos", {
      count: String(problems.length),
      repos: problems.slice(0, 20).join(", "),
    });
  }
  return problems.length;
}

/** spike.detect: alert when 1d gain is >=200 and >=3x the prior 14-day average. */
export async function detectSpikes(): Promise<number> {
  const targets = await db
    .select({ id: repos.id, owner: repos.owner, name: repos.name, starsDelta1d: repos.starsDelta1d })
    .from(repos)
    .where(and(eq(repos.status, "published"), gte(repos.starsDelta1d, 200)));

  let spikes = 0;
  for (const repo of targets) {
    const snapshots = await db
      .select({ stars: starSnapshots.stars })
      .from(starSnapshots)
      .where(and(eq(starSnapshots.repoId, repo.id), lt(starSnapshots.day, toDayString(new Date()))))
      .orderBy(desc(starSnapshots.day))
      .limit(15);
    if (snapshots.length < 2) continue;
    const avgDaily = (snapshots[0]!.stars - snapshots[snapshots.length - 1]!.stars) / snapshots.length;
    if (repo.starsDelta1d >= avgDaily * 3) {
      spikes += 1;
      await sendAlert("spike.detect: unusual star growth", {
        repo: repo.owner + "/" + repo.name,
        starsDelta1d: String(repo.starsDelta1d),
        priorDailyAvg: avgDaily.toFixed(1),
      });
    }
  }
  return spikes;
}

import { count } from "drizzle-orm";
import { lookup } from "node:dns/promises";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { repoRequests, videos } from "@/server/db/schema";
import { isLocalStub, LOCAL_MEDIA_ROOT } from "@/server/media/storage";
import { todaySpendUsd } from "@/server/ai/usage";
import { env } from "@/lib/env";

/** requests.autoclose: mark requests done when their repo is published. */
export async function autocloseRequests(): Promise<number> {
  const published = await db.select({ id: repos.id }).from(repos).where(eq(repos.status, "published"));
  if (published.length === 0) return 0;
  const ids = published.map((repo) => repo.id);
  const result = await db
    .update(repoRequests)
    .set({ status: "done", updatedAt: new Date() })
    .where(inArray(repoRequests.repoId, ids))
    .returning({ id: repoRequests.id });
  return result.length;
}

/** candidates.unsnooze: return snoozed candidates whose date has passed. */
export async function unsnoozeCandidates(): Promise<number> {
  const result = await db
    .update(repos)
    .set({ status: "candidate", snoozedUntil: null, updatedAt: new Date() })
    .where(and(eq(repos.status, "snoozed"), lte(repos.snoozedUntil, new Date())))
    .returning({ id: repos.id });
  return result.length;
}

function isPrivateAddress(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (ip === "127.0.0.1" || ip === "::1" || ip.startsWith("0.")) return true;
  if (ip.includes(":")) {
    if (lower === "::1") return true;
    if (lower.startsWith("fe80:")) return true;
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
    if (lower.startsWith("::ffff:127.")) return true;
    if (lower.startsWith("::ffff:10.") || lower.startsWith("::ffff:192.168.")) return true;
    if (lower.startsWith("::ffff:172.")) return true;
    return false;
  }
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4) return true;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b! >= 16 && b! <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b! >= 64 && b! <= 127) return true;
  return false;
}

async function checkUrl(url: string): Promise<{ ok: boolean; status: number | null }> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, status: null };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return { ok: false, status: null };
  try {
    const addresses = await lookup(parsed.hostname, { all: true });
    if (addresses.length === 0) return { ok: false, status: null };
    for (const address of addresses) {
      if (isPrivateAddress(address.address)) return { ok: false, status: null };
    }
  } catch {
    return { ok: false, status: null };
  }
  try {
    const response = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(8000) });
    return { ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: null };
  }
}

/** links.check: HEAD-check homepage and demo links, refusing private/loopback. */
export async function checkLinks(): Promise<number> {
  const targets = await db
    .select({ id: repos.id, homepageUrl: repos.homepageUrl, demoUrl: repos.demoUrl, aiMeta: repos.aiMeta })
    .from(repos)
    .where(eq(repos.status, "published"));

  let failures = 0;
  for (const repo of targets) {
    const links: Record<string, { ok: boolean; status: number | null }> = {};
    if (repo.homepageUrl) {
      links.homepage = await checkUrl(repo.homepageUrl);
      if (!links.homepage.ok) failures += 1;
    }
    if (repo.demoUrl) {
      links.demo = await checkUrl(repo.demoUrl);
      if (!links.demo.ok) failures += 1;
    }
    await db
      .update(repos)
      .set({ aiMeta: { ...(repo.aiMeta as object), link_checks: links } })
      .where(eq(repos.id, repo.id));
  }
  return failures;
}

/** media.orphan_sweep: delete unreferenced local media dirs older than 7 days. */
export async function sweepOrphans(): Promise<number> {
  if (!isLocalStub()) return 0;
  const videoRows = await db.select({ id: videos.id }).from(videos);
  const referenced = new Set(videoRows.map((video) => video.id));
  const dir = join(LOCAL_MEDIA_ROOT, "videos");
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  const cutoff = Date.now() - 7 * 86_400_000;
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (referenced.has(entry.name)) continue;
    const dirPath = join(dir, entry.name);
    try {
      const info = await stat(dirPath);
      if (info.mtimeMs < cutoff) {
        await rm(dirPath, { recursive: true, force: true });
        removed += 1;
      }
    } catch {
      // ignore stat failures
    }
  }
  return removed;
}

function findPgDump(): string | null {
  const candidates = [
    "/opt/homebrew/bin/pg_dump",
    "/usr/local/bin/pg_dump",
    "/usr/bin/pg_dump",
    "/opt/homebrew/opt/postgresql@17/bin/pg_dump",
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  const probe = spawnSync("sh", ["-c", "command -v pg_dump"], { encoding: "utf8" });
  const path = probe.stdout?.trim();
  return path && path.length > 0 ? path : null;
}

const BACKUP_ROOT = join(process.cwd(), ".local-backups");

async function putBackup(key: string, bytes: Buffer): Promise<void> {
  if (isLocalStub()) {
    const target = join(BACKUP_ROOT, key);
    await mkdir(join(target, ".."), { recursive: true });
    await import("node:fs/promises").then((fs) => fs.writeFile(target, bytes));
    return;
  }
  const config = env();
  const client = new S3Client({
    endpoint: config.S3_ENDPOINT,
    region: config.S3_REGION,
    forcePathStyle: true,
    credentials: { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY },
  });
  await client.send(
    new PutObjectCommand({ Bucket: config.S3_BUCKET_BACKUPS, Key: key, Body: bytes, ContentType: "application/octet-stream" }),
  );
}

/** backup.pgdump: custom-format dump to the backups bucket, with retention. */
export async function backupPgDump(): Promise<string | null> {
  const pgDump = findPgDump();
  if (!pgDump) {
    console.log("[backup] pg_dump not available; skipping database backup (no-op).");
    return null;
  }
  const now = new Date();
  const key =
    "db/" + now.getUTCFullYear() + "/" + String(now.getUTCMonth() + 1).padStart(2, "0") + "/" + String(now.getUTCDate()).padStart(2, "0") + ".dump";
  const tmp = join(tmpdir(), "reporeel-" + Date.now() + ".dump");
  try {
    const config = env();
    const run = spawnSync(pgDump, ["-Fc", "-d", config.DATABASE_URL, "-f", tmp], { encoding: "utf8", timeout: 120_000 });
    if (run.status !== 0) throw new Error((run.stderr ?? "").slice(-1000));
    const bytes = await readFile(tmp);
    if (bytes.length === 0) {
      await sendAlert("backup.pgdump produced an empty dump");
      return null;
    }
    await putBackup(key, bytes);
    await enforceBackupRetention();
    return key;
  } catch (error) {
    await sendAlert("backup.pgdump failed", { error: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    await rm(tmp, { force: true });
  }
}

/** Keep 14 daily and 8 weekly (Sunday) dumps, local-stub only. */
async function enforceBackupRetention(): Promise<void> {
  if (!isLocalStub()) return;
  const dbRoot = join(BACKUP_ROOT, "db");
  const files: { name: string; path: string; mtimeMs: number; isSunday: boolean }[] = [];
  const walk = async (dir: string): Promise<void> => {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith(".dump")) {
        const info = await stat(full);
        const day = new Date(info.mtimeMs);
        files.push({ name: entry.name, path: full, mtimeMs: info.mtimeMs, isSunday: day.getUTCDay() === 0 });
      }
    }
  };
  await walk(dbRoot);
  files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const daily = files.filter((file) => !file.isSunday);
  const weekly = files.filter((file) => file.isSunday);
  const doomed = [...daily.slice(14), ...weekly.slice(8)];
  for (const file of doomed) await rm(file.path, { force: true });
}

/** alerts.digest: post a daily summary to the webhook. */
export async function alertsDigest(): Promise<void> {
  const since = new Date(Date.now() - 86_400_000);
  const [candidateRows, publishRows, failureRows] = await Promise.all([
    db.select({ c: count() }).from(repos).where(and(eq(repos.status, "candidate"), gte(repos.createdAt, since))),
    db.select({ c: count() }).from(videos).where(and(eq(videos.status, "published"), gte(videos.publishedAt, since))),
    db.select({ c: count() }).from(videos).where(and(eq(videos.status, "failed"), gte(videos.updatedAt, since))),
  ]);
  const spend = await todaySpendUsd();
  await sendAlert("Daily digest", {
    newCandidates: String(Number(candidateRows[0]?.c ?? 0)),
    publishes: String(Number(publishRows[0]?.c ?? 0)),
    failures: String(Number(failureRows[0]?.c ?? 0)),
    aiSpendUsd: spend.toFixed(4),
  });
}

