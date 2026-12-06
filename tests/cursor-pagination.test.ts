import { describe, expect, it } from "vitest";
import { cursorPagination } from "@/lib/cursor-pagination";

const policy = { defaultSize: 25, maxSize: 100 };

describe("cursor pagination", () => {
  it.each([undefined, 0, -1, 1.5, NaN, Infinity])(
    "uses the default for invalid or omitted limit %s",
    (requested) => {
      expect(cursorPagination(requested, policy).fetchLimit).toBe(26);
    },
  );

  it("caps the page size and keeps one lookahead row out of the result", () => {
    const pagination = cursorPagination(10_000, policy);
    expect(pagination.fetchLimit).toBe(101);
    const rows = Array.from({ length: 101 }, (_, index) => index);

    expect(pagination.toPage(rows, (row) => row)).toEqual({
      items: rows.slice(0, 100),
      hasMore: true,
      nextCursor: 99,
    });
  });

  it("traverses tied names without skipping the lookahead row", () => {
    const rows = [
      { name: "Central", id: "1" },
      { name: "Central", id: "2" },
      { name: "Central", id: "3" },
      { name: "North", id: "4" },
    ];
    const pagination = cursorPagination(2, policy);
    const first = pagination.toPage(
      rows.slice(0, pagination.fetchLimit),
      (row) => row,
    );
    expect(first).toEqual({
      items: rows.slice(0, 2),
      hasMore: true,
      nextCursor: { name: "Central", id: "2" },
    });

    const cursor = first.nextCursor!;
    const remaining = rows.filter(
      ({ name, id }) =>
        name > cursor.name || (name === cursor.name && id > cursor.id),
    );
    expect(pagination.toPage(remaining, (row) => row)).toEqual({
      items: rows.slice(2),
      hasMore: false,
    });
  });

  it("supports string cursors for a single-row page", () => {
    const pagination = cursorPagination(1, policy);
    const rows = ["2026-09-22T12:00:00.000Z|2", "2026-09-22T12:00:00.000Z|1"];
    const first = pagination.toPage(rows, (row) => row);
    expect(first).toEqual({
      items: rows.slice(0, 1),
      hasMore: true,
      nextCursor: rows[0],
    });
    expect(
      pagination.toPage(
        rows.filter((row) => row < first.nextCursor!),
        (row) => row,
      ),
    ).toEqual({
      items: rows.slice(1),
      hasMore: false,
    });
  });

  it("omits the continuation cursor for an empty result", () => {
    const pagination = cursorPagination(1, policy);
    expect(pagination.toPage([], (row) => row)).toEqual({
      items: [],
      hasMore: false,
    });
  });
});
