import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBranch, updateBranch } from "@/app/admin/organization/actions";
import { instrumentPgClient } from "@/server/performance/telemetry";

const mocks = vi.hoisted(() => ({
  principalResolver: vi.fn(),
  createService: vi.fn(),
  createBranch: vi.fn(),
  updateBranch: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/auth/principal-resolver", () => ({
  createProductionPrincipalResolver: mocks.principalResolver,
}));
vi.mock("@/features/organization-admin/server", () => ({
  createOrganizationAdminService: mocks.createService,
}));

const resolver = { resolve: vi.fn() };
const fields = {
  branchId: "synthetic-branch-identifier",
  name: "  Synthetic private branch  ",
  timezone: "America/Los_Angeles",
  status: "active",
  expectedUpdatedAt: "2026-08-23T00:00:00.000Z",
};
const privateError = "synthetic private failure detail";

function formData() {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
}

function expectMeasurement(
  sink: ReturnType<typeof mockInfo>,
  operation: string,
  outcome: "success" | "error",
  queryCount: number,
) {
  expect(sink).toHaveBeenCalledTimes(1);
  const [message] = sink.mock.calls[0];
  expect(JSON.parse(message)).toEqual({
    event: "nexus.performance",
    operation,
    outcome,
    correlationToken: expect.stringMatching(/^[a-f0-9-]{36}$/),
    requestDurationMs: expect.any(Number),
    databaseDurationMs: expect.any(Number),
    queryCount,
    slowestQueryDurationMs: expect.any(Number),
    rowsReturned: queryCount,
  });
  for (const value of [...Object.values(fields), privateError]) {
    expect(message).not.toContain(value);
  }
}

function mockInfo() {
  return vi.spyOn(console, "info").mockImplementation(() => {});
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXUS_PERFORMANCE_TELEMETRY", "true");
  mocks.principalResolver.mockResolvedValue(resolver);
  mocks.createService.mockResolvedValue({
    createBranch: mocks.createBranch,
    updateBranch: mocks.updateBranch,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe.each([
  {
    operation: "organization-admin.create-branch",
    action: createBranch,
    mutation: mocks.createBranch,
    input: {
      name: fields.name,
      timezone: fields.timezone,
      status: fields.status,
    },
  },
  {
    operation: "organization-admin.update-branch",
    action: updateBranch,
    mutation: mocks.updateBranch,
    input: fields,
  },
])("$operation", ({ operation, action, mutation, input }) => {
  it("measures success, forwards inputs unchanged, and revalidates after the mutation", async () => {
    const info = mockInfo();
    const client = instrumentPgClient({ query: async () => ({ rowCount: 1 }) });
    mutation.mockImplementation(async () => {
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
      await client.query();
    });

    await expect(action(formData())).resolves.toBeUndefined();

    expect(mocks.createService).toHaveBeenCalledExactlyOnceWith(
      resolver,
      operation,
    );
    expect(mutation).toHaveBeenCalledExactlyOnceWith(input);
    expect(mocks.revalidatePath).toHaveBeenCalledExactlyOnceWith(
      "/admin/organization",
    );
    expectMeasurement(info, operation, "success", 1);
  });

  it("measures failure and propagates the original error without revalidation", async () => {
    const info = mockInfo();
    const error = new Error(privateError);
    mutation.mockRejectedValue(error);

    await expect(action(formData())).rejects.toBe(error);

    expect(mutation).toHaveBeenCalledExactlyOnceWith(input);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expectMeasurement(info, operation, "error", 0);
  });
});
