import { asc, desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { collectionItems, collections, repos } from "@/server/db/schema";
import { notFound, conflict } from "@/server/api/errors";
import { withAudit } from "@/server/services/audit";
import { slugify } from "@/lib/utils";
import { adminAudit, type AdminActor, type AdminMeta } from "@/server/services/admin/shared";

/** Collections admin (spec section 12.3): CRUD, drag reorder, blurbs, publish. */

export type CollectionAdmin = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  coverRepoId: string | null;
  isPublished: boolean;
  sort: number;
  createdAt: Date;
  itemCount: number;
};

export type CollectionItemAdmin = {
  repoId: string;
  owner: string;
  name: string;
  title: string | null;
  position: number;
  blurb: string | null;
};

export async function listCollections(): Promise<CollectionAdmin[]> {
  const rows = await db
    .select({
      id: collections.id,
      slug: collections.slug,
      title: collections.title,
      description: collections.description,
      coverRepoId: collections.coverRepoId,
      isPublished: collections.isPublished,
      sort: collections.sort,
      createdAt: collections.createdAt,
      itemCount: sql<number>`(select count(*) from collection_items ci where ci.collection_id = ${collections.id})`,
    })
    .from(collections)
    .orderBy(asc(collections.sort), desc(collections.createdAt));
  return rows.map((row) => ({ ...row }));
}

export async function getCollectionAdmin(id: string): Promise<{ collection: typeof collections.$inferSelect; items: CollectionItemAdmin[] } | null> {
  const rows = await db.select().from(collections).where(eq(collections.id, id)).limit(1);
  const collection = rows[0];
  if (!collection) return null;
  const items = await db
    .select({
      repoId: collectionItems.repoId,
      owner: repos.owner,
      name: repos.name,
      title: repos.title,
      position: collectionItems.position,
      blurb: collectionItems.blurb,
    })
    .from(collectionItems)
    .innerJoin(repos, eq(repos.id, collectionItems.repoId))
    .where(eq(collectionItems.collectionId, id))
    .orderBy(asc(collectionItems.position));
  return { collection, items: items.map((item) => ({ ...item })) };
}

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  let candidate = slugify(base) || "collection";
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const existing = await db
      .select({ id: collections.id })
      .from(collections)
      .where(sql`${collections.slug} = ${candidate}${excludeId ? sql` and ${collections.id} <> ${excludeId}` : sql``}`)
      .limit(1);
    if (existing.length === 0) return candidate;
    candidate = slugify(base).slice(0, 72) + "-" + Math.random().toString(36).slice(2, 6);
  }
  return slugify(base).slice(0, 64) + "-" + Date.now().toString(36).slice(-6);
}

export async function createCollection(
  actor: AdminActor,
  meta: AdminMeta,
  input: { title: string; slug?: string; description?: string; coverRepoId?: string | null },
): Promise<CollectionAdmin> {
  const slug = input.slug || (await uniqueSlug(input.title));
  const rows = await withAudit(
    { ...adminAudit(actor, meta, "collection.create", "collection", null), after: { title: input.title, slug } },
    async () => {
      try {
        return await db
          .insert(collections)
          .values({
            title: input.title,
            slug,
            description: input.description ?? null,
            coverRepoId: input.coverRepoId ?? null,
            createdBy: actor.user.id,
          })
          .returning();
      } catch (error) {
        if (String(error).includes("collections_slug_unique")) throw conflict("That slug is already in use.");
        throw error;
      }
    },
  );
  const row = rows[0]!;
  return { id: row.id, slug: row.slug, title: row.title, description: row.description, coverRepoId: row.coverRepoId, isPublished: row.isPublished, sort: row.sort, createdAt: row.createdAt, itemCount: 0 };
}

export async function updateCollection(
  actor: AdminActor,
  meta: AdminMeta,
  id: string,
  patch: { title?: string; slug?: string; description?: string; coverRepoId?: string | null; isPublished?: boolean; sort?: number },
): Promise<CollectionAdmin> {
  const existing = await db.select().from(collections).where(eq(collections.id, id)).limit(1);
  if (!existing[0]) throw notFound();
  const slug = patch.slug ? await uniqueSlug(patch.slug, id) : existing[0].slug;
  await withAudit(
    { ...adminAudit(actor, meta, "collection.update", "collection", id), before: { title: existing[0].title, isPublished: existing[0].isPublished }, after: { ...patch } },
    async () => {
      await db
        .update(collections)
        .set({
          title: patch.title ?? existing[0].title,
          slug,
          description: patch.description !== undefined ? patch.description : existing[0].description,
          coverRepoId: patch.coverRepoId !== undefined ? patch.coverRepoId : existing[0].coverRepoId,
          isPublished: patch.isPublished !== undefined ? patch.isPublished : existing[0].isPublished,
          sort: patch.sort !== undefined ? patch.sort : existing[0].sort,
        })
        .where(eq(collections.id, id));
    },
  );
  if (patch.isPublished !== undefined) {
    revalidatePath("/");
    revalidatePath("/collections");
    revalidatePath("/collections/" + slug);
  }
  return (await listCollections()).find((c) => c.id === id)!;
}

export async function deleteCollection(actor: AdminActor, meta: AdminMeta, id: string): Promise<void> {
  const existing = await db.select().from(collections).where(eq(collections.id, id)).limit(1);
  if (!existing[0]) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "collection.delete", "collection", id), before: { title: existing[0].title } },
    async () => {
      await db.delete(collections).where(eq(collections.id, id));
    },
  );
  revalidatePath("/collections");
}

export async function setCollectionItems(
  actor: AdminActor,
  meta: AdminMeta,
  id: string,
  items: { repoId: string; position: number; blurb?: string | null }[],
): Promise<{ count: number }> {
  const existing = await db.select().from(collections).where(eq(collections.id, id)).limit(1);
  if (!existing[0]) throw notFound();
  await withAudit(
    { ...adminAudit(actor, meta, "collection.reorder", "collection", id), after: { count: items.length } },
    async () => {
      await db.delete(collectionItems).where(eq(collectionItems.collectionId, id));
      if (items.length > 0) {
        await db
          .insert(collectionItems)
          .values(items.map((item) => ({ collectionId: id, repoId: item.repoId, position: item.position, blurb: item.blurb ?? null })));
      }
    },
  );
  revalidatePath("/collections/" + existing[0].slug);
  return { count: items.length };
}

export async function setCollectionPublish(actor: AdminActor, meta: AdminMeta, id: string, isPublished: boolean): Promise<void> {
  await updateCollection(actor, meta, id, { isPublished });
}