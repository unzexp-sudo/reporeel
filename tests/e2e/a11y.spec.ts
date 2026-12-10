import { test } from "@playwright/test";
import { expectA11yClean, pageExists } from "./axe";

test.describe("accessibility (axe WCAG 2.1 AA)", () => {
  test("Home has no serious/critical violations", async ({ page }) => {
    await page.goto("/");
    await expectA11yClean(page);
  });

  test("Explore has no serious/critical violations", async ({ page }) => {
    test.skip(!(await pageExists(page, "/explore")), "Explore route not built yet");
    await expectA11yClean(page);
  });

  test("Feed has no serious/critical violations", async ({ page }) => {
    test.skip(!(await pageExists(page, "/feed")), "Feed route not built yet");
    await expectA11yClean(page);
  });

  test("Admin queue has no serious/critical violations", async ({ page }) => {
    // Requires an authenticated admin session via the test-auth route; the
    // admin milestone owns that fixture. Until then this route 404s.
    test.skip(!(await pageExists(page, "/admin/queue")), "Admin queue route not built yet");
    await expectA11yClean(page);
  });
});
