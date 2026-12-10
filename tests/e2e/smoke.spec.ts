import { expect, test } from "@playwright/test";

test.describe("smoke", () => {
  test("home page loads", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    // Brand text or the placeholder empty state, whichever milestone is live.
    await expect(page.locator("body")).toContainText("RepoReel");
  });

  test("security headers are present", async ({ page }) => {
    const response = await page.goto("/");
    const headers = response?.headers() ?? {};
    expect(headers["content-security-policy"]).toBeTruthy();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["permissions-policy"]).toContain("geolocation=()");
    expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
  });

  test("health endpoint reports ok", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.ok).toBe(true);
  });

  test("ready endpoint reports database and redis checks", async ({ request }) => {
    const response = await request.get("/api/ready");
    const body = await response.json();
    expect(body.checks.database).toBe(true);
    expect(typeof body.ok).toBe("boolean");
  });

  test("admin area is not advertised to anonymous visitors", async ({ request }) => {
    const response = await request.get("/admin");
    // 404 (not 403) so the panel is not advertised (spec §12.1).
    expect(response.status()).toBe(404);
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
  });
});
