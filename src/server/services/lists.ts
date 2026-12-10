import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { listItems, lists, repos, videos } from "@/server/db/schema";
import { getRepoCardById } from "@/server/services/repos";
import type { RepoCard } from "@/lib/validators/repo";
import { SITE_LIMITS } from "@/lib/constants";
import { forbidden, notFound } from "@/server/api/errors";
import { autoReportViolation } from "@/server/services/reports";

/**
 * Lists (spec sections 5, 7, 9). Ownership is enforced here: only the owner
 * can write; others can read a list only when is_public.
 */

export type ListWithCount = {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
  itemCount: number;
};

export type ListDetail = ListWithCount & {
  isOwner: boolean;
  items: { card: RepoCard; position: number; note: string | null }[];
};

async function assertNotTooManyLists(userId: string): Promise<void> {
  const rows = await db
    .select({ n: count() })
    .from(lists)
    .where(eq(lists.userId, userId));
  if ((rows[0]?.n ?? 0) >= SITE_LIMITS.listsPerUser) {
    throw forbidden(`You can create at most ${SITE_LIMITS.listsPerUser} lists.`);
  }
}

export async function createList(
  userId: string,
  input: { title: string; description?: string | null; isPublic?: boolean; items?: string[] },
): Promise<ListWithCount> {
  const title = input.title.trim();
  if (title.length < 1 || title.length > SITE_LIMITS.listTitleMax) {
    throw forbidden(`List titles must be 1–${SITE_LIMITS.listTitleMax} characters.`);
  }
  const description = input.description?.trim() || null;
  if (description && description.length > SITE_LIMITS.listDescriptionMax) {
    throw forbidden(`List descriptions must be ${SITE_LIMITS.listDescriptionMax} characters or fewer.`);
  }

  await assertNotTooManyLists(userId);

  const itemIds = [...new Set(input.items ?? [])].slice(0, SITE_LIMITS.itemsPerList);

  const created = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(lists)
      .values({
        userId,
        title,
        description,
        isPublic: input.isPublic ?? false,
      })
      .returning({ id: lists.id });
    const listId = inserted[0]!.id;

    if (itemIds.length > 0) {
      await tx.insert(listItems).values(
        itemIds.map((repoId, index) => ({ listId, repoId, position: index, note: null })),
      );
    }
    return listId;
  });

  await autoReportViolation({
    reporterUserId: userId,
    targetType: "list",
    targetId: created,
    fields: [title, description],
  });

  return (await getList(created, userId))!;
}

async function fetchList(id: string) {
  const rows = await db
    .select({
      id: lists.id,
      userId: lists.userId,
      title: lists.title,
      description: lists.description,
      isPublic: lists.isPublic,
      createdAt: lists.createdAt,
      updatedAt: lists.updatedAt,
      itemCount: sql<number>`(select count(*) from list_items li where li.list_id = ${lists.id})`,
    })
    .from(lists)
    .where(eq(lists.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function getList(id: string, viewerUserId: string | null): Promise<ListDetail | null> {
  const list = await fetchList(id);
  if (!list) return null;
  const isOwner = viewerUserId === list.userId;
  if (!list.isPublic && !isOwner) return null;

  const items = await db
    .select({ repoId: listItems.repoId, position: listItems.position, note: listItems.note })
    .from(listItems)
    .where(eq(listItems.listId, id))
    .orderBy(asc(listItems.position));

  const cards = (
    await Promise.all(items.map((item) => getRepoCardById(item.repoId, viewerUserId)))
  ).map((card, index) => ({ card, position: items[index]!.position, note: items[index]!.note }));

  return {
    ...list,
    isOwner,
    items: cards.filter((entry): entry is { card: RepoCard; position: number; note: string | null } => entry.card !== null),
  };
}

/** Lists belonging to a user (all for the owner, public only for others). */
export async function listUserLists(userId: string, viewerUserId: string | null): Promise<ListWithCount[]> {
  const isOwner = viewerUserId === userId;
  const rows = await db
    .select({
      id: lists.id,
      userId: lists.userId,
      title: lists.title,
      description: lists.description,
      isPublic: lists.isPublic,
      createdAt: lists.createdAt,
      updatedAt: lists.updatedAt,
      itemCount: sql<number>`(select count(*) from list_items li where li.list_id = ${lists.id})`,
    })
    .from(lists)
    .where(isOwner ? eq(lists.userId, userId) : and(eq(lists.userId, userId), eq(lists.isPublic, true)))
    .orderBy(desc(lists.updatedAt));
  return rows;
}

/** The current user's own lists (for /api/lists). */
export async function listOwnLists(userId: string): Promise<ListWithCount[]> {
  return listUserLists(userId, userId);
}

async function requireOwnList(userId: string, listId: string) {
  const list = await fetchList(listId);
  if (!list) throw notFound("List not found.");
  if (list.userId !== userId) throw notFound("List not found.");
  return list;
}

export async function updateList(
  userId: string,
  listId: string,
  input: { title?: string; description?: string | null; isPublic?: boolean },
): Promise<ListWithCount> {
  await requireOwnList(userId, listId);

  const values: Partial<typeof lists.$inferInsert> = {};
  if (input.title !== undefined) {
    const title = input.title.trim();
    if (title.length < 1 || title.length > SITE_LIMITS.listTitleMax) {
      throw forbidden(`List titles must be 1–${SITE_LIMITS.listTitleMax} characters.`);
    }
    values.title = title;
  }
  if (input.description !== undefined) {
    const description = input.description?.trim() || null;
    if (description && description.length > SITE_LIMITS.listDescriptionMax) {
      throw forbidden(`List descriptions must be ${SITE_LIMITS.listDescriptionMax} characters or fewer.`);
    }
    values.description = description;
  }
  if (input.isPublic !== undefined) {
    values.isPublic = input.isPublic;
  }

  if (Object.keys(values).length > 0) {
    await db.update(lists).set({ ...values, updatedAt: new Date() }).where(eq(lists.id, listId));
    await autoReportViolation({
      reporterUserId: userId,
      targetType: "list",
      targetId: listId,
      fields: [values.title ?? null, values.description ?? null],
    });
  }

  return (await fetchList(listId))!;
}

export async function deleteList(userId: string, listId: string): Promise<void> {
  await requireOwnList(userId, listId);
  await db.delete(lists).where(eq(lists.id, listId));
}

export async function addListItem(
  userId: string,
  listId: string,
  repoId: string,
  note?: string | null,
): Promise<void> {
  await requireOwnList(userId, listId);

  const repo = await db.select({ id: repos.id }).from(repos).where(eq(repos.id, repoId)).limit(1);
  if (repo.length === 0) throw notFound("That repo does not exist.");

  const trimmedNote = note?.trim() || null;
  if (trimmedNote && trimmedNote.length > SITE_LIMITS.listNoteMax) {
    throw forbidden(`Notes must be ${SITE_LIMITS.listNoteMax} characters or fewer.`);
  }

  await db.transaction(async (tx) => {
    const existing = await tx
      .select({ repoId: listItems.repoId })
      .from(listItems)
      .where(and(eq(listItems.listId, listId), eq(listItems.repoId, repoId)))
      .limit(1);
    if (existing.length > 0) return;

    const countRows = await tx
      .select({ n: count() })
      .from(listItems)
      .where(eq(listItems.listId, listId));
    const n = countRows[0]?.n ?? 0;
    if (n >= SITE_LIMITS.itemsPerList) {
      throw forbidden(`A list can hold at most ${SITE_LIMITS.itemsPerList} repos.`);
    }

    await tx.insert(listItems).values({ listId, repoId, position: n, note: trimmedNote });
  });

  await autoReportViolation({
    reporterUserId: userId,
    targetType: "list",
    targetId: listId,
    fields: [trimmedNote],
  });
}

export async function removeListItem(userId: string, listId: string, repoId: string): Promise<void> {
  await requireOwnList(userId, listId);
  await db.delete(listItems).where(and(eq(listItems.listId, listId), eq(listItems.repoId, repoId)));
}

/** Reorder items; the submitted list must match the existing items exactly. */
export async function reorderList(userId: string, listId: string, orderedRepoIds: string[]): Promise<void> {
  await requireOwnList(userId, listId);

  const existing = await db
    .select({ repoId: listItems.repoId })
    .from(listItems)
    .where(eq(listItems.listId, listId));
  const existingSet = new Set(existing.map((row) => row.repoId));
  const submitted = new Set(orderedRepoIds);

  if (submitted.size !== orderedRepoIds.length || submitted.size !== existingSet.size) {
    throw forbidden("The reorder list does not match the current items.");
  }
  for (const id of orderedRepoIds) {
    if (!existingSet.has(id)) throw forbidden("The reorder list does not match the current items.");
  }

  await db.transaction(async (tx) => {
    for (let index = 0; index < orderedRepoIds.length; index += 1) {
      await tx
        .update(listItems)
        .set({ position: index })
        .where(and(eq(listItems.listId, listId), eq(listItems.repoId, orderedRepoIds[index]!)));
    }
  });
}

/** First 6 repo poster keys + title for the 1080x1920 story share image. */
export async function getListForShareImage(id: string, viewerUserId: string | null): Promise<{
  title: string;
  posters: string[];
} | null> {
  const list = await getList(id, viewerUserId);
  if (!list) return null;

  const repoIds = list.items.slice(0, 6).map((item) => item.card.id);
  if (repoIds.length === 0) return { title: list.title, posters: [] };

  const videoRows = await db
    .select({ repoId: videos.repoId, posterKey: videos.posterKey, posterSmKey: videos.posterSmKey })
    .from(videos)
    .where(and(eq(videos.isCurrent, true), inArray(videos.repoId, repoIds)));

  const byRepo = new Map(videoRows.map((row) => [row.repoId, row.posterSmKey ?? row.posterKey]));
  const posters = repoIds.map((id) => byRepo.get(id) ?? null).filter((key): key is string => Boolean(key));
  return { title: list.title, posters };
}
