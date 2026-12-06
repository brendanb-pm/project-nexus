import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OrganizationBranchAdmin } from "@/components/admin/organization-branch-admin";

afterEach(cleanup);

describe("organization administration states", () => {
  it("renders loading acknowledgement", () => {
    render(<OrganizationBranchAdmin state={{ kind: "loading" }} />);
    expect(
      screen.getByText(/Loading organization administration/),
    ).toHaveAttribute("aria-busy", "true");
  });

  it("renders permission denial without exposing records", () => {
    render(
      <OrganizationBranchAdmin
        state={{ kind: "permission-denied", message: "Access denied." }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Access denied.");
    expect(screen.queryByText("Branches")).not.toBeInTheDocument();
  });

  it("renders a retryable error state", () => {
    render(
      <OrganizationBranchAdmin
        state={{ kind: "error", message: "Try later.", retryable: true }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Retry by refreshing");
  });

  it("renders an empty branch state without raw ID input", () => {
    const { container } = render(
      <OrganizationBranchAdmin
        state={{
          kind: "ready",
          organization: {
            name: "Northstar",
            status: "active",
            updatedAt: "2026-08-23T00:00:00.000Z",
          },
          branches: { items: [] },
        }}
      />,
    );
    expect(
      screen.getByText("No branches yet. Add the first branch above."),
    ).toBeInTheDocument();
    expect(container.querySelector('input[name="organizationId"]')).toBeNull();
    expect(container.querySelector('input[name="branchId"]')).toBeNull();
  });

  it("keeps persistence IDs hidden while showing human-readable branch context", () => {
    const { container } = render(
      <OrganizationBranchAdmin
        state={{
          kind: "ready",
          organization: {
            name: "Northstar",
            status: "active",
            updatedAt: "2026-08-23T00:00:00.000Z",
          },
          branches: {
            items: [
              {
                id: "internal-branch-id",
                name: "Central",
                timezone: "America/Los_Angeles",
                status: "active",
                updatedAt: "2026-08-23T00:00:00.000Z",
              },
            ],
          },
        }}
      />,
    );
    expect(screen.getByDisplayValue("Central")).toBeInTheDocument();
    expect(screen.queryByText("internal-branch-id")).not.toBeInTheDocument();
    expect(container.querySelector('input[name="branchId"]')).toHaveAttribute(
      "type",
      "hidden",
    );
  });

  it("provides branch navigation and a recovery link for an empty continuation", () => {
    const cursor = {
      name: "Central & West",
      id: "00000000-0000-4000-8000-000000000003",
    };
    const organization = {
      name: "Northstar",
      status: "active" as const,
      updatedAt: "2026-08-23T00:00:00.000Z",
    };
    const { rerender } = render(
      <OrganizationBranchAdmin
        state={{
          kind: "ready",
          organization,
          branches: {
            items: [
              {
                ...cursor,
                timezone: "UTC",
                status: "active",
                updatedAt: organization.updatedAt,
              },
            ],
            nextCursor: cursor,
          },
        }}
      />,
    );
    expect(
      screen.getByRole("navigation", { name: "Branch pages" }),
    ).toBeInTheDocument();
    const href = screen
      .getByRole("link", { name: "Next branch page" })
      .getAttribute("href")!;
    const url = new URL(href, "https://example.test");
    expect(url.pathname).toBe("/admin/organization");
    expect(url.searchParams.get("afterName")).toBe(cursor.name);
    expect(url.searchParams.get("afterId")).toBe(cursor.id);
    expect(url.hash).toBe("#branches");

    rerender(
      <OrganizationBranchAdmin
        state={{
          kind: "ready",
          organization,
          branches: { items: [] },
          branchContinuation: true,
        }}
      />,
    );
    expect(
      screen.queryByRole("link", { name: "Next branch page" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("No more branches on this page."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "First branch page" }),
    ).toHaveAttribute("href", "/admin/organization#branches");
  });

  it("renders server validation feedback as an actionable state", () => {
    render(
      <OrganizationBranchAdmin
        state={{
          kind: "ready",
          organization: {
            name: "Northstar",
            status: "active",
            updatedAt: "2026-08-23T00:00:00.000Z",
          },
          branches: { items: [] },
          notice: {
            kind: "validation",
            message: "Check the highlighted fields and try again.",
            fieldErrors: { timezone: ["Enter a valid IANA timezone."] },
          },
        }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a valid IANA timezone.",
    );
  });
});
