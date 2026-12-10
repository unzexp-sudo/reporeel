import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 3100);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "on-first-retry",
    // Containerised/CI runners and some sandboxed hosts cannot use the Chromium
    // sandbox; the tests only touch localhost so this is safe.
    launchOptions: { args: ["--no-sandbox", "--disable-dev-shm-usage"] },
    // PW_CHANNEL=chrome lets a local run use the installed browser when the
    // Playwright browser download is unavailable (e.g. restricted sandboxes).
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // E2E_AUTH_BYPASS is forbidden when NODE_ENV=production (spec 3.5), and
  // `next start` always runs in production mode, so the E2E server runs in dev
  // mode where the test-only auth route is allowed to exist.
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: { E2E_AUTH_BYPASS: "true", NODE_ENV: "development" },
  },
});
