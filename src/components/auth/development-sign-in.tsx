"use client";

import { useState } from "react";

const personas = [
  ["guard-a", "Guard A"],
  ["guard-b", "Incoming Guard B"],
  ["operations-manager-b", "Operations Manager B"],
  ["supervisor-a", "Supervisor A"],
  ["leadership-a", "Leadership A"],
  ["admin-a", "Admin A"],
  ["client-user-a", "Client User A"],
] as const;

export function DevelopmentSignIn() {
  const [pending, setPending] = useState("");
  const [failed, setFailed] = useState(false);

  async function signIn(persona: (typeof personas)[number][0]) {
    setPending(persona);
    setFailed(false);
    try {
      const response = await fetch(`/api/dev-auth/${persona}`, {
        method: "POST",
      });
      if (!response.ok) throw new Error("local-demo-sign-in-failed");

      const result = (await response.json()) as { redirectTo?: unknown } | null;
      if (typeof result?.redirectTo !== "string" || !result.redirectTo.trim()) {
        throw new Error("local-demo-sign-in-response-invalid");
      }

      window.location.assign(result.redirectTo);
    } catch {
      setPending("");
      setFailed(true);
    }
  }

  return (
    <section className="mt-6 border-t border-white/10 pt-5">
      <h2 className="text-sm font-semibold">Local demo accounts</h2>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        Available only in explicit localhost development mode.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {personas.map(([persona, label]) => (
          <button
            className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold disabled:opacity-60"
            disabled={Boolean(pending)}
            key={persona}
            onClick={() => signIn(persona)}
            type="button"
          >
            {pending === persona ? "Signing in…" : `Sign in as ${label}`}
          </button>
        ))}
      </div>
      {failed ? (
        <p className="mt-3 text-sm text-[var(--warning)]" role="alert">
          Local demo sign-in is unavailable. Confirm the local environment is
          configured, then try again.
        </p>
      ) : null}
    </section>
  );
}
