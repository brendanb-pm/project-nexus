export type CursorPage<Item, Cursor> = {
  items: readonly Item[];
  hasMore: boolean;
  nextCursor?: Cursor;
};

type PageSizePolicy = { defaultSize: number; maxSize: number };

export function boundedPageSize(
  requested: number | undefined,
  { defaultSize, maxSize }: PageSizePolicy,
): number {
  if (
    requested === undefined ||
    !Number.isInteger(requested) ||
    requested < 1
  ) {
    return defaultSize;
  }
  return Math.min(requested, maxSize);
}

export function cursorPagination(
  requested: number | undefined,
  policy: PageSizePolicy,
) {
  const limit = boundedPageSize(requested, policy);

  return {
    fetchLimit: limit + 1,

    // Supply rows in the same order used by the collection's cursor predicate.
    toPage<Item, Cursor>(
      orderedRows: readonly Item[],
      cursorFor: (item: Item) => Cursor,
    ): CursorPage<Item, Cursor> {
      const items = orderedRows.slice(0, limit);
      const hasMore = orderedRows.length > limit;
      return hasMore
        ? { items, hasMore, nextCursor: cursorFor(items[limit - 1]) }
        : { items, hasMore };
    },
  };
}
