import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { StateChip } from "@/components/ui/badge";
import { SOLUTION_PIPELINE_STAGES } from "@/lib/solvex/pipeline";
import {
  getFullBuildLedgerStatus,
  type FullBuildLedgerStatus,
} from "@/lib/solvex/full-build-status.functions";
import { SOLVEX_SYSTEM_GATES } from "@/lib/solvex/verification-gates";

export const Route = createFileRoute("/space/ledger")({ component: LedgerPage });

function LedgerPage() {
  const [snap, setSnap] = useState<FullBuildLedgerStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getFullBuildLedgerStatus()
      .then((row) => {
        if (live) setSnap(row);
      })
      .catch((err: unknown) => {
        if (live) setError(err instanceof Error ? err.message : "Ledger unread.");
      });
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">
        Sovereign ledger
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Counts below are Full-Build catalog sizes or live backend reads.
        Verification runs appear only when Full-Build returns them. This page
        does not invent a VERIFIED receipt.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { k: "Paradox catalog", v: snap?.paradoxCatalogCount ?? "—" },
          { k: "DN nodes", v: snap?.nodeCatalogCount ?? "—" },
          { k: "Published offers", v: snap?.publishedOffers ?? "—" },
          { k: "System gates", v: snap?.systemGateCount ?? 46 },
        ].map((c) => (
          <div key={c.k} className="rounded-xl bg-surface p-4 hairline">
            <p className="font-mono text-2xs uppercase tracking-kicker text-muted">
              {c.k}
            </p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums">
              {c.v}
            </p>
          </div>
        ))}
      </div>
      {error ? <p className="mt-3 text-sm text-stamp">{error}</p> : null}
      <p className="mt-3 text-sm text-muted">
        {snap?.message ?? "Reading Full-Build ledger state…"}
      </p>
      <p className="mt-1 font-mono text-2xs text-subtle">
        {snap?.healthDetail ?? "Health unread."}
        {snap?.catalogState ? ` · catalog ${snap.catalogState}` : ""}
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Tenant problems
          </h2>
          {!snap ? (
            <p className="mt-3 text-sm text-muted">Loading backend state…</p>
          ) : snap.problems.length === 0 ? (
            <p className="mt-3 rounded-lg bg-surface p-4 text-sm text-muted hairline">
              {snap.connected
                ? "Full-Build returned no tenant problems."
                : "Not connected. No tenant problem records are shown."}
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {snap.problems.map((problem) => (
                <li key={problem.id} className="flex items-center justify-between rounded-lg bg-surface px-3 py-2 hairline">
                  <div>
                    <p className="text-sm">{problem.title}</p>
                    <p className="font-mono text-2xs text-muted">{problem.id}</p>
                  </div>
                  <StateChip state={problem.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Verification runs
          </h2>
          <p className="mt-3 rounded-lg bg-surface p-4 text-sm text-muted hairline">
            Full-Build did not return a verification-run ledger for this
            session. No hardcoded VERIFIED row is shown.
          </p>
        </section>
      </div>

      <section className="mt-8">
        <h2 className="font-display text-xl font-semibold tracking-tight">
          21-stage solution pipeline
        </h2>
        <ol className="mt-3 grid gap-2 md:grid-cols-2">
          {SOLUTION_PIPELINE_STAGES.map((s, i) => (
            <li key={s} className="rounded-lg bg-surface px-3 py-2 hairline">
              <p className="font-mono text-2xs text-muted">{String(i + 1).padStart(2, "0")}</p>
              <p className="text-sm">{s.replace(/^Stage \d+:\s*/, "")}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-xl font-semibold tracking-tight">
          Full-Build 46-gate catalog
        </h2>
        <p className="mt-1 text-sm text-muted">
          Gate ids and names are the Full-Build definitions. Definitions are
          not execution evidence. Pass/fail results are not reported by a
          public Full-Build gate endpoint, so every gate is shown as not
          reported.
        </p>
        <ul className="mt-3 max-h-96 space-y-1 overflow-auto">
          {SOLVEX_SYSTEM_GATES.map((gate) => (
            <li
              key={gate.id}
              className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2 hairline"
            >
              <div>
                <p className="text-sm">{gate.name}</p>
                <p className="font-mono text-2xs text-muted">{gate.id}</p>
              </div>
              <StateChip state="NOT_REPORTED" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
