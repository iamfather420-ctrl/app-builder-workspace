import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/nav";

export const Route = createFileRoute("/clean-web")({
  component: CleanWebRoute,
});

function CleanWebRoute() {
  return (
    <PageShell>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="font-mono text-2xs uppercase tracking-kicker text-muted">
          Clean Web
        </p>
        <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight">
          Clean Web is unavailable
        </h1>
        <p className="mt-4 text-sm leading-6 text-muted">
          This page previously called same-origin routes `/api/ledger`,
          `/api/tethers`, `/api/engine/process`, and `/api/status/maturity`.
          Those routes are not mounted in this app, and Full-Build does not
          expose them. Live probes against Kinetic return HTTP 404.
        </p>
        <p className="mt-3 text-sm leading-6 text-muted">
          Clean Web stays disabled until Full-Build publishes a real contract
          for these reads and writes. No local ledger, tether, or engine
          receipt is fabricated here.
        </p>
      </main>
    </PageShell>
  );
}
