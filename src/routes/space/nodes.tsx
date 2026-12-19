import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { StateChip } from "@/components/ui/badge";
import { solvexNodes } from "@/lib/solvex/nodes-data";
import { manifest } from "@/lib/manifest";

export const Route = createFileRoute("/space/nodes")({ component: NodesPage });

export function NodesPage() {
  const cats = useMemo(
    () => ["ALL", ...Array.from(new Set(solvexNodes.map((n) => n.category)))],
    [],
  );
  const [cat, setCat] = useState("ALL");
  const list = cat === "ALL" ? solvexNodes : solvexNodes.filter((n) => n.category === cat);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">
        Node registry
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        {manifest.daisyNodes.total} Daisy nodes registered, instantiated,
        reachable, executed, output asserted, evidence generated. Recorded from
        Full-Build daisy-54-node-execution.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {cats.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={
              cat === c
                ? "rounded-md bg-fg px-3 py-2 text-xs uppercase tracking-kicker text-bg"
                : "rounded-md px-3 py-2 text-xs uppercase tracking-kicker text-muted hairline"
            }
          >
            {c.replaceAll("_", " ")}
          </button>
        ))}
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((n) => (
          <article key={n.id} className="rounded-xl bg-surface p-4 hairline">
            <div className="flex items-center justify-between">
              <p className="font-mono text-3xs text-muted">{n.id}</p>
              <StateChip state={n.status} />
            </div>
            <h2 className="mt-2 font-display text-lg font-semibold tracking-tight">
              {n.name}
            </h2>
            <p className="mt-1 text-xs uppercase tracking-kicker text-muted">
              {n.category.replaceAll("_", " ")}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted">{n.purpose}</p>
            <div className="mt-4 flex flex-wrap gap-2 font-mono text-2xs text-muted">
              <span>{n.execution_mode.replaceAll("_", " ")}</span>
              <span>{n.duration_ms.toFixed(2)} ms</span>
              {n.evidence_hash ? (
                <span>{n.evidence_hash.slice(0, 10)}…</span>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
