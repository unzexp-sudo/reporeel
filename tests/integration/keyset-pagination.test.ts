import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb } from "@/server/db";
import { listRepos } from "@/server/services/repos";
import { exploreFilterSchema } from "@/lib/validators/repo";
import { cleanupCatalog, createPublishedCatalog, type CatalogFixture } from "./helpers";

const COUNT = 37; // 5 full pages of 7 plus a 2-item remainder
const LIMIT = 7;

// Real defaults from the public filter schema, so the service receives a
// complete ExploreOptions shape just as the route handler would build it.
const defaults = exploreFilterSchema.parse({});

let fixture: CatalogFixture;

beforeAll(async () => {
  fixture = await createPublishedCatalog(COUNT);
});

afterAll(async () => {
  await cleanupCatalog(fixture);
  await closeDb();
});

describe("keyset pagination (spec §9)", () => {
  it("walks every page without duplicates or gaps", async () => {
    const seen: string[] = [];
    const pageSizes: number[] = [];
    let cursor: string | null | undefined;

    do {
      const page = await listRepos({
        ...defaults,
        category: fixture.categorySlug,
        limit: LIMIT,
        tab: "trending",
        cursor: cursor ?? undefined,
      });
      for (const item of page.items) seen.push(item.id);
      pageSizes.push(page.items.length);
      cursor = page.nextCursor;
    } while (cursor);

    expect(seen).toHaveLength(COUNT);
    expect(new Set(seen).size).toBe(COUNT); // no duplicates
    expect([...seen].sort()).toEqual([...fixture.repoIds].sort()); // no gaps
    // every page except the last is full
    expect(pageSizes.slice(0, -1)).toEqual(Array(pageSizes.length - 1).fill(LIMIT));
    expect(pageSizes[pageSizes.length - 1]).toBe(COUNT - LIMIT * (pageSizes.length - 1));
  });

  it("returns the same first page for a tampered cursor", async () => {
    const first = await listRepos({ ...defaults, category: fixture.categorySlug, limit: LIMIT, tab: "trending" });
    const tampered = await listRepos({
      ...defaults,
      category: fixture.categorySlug,
      limit: LIMIT,
      tab: "trending",
      cursor: "!!!not-a-cursor!!!",
    });
    expect(tampered.items.map((item) => item.id)).toEqual(first.items.map((item) => item.id));
  });

  it("paginates a numeric sort (stars) without duplicates", async () => {
    const seen: string[] = [];
    let cursor: string | null | undefined;
    do {
      const page = await listRepos({
        ...defaults,
        category: fixture.categorySlug,
        limit: LIMIT,
        tab: "top",
        sort: "stars",
        cursor: cursor ?? undefined,
      });
      for (const item of page.items) seen.push(item.id);
      cursor = page.nextCursor;
    } while (cursor);
    expect(new Set(seen).size).toBe(COUNT);
  });

  it("caps a huge limit at the page maximum", async () => {
    const page = await listRepos({ ...defaults, category: fixture.categorySlug, limit: 1000, tab: "trending" });
    expect(page.items.length).toBeLessThanOrEqual(60);
  });
});
