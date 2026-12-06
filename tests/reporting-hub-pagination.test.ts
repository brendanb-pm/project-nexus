import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { PostgresReportingHubRepository } from "@/features/reporting-hub/postgres-repository";
import * as schema from "@/server/db/schema";

const id = "00000000-0000-4000-8000-000000000001";
const largerId = "00000000-0000-4000-8000-000000000002";
const organizationId = "00000000-0000-4000-8000-000000000003";
const siteId = "00000000-0000-4000-8000-000000000004";
const later = "2026-09-22T10:30:00.123900Z";
const earlier = "2026-09-22T10:30:00.123100Z";

function setup() {
  const activity = (rowId: string, timestamp: string) => [
    rowId,
    siteId,
    "Site",
    "Post",
    timestamp,
    "SUBMITTED",
    { narrative: "Activity" },
  ];
  const query = vi.fn(async ({ text }: { text: string }, params: unknown[]) => {
    const continuation = params.includes(later);
    if (text.includes('from "activity_entries"')) {
      return {
        rows: continuation
          ? [activity(largerId, earlier)]
          : [activity(id, later), activity(largerId, earlier)],
      };
    }
    if (text.includes('from "incident_reports"')) {
      return {
        rows: [[id, siteId, "Site", null, later, "SUBMITTED", "Incident"]],
      };
    }
    return { rows: [] };
  });
  const db = drizzle({ client: { query } as unknown as Pool, schema });
  const repository = new PostgresReportingHubRepository(db);
  const load = (cursor?: string) =>
    repository.list(
      {
        organizationId,
        organizationWide: false,
        branchIds: [],
        clientIds: [],
        siteIds: [siteId],
      },
      { cursor, siteId, status: "SUBMITTED", windowHours: 24 },
      {
        startsAt: "2026-09-22T00:00:00.000Z",
        endsAt: "2026-09-22T12:00:00.000Z",
      },
      ["INTERNAL"],
      1,
    );
  return { query, load };
}

describe("Reporting Hub cursor SQL", () => {
  it("merges full timestamps and emits per-family continuation comparisons", async () => {
    const { query, load } = setup();
    const first = await load();
    expect(first.rows).toEqual([
      expect.objectContaining({
        id,
        family: "activity",
        timestamp: "2026-09-22T10:30:00.123Z",
      }),
    ]);
    expect(first.nextCursor).toBe(`${later}|activity|${id}`);

    query.mockClear();
    const second = await load(first.nextCursor);
    expect(second.rows).toEqual([
      expect.objectContaining({ id, family: "incident" }),
    ]);

    const families = [
      ["activity_entries", "occurred_at", "<"],
      ["incident_reports", "occurred_at", "<="],
      ["end_of_shift_reports", "submitted_at", "<="],
      ["reporting_exceptions", "first_detected_at", "<="],
    ];
    for (const [table, column, operator] of families) {
      const call = query.mock.calls.find(([{ text }]) =>
        text.includes(`from "${table}"`),
      );
      expect(call).toBeDefined();
      const [statement, params] = call!;
      expect(statement.text).toContain(
        `("${table}"."${column}", "${table}"."id") ${operator}`,
      );
      expect(statement.text).toContain(
        `order by "${table}"."${column}" desc, "${table}"."id" desc`,
      );
      expect(statement.text).toContain('"clients"."organization_id"');
      expect(statement.text).toContain('"sites"."id" in');
      expect(params).toEqual(
        expect.arrayContaining([organizationId, siteId, later, id]),
      );
      expect(params.at(-1)).toBe(2);
    }
  });

  it("restarts legacy links without applying a lossy boundary", async () => {
    const { query, load } = setup();
    const timestamp = "2026-09-22T10:30:00.123Z";
    const first = await load();
    query.mockClear();
    const restarted = await load(`${timestamp}|${id}`);

    expect(restarted).toEqual({ ...first, cursorRestarted: true });
    expect(
      query.mock.calls.every(([{ text }]) => !text.includes("::timestamptz")),
    ).toBe(true);
  });

  it("starts a fresh page when the timestamp is not a calendar date", async () => {
    const { query, load } = setup();
    const restarted = await load(`2026-02-30T10:30:00.123900Z|activity|${id}`);
    expect(restarted.cursorRestarted).toBe(true);
    expect(
      query.mock.calls.every(([{ text }]) => !text.includes("::timestamptz")),
    ).toBe(true);
  });
});
