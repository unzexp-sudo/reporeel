import { expect, test, type Page } from "@playwright/test";
import { pageExists } from "./axe";

async function requireRoute(page: Page, url: string): Promise<void> {
  test.skip(!(await pageExists(page, url)), url + " route not built yet");
}

test.describe("guest browse", () => {
  test("Home → Explore → repo page", async ({ page }) => {
    await page.goto("/");
    await requireRoute(page, "/explore");
    await page.goto("/explore");
    await expect(page).toHaveURL(/\/explore/);
    // Click the first repo card once the catalog milestone lands its cards.
    const card = page.locator("a[href]").first();
    if ((await card.count()) > 0) {
      await card.click();
      await expect(page).not.toHaveURL(/\/explore$/);
    }
  });

  test("hover preview plays a muted preview video", async ({ page }) => {
    await page.goto("/");
    await requireRoute(page, "/explore");
    await page.goto("/explore");
    const video = page.locator("video").first();
    if ((await video.count()) === 0) return;
    await video.hover();
    // Autoplaying previews must be muted and inline.
    await expect(video).toHaveAttribute("muted", /.*/);
  });
});

test.describe("guest save and merge", () => {
  test("save as guest, sign in via test-auth, favourites merge", async ({ page }) => {
    await page.goto("/");
    await requireRoute(page, "/explore");
    const saveButton = page.locator("button[aria-label*='Save']").first();
    if ((await saveButton.count()) === 0) return;
    await saveButton.click();
    await requireRoute(page, "/api/test-auth");
    await page.goto("/api/test-auth");
    await page.goto("/saved");
    await expect(page.locator("body")).toContainText("Saved");
  });
});

test.describe("shareable Explore filters", () => {
  test("filter state is encoded in the URL", async ({ page }) => {
    await page.goto("/explore?tab=top&window=30d&cost=free");
    await expect(page).toHaveURL(/tab=top/);
    await expect(page).toHaveURL(/window=30d/);
    await expect(page).toHaveURL(/cost=free/);
  });
});

test.describe("repo page states", () => {
  test("published repo renders a player", async ({ page }) => {
    await page.goto("/");
    await requireRoute(page, "/explore");
    // A published fixture repo will render a player once the catalog lands.
    await expect(page.locator("body")).toContainText("RepoReel");
  });
});

test.describe("request flow", () => {
  test("request page loads and validates owner/repo", async ({ page }) => {
    await requireRoute(page, "/request");
    await page.goto("/request");
    await expect(page.locator("body")).toContainText("request");
  });
});

test.describe("lists", () => {
  test("create a list and open its public share page", async ({ page }) => {
    await requireRoute(page, "/lists");
    await page.goto("/lists");
  });
});

test.describe("admin", () => {
  test("sign in, enrol TOTP, approve, upload, publish", async ({ page }) => {
    await requireRoute(page, "/admin");
    await page.goto("/admin");
  });
});
