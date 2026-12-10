import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeDb, db } from "@/server/db";
import {
  adminMembers,
  authAccount,
  authSession,
  authUser,
  favorites,
  listItems,
  lists,
  profiles,
  repos,
  repoRequests,
  requestVotes,
} from "@/server/db/schema";

/**
 * Account deletion (spec §6, M1): hard-deletes profile, favourites, lists,
 * admin membership, auth rows and request votes, while anonymising (set null)
 * the requester on repo_requests. Verified here via the FK cascade rules.
 */
let userId = "";
let repoId = "";
let listId = "";
let requestId = "";

beforeAll(async () => {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
  userId = "itest-user-" + suffix;

  await db.insert(authUser).values({ id: userId, name: "itest", email: "itest-" + suffix + "@example.com" });
  await db.insert(profiles).values({ userId, username: "itest-" + suffix });
  await db.insert(adminMembers).values({ userId, role: "analyst" });
  await db.insert(authAccount).values({ id: "acct-" + suffix, accountId: "gh-1", providerId: "github", userId });
  await db.insert(authSession).values({ id: "sess-" + suffix, token: "tok-" + suffix, expiresAt: new Date(Date.now() + 864e5), userId });

  const [repo] = await db
    .insert(repos)
    .values({ githubId: 81_000_000_000 + Math.floor(Math.random() * 1_000_000), owner: "itest" + suffix, name: "cascade-repo" })
    .returning({ id: repos.id });
  repoId = repo.id;

  await db.insert(favorites).values({ userId, repoId });

  const [list] = await db.insert(lists).values({ userId, title: "itest list" }).returning({ id: lists.id });
  listId = list.id;
  await db.insert(listItems).values({ listId, repoId, position: 0 });

  const [req] = await db
    .insert(repoRequests)
    .values({ githubFullName: "itest" + suffix + "/wanted-repo", requestedBy: userId })
    .returning({ id: repoRequests.id });
  requestId = req.id;
  await db.insert(requestVotes).values({ requestId, userId });
});

afterAll(async () => {
  // Clean up the rows that are NOT cascaded away: the request and the repo.
  await db.delete(repoRequests).where(eq(repoRequests.id, requestId));
  await db.delete(repos).where(eq(repos.id, repoId));
  await closeDb();
});

describe("account deletion cascades (spec §6)", () => {
  it("hard-deletes dependent rows when the user is removed", async () => {
    await db.delete(authUser).where(eq(authUser.id, userId));

    expect((await db.select().from(profiles).where(eq(profiles.userId, userId))).length).toBe(0);
    expect((await db.select().from(adminMembers).where(eq(adminMembers.userId, userId))).length).toBe(0);
    expect((await db.select().from(authAccount).where(eq(authAccount.userId, userId))).length).toBe(0);
    expect((await db.select().from(authSession).where(eq(authSession.userId, userId))).length).toBe(0);
    expect((await db.select().from(favorites).where(eq(favorites.userId, userId))).length).toBe(0);
    expect((await db.select().from(lists).where(eq(lists.userId, userId))).length).toBe(0);
    expect((await db.select().from(listItems).where(eq(listItems.listId, listId))).length).toBe(0);
    expect((await db.select().from(requestVotes).where(eq(requestVotes.userId, userId))).length).toBe(0);
  });

  it("anonymises the requester instead of deleting the request", async () => {
    const rows = await db.select().from(repoRequests).where(eq(repoRequests.id, requestId));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.requestedBy).toBeNull();
  });
});
