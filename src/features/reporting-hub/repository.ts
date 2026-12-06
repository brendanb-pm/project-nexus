import type { CursorPage } from "@/lib/cursor-pagination";
import type { ReportingScope } from "@/features/reporting/repository";
import type { VisibilityClassification } from "@/domain/model";
import type {
  ReportHubFilters,
  ReportHubRow,
  ReportHubSite,
} from "./contracts";

export const REPORT_HUB_PAGE_SIZE = 50;

export type ReportHubPage = Pick<
  CursorPage<ReportHubRow, string>,
  "hasMore" | "nextCursor"
> & {
  sites: readonly ReportHubSite[];
  sitesLimited: boolean;
  rows: readonly ReportHubRow[];
  cursorRestarted?: boolean;
};

export interface ReportingHubRepository {
  list(
    scope: ReportingScope,
    filters: ReportHubFilters,
    window: { startsAt: string; endsAt: string },
    visibility: readonly VisibilityClassification[],
    limit: number,
  ): Promise<ReportHubPage>;
}
