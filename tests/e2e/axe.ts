import { resolve } from "node:path";
import { expect, type Page } from "@playwright/test";

type AxeRun = {
  violations: { id: string; impact: string | null; help: string; nodes: unknown[] }[];
};

/**
 * Inject the bundled axe-core (already a transitive dependency) and run a
 * WCAG 2.1 A + AA scan. No extra dependency is required.
 */
export async function injectAxe(page: Page): Promise<void> {
  await page.addScriptTag({ path: resolve(process.cwd(), "node_modules/axe-core/axe.min.js") });
}

export async function runAxe(page: Page): Promise<AxeRun> {
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe?: { run: (doc: Document, opts: unknown) => Promise<AxeRun> } }).axe;
    if (!axe) throw new Error("axe-core was not injected");
    return axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
  });
}

/** Fail on critical or serious violations (WCAG AA blockers). */
export async function expectA11yClean(page: Page): Promise<void> {
  // Scan the settled page: streamed/Suspense content and hover-only layers
  // must be present before axe measures contrast and names.
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(600);
  await injectAxe(page);
  const results = await runAxe(page);
  const blockers = results.violations.filter(
    (violation) => violation.impact === "critical" || violation.impact === "serious",
  );
  expect(
    blockers.map((violation) => violation.id + ": " + violation.help),
    "no serious or critical accessibility violations",
  ).toEqual([]);
}

/** True when the route exists (anything other than a 404). */
export async function pageExists(page: Page, url: string): Promise<boolean> {
  const response = await page.goto(url, { waitUntil: "domcontentloaded" });
  return response !== null && response.status() !== 404;
}
