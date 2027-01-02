import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { StateChip } from "@/components/ui/badge";
import { ParaiStrip } from "@/components/parai";
import {
  getFullBuildExecutionStatus,
  type FullBuildExecutionStatus,
} from "@/lib/solvex/full-build-status.functions";
import { TERMINAL_SESSION_CAVEAT } from "@/lib/solvex/product-readback";

export const Route = createFileRoute("/space/execution")({
  component: ExecutionPage,
});

export function ExecutionPage() {
  const [status, setStatus] = useState<FullBuildExecutionStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getFullBuildExecutionStatus()
      .then((row) => {
        if (live) setStatus(row);
      })
      .catch((err: unknown) => {
        if (live) {
          setError(err instanceof Error ? err.message : "Full-Build execution status unread.");
        }
      });
    return () => {
      live = false;
    };
  }, []);

  const executionState = status?.executionState ?? "NOT_CONNECTED";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">
        MMTAI execution
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Track B. Execution status and receipts come only from Full-Build.
        This page does not run a local timer and does not mint a receipt.
      </p>

      <div className="mt-6 rounded-xl bg-surface p-5 hairline">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-2xs uppercase tracking-kicker text-muted">
            Full-Build execution boundary
          </p>
          <StateChip state={executionState} />
        </div>
        <p className="mt-3 text-sm text-muted">
          {error ?? status?.message ?? "Reading Full-Build execution status…"}
        </p>
        <p className="mt-2 font-mono text-2xs text-subtle">
          {status?.healthDetail ?? "Health unread."}
          {status?.tenantId ? ` · tenant ${status.tenantId}` : ""}
        </p>
      </div>

      <div className="mt-6">
        <ParaiStrip compact />
      </div>

      <section className="mt-6">
        <h2 className="font-display text-xl font-semibold tracking-tight">
          Tenant solution jobs
        </h2>
        {!status ? (
          <p className="mt-3 text-sm text-muted">Loading backend state…</p>
        ) : status.jobs.length === 0 ? (
          <p className="mt-3 rounded-lg bg-surface p-4 text-sm text-muted hairline">
            {status.connected
              ? "No Full-Build solution job is recorded for this tenant. Status remains not executed."
              : "Not connected. No execution receipt is shown."}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {status.jobs.map((job) => (
              <li key={job.jobId} className="rounded-lg bg-surface p-3 hairline">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm">Job {job.jobId}</p>
                    <p className="mt-1 font-mono text-2xs text-muted">
                      problem {job.problemId} · {job.state}
                    </p>
                    {job.sourceSha256 ? (
                      <p className="mt-1 font-mono text-2xs text-subtle">
                        source {job.sourceSha256}
                      </p>
                    ) : (
                      <p className="mt-1 font-mono text-2xs text-subtle">
                        No Full-Build receipt digest returned.
                      </p>
                    )}
                    {job.publicationAuthorization ? (
                      <p className="mt-1 font-mono text-2xs text-subtle">
                        publication {job.publicationAuthorization}
                      </p>
                    ) : null}
                    {job.product.openable && job.product.productUrl ? (
                      <>
                        <p className="mt-2 text-sm">
                          <a
                            href={job.product.productUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="underline"
                          >
                            Open generated product on uarefake.space
                          </a>
                        </p>
                        <p className="mt-1 font-mono text-2xs text-subtle">
                          product {job.product.productId}
                          {job.product.productStatus
                            ? ` · status ${job.product.productStatus}`
                            : ""}
                          {job.product.productAvailability
                            ? ` · availability ${job.product.productAvailability}`
                            : ""}
                          {job.product.releaseAuthorization
                            ? ` · release ${job.product.releaseAuthorization}`
                            : ""}
                        </p>
                        {job.product.artifactSha256 ? (
                          <p className="mt-1 font-mono text-2xs text-subtle">
                            artifact sha256 {job.product.artifactSha256}
                          </p>
                        ) : null}
                        <p className="mt-1 text-2xs text-subtle">{TERMINAL_SESSION_CAVEAT}</p>
                      </>
                    ) : job.product.blockedLabel ? (
                      <>
                        <p className="mt-2 text-sm text-muted" role="status">
                          {job.product.blockedLabel}
                        </p>
                        {job.product.productId ? (
                          <p className="mt-1 font-mono text-2xs text-subtle">
                            product record {job.product.productId} — not openable
                            {job.product.productStatus
                              ? ` · status ${job.product.productStatus}`
                              : ""}
                            {job.product.productAvailability
                              ? ` · availability ${job.product.productAvailability}`
                              : ""}
                          </p>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                  <StateChip state={job.jobStatus ?? "NOT_EXECUTED"} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
