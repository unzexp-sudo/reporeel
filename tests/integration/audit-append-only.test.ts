import { afterAll, describe, expect, it } from "vitest";
import { closeDb, getSql } from "@/server/db";

/**
 * The audit_log table is append-only (spec §8, DECISIONS #11): a Postgres
 * trigger raises on UPDATE and DELETE. This verifies the trigger exists and
 * fires with the expected exception. The inserted rows are intentionally
 * left behind — append-only means they cannot be removed through normal means.
 */
describe("audit_log append-only trigger", () => {
  it("rejects UPDATE", async () => {
    const sql = getSql();
    const rows = await sql`insert into audit_log (action) values (${"qa.itest.append-only"}) returning id`;
    const id = rows[0]?.id as number;
    await expect(
      sql`update audit_log set action = ${"tampered"} where id = ${id}`
    ).rejects.toThrow(/append-only/);
  });

  it("rejects DELETE", async () => {
    const sql = getSql();
    const rows = await sql`insert into audit_log (action) values (${"qa.itest.append-only"}) returning id`;
    const id = rows[0]?.id as number;
    await expect(
      sql`delete from audit_log where id = ${id}`
    ).rejects.toThrow(/append-only/);
  });

  afterAll(async () => {
    await closeDb();
  });
});
