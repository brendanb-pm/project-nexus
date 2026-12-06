import { AppShell } from "@/components/layout/app-shell";
import { OrganizationBranchAdmin } from "@/components/admin/organization-branch-admin";
import {
  loadOrganizationAdminPage,
  type OrganizationAdminSearchParams,
} from "@/features/organization-admin/application";
import { createOrganizationAdminService } from "@/features/organization-admin/server";
import { createProductionPrincipalResolver } from "@/auth/principal-resolver";
import { measureRequest } from "@/server/performance/telemetry";
import { createBranch, updateBranch, updateOrganization } from "./actions";

export default async function OrganizationAdministrationPage({
  searchParams,
}: {
  searchParams: Promise<OrganizationAdminSearchParams>;
}) {
  const params = await searchParams;
  const state = await measureRequest("organization-admin.read", async () => {
    const service = createProductionPrincipalResolver().then((resolver) =>
      createOrganizationAdminService(resolver, "organization-admin.read"),
    );
    return loadOrganizationAdminPage(service, params);
  });

  return (
    <AppShell>
      <OrganizationBranchAdmin
        actions={
          state.kind === "ready"
            ? { createBranch, updateBranch, updateOrganization }
            : undefined
        }
        state={state}
      />
    </AppShell>
  );
}
