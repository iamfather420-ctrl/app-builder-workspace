import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/nav";
import { UniversalOperatorPanel } from "@/components/UniversalOperatorPanel";
import { authClient } from "@/lib/auth/client";

export const Route = createFileRoute("/operators")({ component: OperatorsPage });

function OperatorsPage() {
  const session = authClient.useSession();
  const authenticated = Boolean(session.data?.user);
  const apiBaseUrl = import.meta.env.VITE_SOLVEX_API_BASE_URL ?? "";

  return (
    <PageShell>
      <main className="mx-auto max-w-6xl px-4 py-10">
        <p className="font-mono text-2xs uppercase tracking-mark text-muted">
          Full-Build · shared operator registry
        </p>
        <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight">
          Universal operators
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          One authenticated catalog shared by the .space terminal and unified APK.
          Catalog availability describes capability and configuration—not permission
          to execute, a completed build, or verified installation.
        </p>
        {session.isPending ? (
          <p className="mt-6 text-sm text-muted" role="status">Checking tenant session…</p>
        ) : (
          <div className="mt-8 rounded-xl bg-surface p-5 hairline">
            <UniversalOperatorPanel
              apiBaseUrl={apiBaseUrl}
              authenticated={authenticated}
            />
          </div>
        )}
        {!apiBaseUrl && (
          <p className="mt-4 text-xs text-muted">
            Using same-origin API routing. Configure VITE_SOLVEX_API_BASE_URL when
            the Full-Build API is hosted on a separate origin.
          </p>
        )}
      </main>
    </PageShell>
  );
}
