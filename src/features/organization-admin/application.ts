import {
  AuthenticationRequiredError,
  PermissionDeniedError,
  ResourceNotFoundError,
} from "@/server/request/errors";
import type { OrganizationAdminPageState } from "./contracts";
import type { OrganizationAdminService } from "./service";

export type OrganizationAdminSearchParams = {
  afterName?: string | string[];
  afterId?: string | string[];
};

export async function loadOrganizationAdminPage(
  serviceOrPromise:
    OrganizationAdminService | Promise<OrganizationAdminService>,
  { afterName, afterId }: OrganizationAdminSearchParams = {},
): Promise<OrganizationAdminPageState> {
  try {
    const service = await serviceOrPromise;
    const cursor =
      typeof afterName === "string" &&
      !afterName.includes("\0") &&
      typeof afterId === "string" &&
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(afterId)
        ? { name: afterName, id: afterId }
        : undefined;
    const [organization, branches] = await Promise.all([
      service.getOrganization(),
      service.listBranches({ cursor }),
    ]);
    return {
      kind: "ready",
      organization,
      branches,
      ...(cursor ? { branchContinuation: true } : {}),
    };
  } catch (error) {
    if (
      error instanceof AuthenticationRequiredError ||
      error instanceof PermissionDeniedError
    ) {
      return {
        kind: "permission-denied",
        message: "You do not have permission to manage this organization.",
      };
    }
    if (error instanceof ResourceNotFoundError) {
      return { kind: "error", message: error.message, retryable: false };
    }
    return {
      kind: "error",
      message: "Organization administration is temporarily unavailable.",
      retryable: true,
    };
  }
}
