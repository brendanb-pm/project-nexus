import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DevelopmentSignIn } from "@/components/auth/development-sign-in";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", window.location.pathname);
});

describe("local demo sign-in control", () => {
  it.each([
    ["network failure", () => Promise.reject(new Error("request failed"))],
    ["HTTP failure", () => Promise.resolve({ ok: false })],
    [
      "invalid JSON",
      () =>
        Promise.resolve({
          ok: true,
          json: () => Promise.reject(new Error("invalid JSON")),
        }),
    ],
    [
      "missing redirect",
      () => Promise.resolve({ ok: true, json: async () => ({}) }),
    ],
  ])("recovers after %s and permits an explicit retry", async (_, fail) => {
    const fetch = vi
      .fn()
      .mockImplementationOnce(fail)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ redirectTo: "#demo-sign-in-ok" }),
      });
    vi.stubGlobal("fetch", fetch);

    render(<DevelopmentSignIn />);
    fireEvent.click(screen.getByRole("button", { name: "Sign in as Guard A" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Local demo sign-in is unavailable",
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeEnabled();
    }

    fireEvent.click(screen.getByRole("button", { name: "Sign in as Guard A" }));
    await waitFor(() => expect(window.location.hash).toBe("#demo-sign-in-ok"));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenLastCalledWith("/api/dev-auth/guard-a", {
      method: "POST",
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps persona actions pending until a successful navigation", async () => {
    let finish: (value: unknown) => void = () => undefined;
    const fetch = vi.fn(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetch);
    render(<DevelopmentSignIn />);

    fireEvent.click(
      screen.getByRole("button", { name: "Sign in as Operations Manager B" }),
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeDisabled();
    }
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("/api/dev-auth/operations-manager-b", {
      method: "POST",
    });

    finish({
      ok: true,
      json: async () => ({ redirectTo: "#demo-manager-ok" }),
    });
    await waitFor(() => expect(window.location.hash).toBe("#demo-manager-ok"));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
