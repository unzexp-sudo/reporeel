import { and, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import { Octokit } from "@octokit/rest";
import { db } from "@/server/db";
import { repoRequests, repos, requestVotes } from "@/server/db/schema";
import { env } from "@/lib/env";
import { parseRepoInput } from "@/lib/utils";
import { decodeCursor, encodeCursor, normalizeLimit } from "@/lib/cursor";
import { paginated, type Paginated } from "@/lib/validators/common";
import { ApiError, badRequest, notFound } from "@/server/api/errors";

/**
 * Repo requests (spec sections 5, 9). Free, login required, upvotable. A
 * duplicate request becomes an upvote. The GitHub lookup uses @octokit/rest
 * with an optional public-read token; the worker has its own client.
 */

let octokit: Octokit | null = null;
function getOctokit(): Octokit {
  if (!octokit) {
    octokit = new Octokit({ auth: env().GITHUB_API_TOKEN || undefined });
  }
  return octokit;
}

export type GithubRepoInfo = {
  githubId: number;
  description: string | null;
  stars: number;
  isArchived: boolean;
};

/** Verify a repo exists and is public on GitHub (spec section 5). */
export async function lookupGithubRepo(owner: string, name: string): Promise<GithubRepoInfo> {
  try {
    const { data } = await getOctokit().rest.repos.get({ owner, repo: name });
    if (data.private) {
      throw new ApiError(422, "repo_not_public", "Only public repositories can be requested.");
    }
    return {
      githubId: data.id,
      description: data.description ?? null,
      stars: data.stargazers_count ?? 0,
      isArchived: Boolean(data.archived),
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const status = (error as { status?: number }).status;
    if (status === 404) throw notFound("That repository does not exist on GitHub.");
    throw new ApiError(502, "github_error", "Could not verify that repository with GitHub right now.");
  }
}

export type RequestItem = {
  id: string;
  githubFullName: string;
  description: string | null;
  status: "open" | "accepted" | "declined" | "done";
  voteCount: number;
  createdAt: Date;
  hasVoted: boolean;
};

async function fetchRequest(id: string) {
  const rows = await db.select().from(repoRequests).where(eq(repoRequests.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getRequest(id: string, viewerUserId: string | null): Promise<RequestItem | null> {
  const request = await fetchRequest(id);
  if (!request) return null;
  const [voteRow, repoRow] = await Promise.all([
    viewerUserId
      ? db
          .select({ requestId: requestVotes.requestId })
          .from(requestVotes)
          .where(and(eq(requestVotes.requestId, id), eq(requestVotes.userId, viewerUserId)))
          .limit(1)
      : Promise.resolve([]),
    request.repoId
      ? db.select({ description: repos.description }).from(repos).where(eq(repos.id, request.repoId)).limit(1)
      : Promise.resolve([]),
  ]);
  return {
    id: request.id,
    githubFullName: request.githubFullName,
    description: repoRow[0]?.description ?? null,
    status: request.status,
    voteCount: request.voteCount,
    createdAt: request.createdAt,
    hasVoted: voteRow.length > 0,
  };
}

/**
 * Create a request or, when the repo already has one, upvote it instead
 * (spec section 5: a duplicate becomes an upvote).
 */
export async function createRequest(
  userId: string,
  githubFullName: string,
): Promise<{ request: RequestItem; upvotedExisting: boolean }> {
  const parsed = parseRepoInput(githubFullName);
  if (!parsed) {
    throw badRequest("Enter a GitHub URL or an owner/repo pair.");
  }
  const fullName = `${parsed.owner}/${parsed.name}`;

  const existingRows = await db
    .select()
    .from(repoRequests)
    .where(sql`lower(${repoRequests.githubFullName}) = ${fullName.toLowerCase()}`)
    .limit(1);
  const existing = existingRows[0];

  if (existing) {
    await voteRequest(userId, existing.id);
    return { request: (await getRequest(existing.id, userId))!, upvotedExisting: true };
  }

  const github = await lookupGithubRepo(parsed.owner, parsed.name);
  if (github.isArchived) {
    throw new ApiError(422, "repo_archived", "Archived repositories cannot be requested.");
  }

  const inserted = await db.transaction(async (tx) => {
    const rows = await tx
      .insert(repoRequests)
      .values({
        githubFullName: fullName,
        githubId: github.githubId,
        requestedBy: userId,
        status: "open",
        voteCount: 1,
      })
      .returning({ id: repoRequests.id });
    const id = rows[0]!.id;
    await tx.insert(requestVotes).values({ requestId: id, userId });
    return id;
  });

  return { request: (await getRequest(inserted, userId))!, upvotedExisting: false };
}

export async function voteRequest(userId: string, requestId: string): Promise<RequestItem> {
  const request = await fetchRequest(requestId);
  if (!request) throw notFound("Request not found.");

  await db.transaction(async (tx) => {
    const existing = await tx
      .select({ requestId: requestVotes.requestId })
      .from(requestVotes)
      .where(and(eq(requestVotes.requestId, requestId), eq(requestVotes.userId, userId)))
      .limit(1);
    if (existing.length > 0) return;
    await tx.insert(requestVotes).values({ requestId, userId });
    await tx
      .update(repoRequests)
      .set({ voteCount: sql`${repoRequests.voteCount} + 1`, updatedAt: new Date() })
      .where(eq(repoRequests.id, requestId));
  });

  return (await getRequest(requestId, userId))!;
}

export async function unvoteRequest(userId: string, requestId: string): Promise<RequestItem> {
  const request = await fetchRequest(requestId);
  if (!request) throw notFound("Request not found.");

  await db.transaction(async (tx) => {
    const removed = await tx
      .delete(requestVotes)
      .where(and(eq(requestVotes.requestId, requestId), eq(requestVotes.userId, userId)))
      .returning({ requestId: requestVotes.requestId });
    if (removed.length > 0) {
      await tx
        .update(repoRequests)
        .set({ voteCount: sql`greatest(1, ${repoRequests.voteCount} - 1)`, updatedAt: new Date() })
        .where(eq(repoRequests.id, requestId));
    }
  });

  return (await getRequest(requestId, userId))!;
}

/** "Most requested" list, ordered by vote count (spec section 5). */
export async function listRequests(opts: {
  viewerUserId: string | null;
  cursor?: string;
  limit?: number | string;
}): Promise<Paginated<RequestItem>> {
  const limit = normalizeLimit(opts.limit);
  const cursor = decodeCursor(opts.cursor);

  const conditions = [];
  if (cursor && cursor.sortValue !== null) {
    const value = Number(cursor.sortValue);
    conditions.push(
      or(lt(repoRequests.voteCount, value), and(eq(repoRequests.voteCount, value), lt(repoRequests.id, cursor.id))),
    );
  }

  const rows = await db
    .select()
    .from(repoRequests)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(repoRequests.voteCount), desc(repoRequests.createdAt), desc(repoRequests.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;

  const voteRows = opts.viewerUserId
    ? await db
        .select({ requestId: requestVotes.requestId })
        .from(requestVotes)
        .where(inArrayRequestVotes(opts.viewerUserId, page.map((r) => r.id)))
    : [];

  const votedSet = new Set(voteRows.map((row) => row.requestId));
  const items = await Promise.all(
    page.map(async (row) => {
      const repoRow = row.repoId
        ? (await db.select({ description: repos.description }).from(repos).where(eq(repos.id, row.repoId)).limit(1))[0]
        : undefined;
      return {
        id: row.id,
        githubFullName: row.githubFullName,
        description: repoRow?.description ?? null,
        status: row.status,
        voteCount: row.voteCount,
        createdAt: row.createdAt,
        hasVoted: votedSet.has(row.id),
      };
    }),
  );

  const last = page[page.length - 1];
  const nextCursor =
    hasMore && last ? encodeCursor({ sortValue: last.voteCount, id: last.id }) : null;

  return paginated(items, nextCursor);
}

function inArrayRequestVotes(userId: string, requestIds: string[]) {
  if (requestIds.length === 0) return sql`false`;
  return and(eq(requestVotes.userId, userId), inArray(requestVotes.requestId, requestIds));
}
