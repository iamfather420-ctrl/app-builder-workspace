import { createFileRoute } from "@tanstack/react-router";
import { createClientOnlyFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { processIntakeWithSolvex } from "@/lib/solvex/intake.functions";
import {
  getMobileOidcConfig,
  getTenantSessionStatus,
  revokeTenantSession,
} from "@/lib/solvex/tenant-auth.functions";
const getTenantSessionToken = createClientOnlyFn(async () => {
  const client = await import("@/lib/solvex/tenant-auth.client");
  return client.getTenantSessionToken();
});
const clearTenantSessionToken = createClientOnlyFn(async () => {
  const client = await import("@/lib/solvex/tenant-auth.client");
  client.clearTenantSessionToken();
});
const beginTenantSignIn = createClientOnlyFn(async (config: import("@/lib/solvex/tenant-auth.functions").MobileOidcConfig) => {
  const client = await import("@/lib/solvex/tenant-auth.client");
  return client.beginTenantSignIn(config);
});

export const Route = createFileRoute("/intake")({ component: ProblemIntake });

type Mode = "AI_ON" | "AI_OFF";
type AuthState = "loading" | "signed_out" | "signed_in";

function ProblemIntake() {
  const [mode, setMode] = useState<Mode>("AI_OFF");
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [principal, setPrincipal] = useState<{ userId: string; email: string | null; tenantId: string; role: string } | null>(null);
  const [title, setTitle] = useState("");
  const [industry, setIndustry] = useState("");
  const [problem, setProblem] = useState("");
  const [impact, setImpact] = useState("");
  const [constraints, setConstraints] = useState("");
  const [desiredOutcome, setDesiredOutcome] = useState("");
  const [supportingDocuments, setSupportingDocuments] = useState<Array<{ filename: string; mimeType: string; contentBase64: string; size: number }>>([]);
  const [customerConfirmed, setCustomerConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [resultKind, setResultKind] = useState<"info" | "warning" | "error">("info");

  useEffect(() => {
    let active = true;
    async function loadSession() {
      if (!(await getTenantSessionToken())) {
        if (active) setAuthState("signed_out");
        return;
      }
      try {
        const session = await getTenantSessionStatus();
        if (active) {
          setPrincipal(session);
          setAuthState("signed_in");
        }
      } catch {
        await clearTenantSessionToken();
        if (active) {
          setPrincipal(null);
          setAuthState("signed_out");
        }
      }
    }
    void loadSession();
    return () => {
      active = false;
    };
  }, []);

  async function signIn() {
    setBusy(true);
    setResult("");
    try {
      const config = await getMobileOidcConfig();
      await beginTenantSignIn(config);
    } catch (error) {
      setResultKind("error");
      setResult(error instanceof Error ? error.message : "SOLVEX sign-in could not start.");
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await revokeTenantSession();
      await clearTenantSessionToken();
      setPrincipal(null);
      setAuthState("signed_out");
      setResult("SOLVEX tenant session revoked.");
    } catch (error) {
      setResultKind("error");
      setResult(error instanceof Error ? error.message : "SOLVEX sign-out could not be confirmed.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (authState !== "signed_in") {
      setResultKind("error");
      setResult("Sign in with the verified SOLVEX tenant account before submitting a problem.");
      return;
    }
    setBusy(true);
    setResult("");
    try {
      let description = [
        `Problem: ${problem.trim()}`,
        `Impact: ${impact.trim()}`,
        `Constraints: ${constraints.trim()}`,
        `Desired outcome: ${desiredOutcome.trim()}`,
      ].join("\n\n");

      if (mode === "AI_ON") {
        // This module is loaded only for AI_ON. AI_OFF never imports or calls Daisy.
        const { compileIntakeWithAI } = await import("@/lib/solvex/intake-ai.functions");
        const assisted = await compileIntakeWithAI({
          data: { mode: "AI_ON", title, problem, impact, industry, constraints, desiredOutcome },
        });
        description = [
          "Daisy AI-assisted intake normalization (assistance only):",
          assisted.normalizedProblem,
          "",
          "Original customer submission (preserved verbatim):",
          description,
        ].join("\n");
      }

      // Both modes converge on the exact same tenant-authenticated production
      // problem intake and customer-trial endpoints. No local candidate runner.
      const processed = await processIntakeWithSolvex({
        data: {
          mode,
          title,
          description,
          industry,
          constraints: constraints.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
          expectedOutcome: desiredOutcome.trim(),
          supportingDocuments: supportingDocuments.map(({ filename, mimeType, contentBase64 }) => ({
            filename, mimeType, contentBase64,
          })),
          customerConfirmed: true,
        },
      });
      setResultKind(processed.trialConfirmed ? "info" : "warning");
      setResult(processed.formattedReceipt);
    } catch (error) {
      setResultKind("error");
      setResult(error instanceof Error ? error.message : "SOLVEX intake could not be confirmed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh bg-void px-4 py-10 text-fg">
      <div className="mx-auto max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-widest text-muted">SOLVEX · Customer terminal</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">Problem intake</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
          Daisy AI is optional. The SOLVEX production problem-to-solution workflow remains the same in either mode.
        </p>

        <section className="mt-8 rounded-xl border border-line bg-surface p-4" aria-labelledby="tenant-heading">
          <h2 id="tenant-heading" className="font-mono text-xs uppercase tracking-widest text-muted">SOLVEX tenant sign-in</h2>
          {authState === "loading" ? (
            <p className="mt-3 text-sm text-muted">Verifying tenant session…</p>
          ) : authState === "signed_in" && principal ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{principal.email || "Verified SOLVEX account"}</p>
                <p className="mt-1 text-xs text-muted">Active tenant membership · {principal.role}</p>
              </div>
              <button type="button" onClick={signOut} disabled={busy}
                className="rounded-md border border-line px-3 py-2 text-sm disabled:opacity-50">
                Sign out
              </button>
            </div>
          ) : (
            <div className="mt-3">
              <p className="text-sm text-muted">Use the same verified OIDC tenant sign-in and active membership as the SOLVEX production terminal.</p>
              <button type="button" onClick={signIn} disabled={busy}
                className="mt-4 min-h-11 rounded-md bg-signal px-4 font-semibold text-ink disabled:opacity-50">
                Sign in with SOLVEX
              </button>
            </div>
          )}
        </section>

        <section className="mt-6 rounded-xl border border-line bg-surface p-4" aria-labelledby="mode-heading">
          <h2 id="mode-heading" className="font-mono text-xs uppercase tracking-widest text-muted">Daisy AI participation</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <button type="button" aria-pressed={mode === "AI_OFF"} onClick={() => setMode("AI_OFF")}
              className={`rounded-lg border p-4 text-left transition-colors ${mode === "AI_OFF" ? "border-signal bg-signal/10" : "border-line"}`}>
              <span className="block font-semibold">AI OFF · Conventional</span>
              <span className="mt-2 block text-sm text-muted">Daisy learning, language model, cognitive runtime, and AI services are not called. The same SOLVEX production workflow runs.</span>
            </button>
            <button type="button" aria-pressed={mode === "AI_ON"} onClick={() => setMode("AI_ON")}
              className={`rounded-lg border p-4 text-left transition-colors ${mode === "AI_ON" ? "border-signal bg-signal/10" : "border-line"}`}>
              <span className="block font-semibold">AI ON · Daisy assisted</span>
              <span className="mt-2 block text-sm text-muted">Daisy may assist with intake normalization, then the same SOLVEX production workflow runs.</span>
            </button>
          </div>
          <p className="mt-3 text-xs text-muted" role="status">
            {mode === "AI_OFF"
              ? "AI OFF is a hard routing boundary: no Daisy AI or external language model request is made."
              : "AI ON permits Daisy assistance only. Daisy does not receive production execution, authorization, or release authority."}
          </p>
        </section>

        <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-line bg-surface p-5">
          <label className="block text-sm font-medium">Problem title
            <input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-sm" placeholder="What needs to be solved?" />
          </label>
          <label className="block text-sm font-medium">Industry
            <input required maxLength={120} value={industry} onChange={(event) => setIndustry(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-sm" placeholder="Industry or business area" />
          </label>
          <label className="block text-sm font-medium">Describe the problem
            <textarea required maxLength={1800} rows={5} value={problem} onChange={(event) => setProblem(event.target.value)}
              className="mt-2 w-full rounded-md border border-line bg-bg p-3 text-sm" placeholder="Describe what is happening, including relevant facts." />
          </label>
          <label className="block text-sm font-medium">Impact
            <textarea required maxLength={1800} rows={2} value={impact} onChange={(event) => setImpact(event.target.value)}
              className="mt-2 w-full rounded-md border border-line bg-bg p-3 text-sm" placeholder="What is affected if this remains unresolved?" />
          </label>
          <label className="block text-sm font-medium">Constraints and requirements
            <textarea required maxLength={1800} rows={3} value={constraints} onChange={(event) => setConstraints(event.target.value)}
              className="mt-2 w-full rounded-md border border-line bg-bg p-3 text-sm" placeholder="Put each constraint on a separate line." />
          </label>
          <label className="block text-sm font-medium">Desired outcome
            <textarea required maxLength={4000} rows={2} value={desiredOutcome} onChange={(event) => setDesiredOutcome(event.target.value)}
              className="mt-2 w-full rounded-md border border-line bg-bg p-3 text-sm" placeholder="What would an acceptable result look like?" />
          </label>
          <label className="block text-sm font-medium">Supporting documents
            <input
              type="file"
              multiple
              accept=".pdf,.txt,.json,.png,.jpg,.jpeg,application/pdf,text/plain,application/json,image/png,image/jpeg"
              className="mt-2 block w-full text-sm"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                void Promise.all(files.map(async (file) => {
                  const buffer = await file.arrayBuffer();
                  const bytes = new Uint8Array(buffer);
                  let binary = "";
                  bytes.forEach((value) => { binary += String.fromCharCode(value); });
                  return {
                    filename: file.name,
                    mimeType: file.type,
                    contentBase64: btoa(binary),
                    size: file.size,
                  };
                })).then((encoded) => {
                  const next = [...supportingDocuments, ...encoded];
                  const total = next.reduce((sum, item) => sum + item.size, 0);
                  if (next.length > 3) {
                    setResultKind("error");
                    setResult("Attach no more than 3 supporting documents.");
                    return;
                  }
                  if (encoded.some((item) => item.size <= 0 || item.size > 512 * 1024) || total > 600 * 1024) {
                    setResultKind("error");
                    setResult("Each supporting document must be 1 byte to 512 KiB, and 600 KiB combined.");
                    return;
                  }
                  setSupportingDocuments(next);
                }).catch(() => {
                  setResultKind("error");
                  setResult("Supporting documents could not be read.");
                });
                event.target.value = "";
              }}
            />
            <span className="mt-2 block text-xs text-muted">PDF, TXT, JSON, PNG, or JPEG. Up to 3 files, 512 KiB each, 600 KiB total. These upload with the problem as Full-Build `supporting_documents`.</span>
            {supportingDocuments.length > 0 ? (
              <ul className="mt-2 space-y-1 text-xs text-muted">
                {supportingDocuments.map((document) => (
                  <li key={`${document.filename}-${document.size}`} className="flex items-center justify-between gap-3">
                    <span>{document.filename} · {document.size} bytes</span>
                    <button type="button" className="underline" onClick={() => setSupportingDocuments((current) => current.filter((item) => item !== document))}>
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </label>
          <label className="flex items-start gap-3 text-sm leading-5">
            <input type="checkbox" required checked={customerConfirmed}
              onChange={(event) => setCustomerConfirmed(event.target.checked)}
              className="mt-1 h-4 w-4" />
            <span>I authorize SOLVEX to start the existing bounded pre-purchase customer trial for this submission. This does not authorize production release, publication, or delivery.</span>
          </label>
          <button type="submit" disabled={busy || authState !== "signed_in" || !customerConfirmed}
            className="min-h-11 w-full rounded-md bg-signal px-4 font-semibold text-ink disabled:opacity-50">
            {busy ? "Submitting…" : mode === "AI_OFF" ? "Run conventional SOLVEX workflow" : "Run Daisy-assisted SOLVEX workflow"}
          </button>
        </form>

        {result ? (
          <section className={`mt-5 whitespace-pre-wrap rounded-xl border p-4 text-sm leading-6 ${resultKind === "error" ? "border-gate text-gate" : resultKind === "warning" ? "border-yellow-600 text-yellow-200" : "border-line bg-surface"}`} aria-live="polite">
            <h2 className="mb-2 font-mono text-xs uppercase tracking-widest">SOLVEX production result · {mode}</h2>
            {result}
          </section>
        ) : null}

        <p className="mt-5 text-xs leading-5 text-muted">
          Both modes use the same production workflow and its existing controls. Verification is not authorization, and authorization is not execution.
          Capability ≠ Authority ≠ Authorization ≠ Execution.
        </p>
      </div>
    </main>
  );
}
