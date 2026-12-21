import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { compileProblem } from "@/lib/solvex/engine";
import { compileIntakeWithAI } from "@/lib/solvex/intake.functions";

export const Route = createFileRoute("/intake")({ component: ProblemIntake });

type Mode = "AI_ON" | "AI_OFF";

function ProblemIntake() {
  const [mode, setMode] = useState<Mode>("AI_OFF");
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const [impact, setImpact] = useState("");
  const [constraints, setConstraints] = useState("");
  const [desiredOutcome, setDesiredOutcome] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [resultKind, setResultKind] = useState<"info" | "error">("info");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setResult("");
    try {
      if (mode === "AI_OFF") {
        // Conventional path: deterministic local parsing only. No Daisy, model,
        // AI provider, AI extraction, or AI background job is invoked here.
        const deterministic = compileProblem(problem);
        if ("error" in deterministic) {
          setResultKind("error");
          setResult(deterministic.error);
        } else if ("unrecognized" in deterministic) {
          setResultKind("info");
          setResult(
            "Conventional intake structured successfully. This problem needs a human/operator to define its rules or solution method before deterministic compilation. No AI was called."
          );
        } else {
          setResultKind("info");
          setResult(
            `Conventional intake parsed by the deterministic SOLVEX compiler. Candidate type: ${deterministic.kind}. ${deterministic.summary} No AI was called. Candidate execution, independent verification, authorization, and persistent submission have not occurred.`
          );
        }
        return;
      }

      const response = await compileIntakeWithAI({
        data: { mode: "AI_ON", title, problem, impact, constraints, desiredOutcome },
      });
      if (!response.ok) {
        setResultKind("error");
        setResult(response.error);
      } else {
        setResultKind("info");
        setResult(response.proposal);
      }
    } catch (error) {
      setResultKind("error");
      setResult(error instanceof Error ? error.message : "Intake could not be processed.");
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
          Choose how this problem is processed. Your selection applies to this submission.
          Verification and authorization controls remain in force in either mode.
        </p>

        <section className="mt-8 rounded-xl border border-line bg-surface p-4" aria-labelledby="mode-heading">
          <h2 id="mode-heading" className="font-mono text-xs uppercase tracking-widest text-muted">Processing mode</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <button type="button" aria-pressed={mode === "AI_OFF"} onClick={() => setMode("AI_OFF")}
              className={`rounded-lg border p-4 text-left transition-colors ${mode === "AI_OFF" ? "border-signal bg-signal/10" : "border-line"}`}>
              <span className="block font-semibold">AI OFF · Conventional</span>
              <span className="mt-2 block text-sm text-muted">Deterministic parsing and structured manual review. No AI services.</span>
            </button>
            <button type="button" aria-pressed={mode === "AI_ON"} onClick={() => setMode("AI_ON")}
              className={`rounded-lg border p-4 text-left transition-colors ${mode === "AI_ON" ? "border-signal bg-signal/10" : "border-line"}`}>
              <span className="block font-semibold">AI ON · Assisted</span>
              <span className="mt-2 block text-sm text-muted">AI-assisted analysis and proposal generation.</span>
            </button>
          </div>
          <p className="mt-3 text-xs text-muted" role="status">
            {mode === "AI_OFF" ? "AI is disabled for this submission. No AI provider is contacted." : "AI-assisted analysis is enabled for this submission."}
          </p>
        </section>

        <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-line bg-surface p-5">
          <label className="block text-sm font-medium">Problem title
            <input required maxLength={2000} value={title} onChange={(event) => setTitle(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-md border border-line bg-bg px-3 text-sm" placeholder="What needs to be solved?" />
          </label>
          <label className="block text-sm font-medium">Describe the problem
            <textarea required maxLength={2000} rows={5} value={problem} onChange={(event) => setProblem(event.target.value)}
              className="mt-2 w-full rounded-md border border-line bg-bg p-3 text-sm" placeholder="Describe what is happening, including relevant facts." />
          </label>
          <label className="block text-sm font-medium">Impact
            <textarea required maxLength={2000} rows={2} value={impact} onChange={(event) => setImpact(event.target.value)}
              className="mt-2 w-full rounded-md border border-line bg-bg p-3 text-sm" placeholder="What is affected if this remains unresolved?" />
          </label>
          <label className="block text-sm font-medium">Constraints and requirements
            <textarea required maxLength={2000} rows={2} value={constraints} onChange={(event) => setConstraints(event.target.value)}
              className="mt-2 w-full rounded-md border border-line bg-bg p-3 text-sm" placeholder="Rules, limits, deadlines, resources, or conditions." />
          </label>
          <label className="block text-sm font-medium">Desired outcome
            <textarea required maxLength={2000} rows={2} value={desiredOutcome} onChange={(event) => setDesiredOutcome(event.target.value)}
              className="mt-2 w-full rounded-md border border-line bg-bg p-3 text-sm" placeholder="What would an acceptable result look like?" />
          </label>
          <button type="submit" disabled={busy}
            className="min-h-11 w-full rounded-md bg-signal px-4 font-semibold text-ink disabled:opacity-50">
            {busy ? "Processing…" : mode === "AI_OFF" ? "Process conventionally" : "Analyze with AI"}
          </button>
        </form>

        {result ? (
          <section className={`mt-5 whitespace-pre-wrap rounded-xl border p-4 text-sm leading-6 ${resultKind === "error" ? "border-gate text-gate" : "border-line bg-surface"}`} aria-live="polite">
            <h2 className="mb-2 font-mono text-xs uppercase tracking-widest">Intake result · {mode}</h2>
            {result}
          </section>
        ) : null}

        <p className="mt-5 text-xs leading-5 text-muted">
          This initial intake screen does not persist submissions or authorize execution. A candidate is not evidence or proof.
          Capability ≠ Authority ≠ Authorization ≠ Execution.
        </p>
      </div>
    </main>
  );
}
