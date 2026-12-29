import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ParaiStrip } from "@/components/parai";
import { StateChip } from "@/components/ui/badge";
import { agents } from "@/lib/registry";
import { executionGates } from "@/lib/solvex/gates-data";
import { solvexNodes } from "@/lib/solvex/nodes-data";
import { manifest } from "@/lib/manifest";
import { useAppStore } from "@/lib/store";

export const Route = createFileRoute("/space/")({ component: SpaceHome });

function SpaceHome() {
  const runs = useAppStore((s) => s.runs);
  const orders = useAppStore((s) => s.orders);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { k: "DFRL", v: `${manifest.dfrl.unsat}/${manifest.dfrl.total}`, s: "UNSAT · Z3 WASM" },
          { k: "Nodes", v: `${manifest.daisyNodes.executed}`, s: "executed / 54" },
          { k: "Invariants", v: `${manifest.invariants.passed}/${manifest.invariants.total}`, s: "enterprise tests" },
          { k: "PayPal", v: manifest.gateways.paypal, s: "DN-35 · not a charge" },
        ].map((c) => (
          <div key={c.k} className="rounded-xl bg-surface p-4 hairline">
            <p className="font-mono text-2xs uppercase tracking-kicker text-muted">
              {c.k}
            </p>
            <p className="mt-2 font-display text-3xl font-bold tracking-tight tabular-nums">
              {c.v}
            </p>
            <p className="mt-1 font-mono text-3xs text-muted">{c.s}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-3 md:grid-cols-2">
        <Link
          to="/terminal"
          className="flex items-center justify-between gap-4 rounded-xl bg-surface p-5 hairline hairline-hover"
        >
          <div>
            <p className="font-mono text-2xs uppercase tracking-kicker text-muted">
              Same engine · operational terminal
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold tracking-tight">
              Prove before power
            </h2>
            <p className="mt-1 max-w-xl text-sm text-muted">
              Compile a candidate from a real problem, run the local preview, and keep release withheld until the checks pass.
            </p>
          </div>
          <ArrowRight className="size-4 shrink-0" />
        </Link>
        <Link
          to="/operators"
          className="flex items-center justify-between gap-4 rounded-xl bg-surface p-5 hairline hairline-hover"
        >
          <div>
            <p className="font-mono text-2xs uppercase tracking-kicker text-muted">
              Shared Full-Build catalog
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold tracking-tight">
              Universal operators
            </h2>
            <p className="mt-1 max-w-xl text-sm text-muted">
              Inspect platform routes, worker configuration, blockers, and evidence limits from the shared backend.
            </p>
          </div>
          <ArrowRight className="size-4 shrink-0" />
        </Link>
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Live PARAI
          </h2>
          <Link to="/space/execution" className="text-xs uppercase tracking-kicker text-muted hover:text-fg">
            Open MMTAI
          </Link>
        </div>
        <ParaiStrip active={runs[0]?.stage} compact />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="font-display text-xl font-semibold tracking-tight">
            15-gate pipeline
          </h2>
          <p className="mt-1 font-mono text-2xs text-muted">
            {manifest.gates.passed}/{manifest.gates.total} passed · {manifest.gates.verdict}
          </p>
          <ul className="mt-3 max-h-72 space-y-1 overflow-auto">
            {executionGates.map((g) => (
              <li
                key={g.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2 hairline"
              >
                <div>
                  <p className="text-sm">{g.name}</p>
                  <p className="font-mono text-2xs text-muted">{g.id}</p>
                </div>
                <StateChip state={g.passed ? "VERIFIED" : g.status} />
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Registered intelligences
          </h2>
          <ul className="mt-3 space-y-2">
            {agents.slice(0, 6).map((a) => (
              <li key={a.id}>
                <Link
                  to="/registry/$id"
                  params={{ id: a.id }}
                  className="flex items-center justify-between rounded-lg bg-surface px-3 py-2 hairline hover:bg-elevated"
                >
                  <span className="text-sm">{a.name}</span>
                  <StateChip state={a.evidence} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Daisy nodes
          </h2>
          <Link to="/space/nodes" className="text-xs uppercase tracking-kicker text-muted hover:text-fg">
            All 54
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6">
          {solvexNodes.slice(0, 12).map((n) => (
            <div key={n.id} className="rounded-lg bg-surface p-3 hairline">
              <p className="font-mono text-2xs text-muted">{n.id}</p>
              <p className="mt-1 text-sm leading-snug">{n.name}</p>
              <p className="mt-2 font-mono text-2xs uppercase tracking-kicker text-ok">
                {n.status}
              </p>
            </div>
          ))}
        </div>
      </section>

      {orders[0] ? (
        <p className="mt-8 font-mono text-3xs text-muted">
          Last commerce: {orders[0].id} · {orders[0].status}
        </p>
      ) : null}
    </div>
  );
}
