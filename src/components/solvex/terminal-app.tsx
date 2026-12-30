import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { canonicalize, formatValue, sanitize, sha256 } from "@/lib/solvex/canonical";
import { ensureRuntime, executeInWorker } from "@/lib/solvex/client-runtime";
import {
  PROVE_PROBLEM,
  WITNESS_TEXT,
  compileFreeform,
  compileProblem,
  wrapCustomerModule,
  type CompileHit,
} from "@/lib/solvex/engine";
import { compileRemoteJit, executeJit } from "@/lib/solvex/jit.functions";
import { policyDenial } from "@/lib/solvex/policy";
import { contradictionScan } from "@/lib/solvex/proof-terminal";
import type { Check, ExecResult, Json, Receipt, SealedModule, ServerExec, TermLine } from "@/lib/solvex/types";
import { independentChecks } from "@/lib/solvex/verify";

const BLOCKED = new Set([
  "export", "clone", "dump", "cat", "source", "cp", "scp", "wget", "curl", "bash", "sh", "rm", "sudo", "eval", "node", "python",
]);

const BANNER: Omit<TermLine, "id">[] = [
  { kind: "sys", text: "SOLVEX  ·  INFINITE SPACE SOLUTION ENGINE" },
  { kind: "sys", text: "PROVE BEFORE POWER" },
  { kind: "sys", text: "LOCAL PREVIEW ONLY · browser-worker execution; production runtime and release authorization are not connected." },
];

type DeckTab = "source" | "output" | "verify" | "market";
type Panel = "terminal" | "proof" | "market";

function readMarket(): Receipt[] {
  // The marketplace must be read from the tenant-scoped SOLVEX service.
  // Browser-local records are not authorization and are never listed here.
  return [];
}

function lineClass(kind: TermLine["kind"]): string {
  if (kind === "in") return "text-signal";
  if (kind === "fault") return "text-gate";
  if (kind === "ok") return "text-paper";
  if (kind === "code") return "text-paper";
  return "text-mute";
}

export function TerminalApp() {
  const runServer = useServerFn(executeJit);
  const compileRemote = useServerFn(compileRemoteJit);
  const [lines, setLines] = useState<TermLine[]>(() => BANNER.map((line, id) => ({ ...line, id })));
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [runtimeId, setRuntimeId] = useState("starting");
  const [module, setModule] = useState<SealedModule | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [valueText, setValueText] = useState("");
  const [market, setMarket] = useState<Receipt[]>([]);
  const [deck, setDeck] = useState<DeckTab>("output");
  const [panel, setPanel] = useState<Panel>("terminal");
  const [title, setTitle] = useState("Warehouse instruments");
  const [description, setDescription] = useState(WITNESS_TEXT);
  const nextId = useRef(BANNER.length);
  const history = useRef<string[]>([]);
  const historyAt = useRef(-1);
  const composing = useRef<string[] | null>(null);
  const vault = useRef(new Map<string, SealedModule>());
  const moduleRef = useRef<SealedModule | null>(null);
  const receiptRef = useRef<Receipt | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const handleRef = useRef<(line: string) => Promise<void>>(async () => {});

  function push(line: Omit<TermLine, "id">) {
    const id = nextId.current++;
    setLines((current) => [...current, { ...line, id }]);
  }

  function pushMany(batch: Omit<TermLine, "id">[]) {
    setLines((current) => {
      const added = batch.map((line) => ({ ...line, id: nextId.current++ }));
      return [...current, ...added];
    });
  }

  useEffect(() => {
    moduleRef.current = module;
  }, [module]);
  useEffect(() => {
    receiptRef.current = receipt;
  }, [receipt]);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [lines, busy]);
  useEffect(() => {
    setMarket(readMarket());
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const id = await ensureRuntime();
        if (cancelled) return;
        setRuntimeId(id);
        push({ kind: "sys", text: `runtime  ${id}` });
        push({ kind: "sys", text: "runtime  browser worker preview    server execution BLOCKED until secure SOLVEX runtime is connected" });
        await handleRef.current("prove");
      } catch (error) {
        if (!cancelled) {
          push({ kind: "fault", text: error instanceof Error ? error.message : "Isolate failed to start." });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function seal(hit: CompileHit): Promise<SealedModule> {
    const digest = await sha256(hit.source);
    const mod: SealedModule = {
      id: `sx-${digest.slice(0, 12)}`,
      problem: hit.problem,
      kind: hit.kind,
      source: hit.source,
      spec: hit.spec,
      summary: hit.summary,
      level: hit.level,
    };
    vault.current.set(mod.id, mod);
    setModule(mod);
    moduleRef.current = mod;
    return mod;
  }

  async function executeModule(mod: SealedModule, args: Json, showSource: boolean) {
    setBusy(true);
    setDeck("output");
    setPanel("terminal");
    const denial = policyDenial(mod.source);
    if (denial) {
      push({ kind: "fault", text: `SEAL: ${denial}` });
      setBusy(false);
      return;
    }
    push({ kind: "sys", text: `preview compiler  ${mod.id}  ${mod.kind}  ${mod.level}` });
    push({ kind: "sys", text: mod.summary });
    if (showSource) {
      push({ kind: "sys", text: "—— JIT SOURCE PREVIEW (visible in browser; not a protected production artifact) ——" });
      pushMany(mod.source.split("\n").map((text) => ({ kind: "code" as const, text, sealed: true })));
    } else {
      push({ kind: "sys", text: `reload  preview module ${mod.id}  source is available to this browser` });
    }
    push({ kind: "sys", text: "browser worker  local preview executing" });
    let worker: ExecResult;
    try {
      worker = await executeInWorker(mod.source, args);
    } catch (error) {
      worker = { ok: false, error: error instanceof Error ? error.message : String(error), logs: [], durationMs: 0 };
    }
    pushMany(worker.logs.map((text) => ({ kind: "out" as const, text })));
    if (worker.ok) {
      push({ kind: "ok", text: `worker  ok  ${worker.durationMs}ms` });
      push({ kind: "ok", text: `worker value  ${formatValue(worker.value)}` });
    } else {
      push({ kind: "fault", text: `worker  FAULT  ${worker.durationMs}ms  ${worker.error}` });
    }

    let second: ExecResult | null = null;
    if (worker.ok) {
      push({ kind: "sys", text: "isolate  second run for the provision receipt" });
      try {
        second = await executeInWorker(mod.source, args);
      } catch (error) {
        second = { ok: false, error: error instanceof Error ? error.message : String(error), logs: [], durationMs: 0 };
      }
    }
    const left = worker.ok ? canonicalize(worker.value) : "";
    const again = second?.ok ? canonicalize(second.value) : "";
    const localDeterministic = Boolean(worker.ok && second?.ok && left === again);

    push({ kind: "sys", text: "server  secure remote runtime check (fail-closed)" });
    let server: ServerExec | null = null;
    try {
      server = await runServer({ data: { source: mod.source, args } });
    } catch (error) {
      push({ kind: "fault", text: `server  FAULT  ${error instanceof Error ? error.message : String(error)}` });
    }
    if (server) {
      const first = server.first;
      if (first.ok) push({ kind: "ok", text: `server value  ${formatValue(first.value)}` });
      else push({ kind: "fault", text: `server  FAULT  ${first.error}` });
      push({
        kind: server.deterministic ? "ok" : "fault",
        text: `server  ${first.ok ? "ok" : "fault"}  ${first.durationMs}ms  deterministic ${server.deterministic ? "yes" : "no"}`,
      });
    }

    const checks: Check[] = [];
    const workerOk = worker.ok;
    checks.push({
      name: "dirty-candidate-ran",
      pass: workerOk,
      detail: workerOk ? "The terminal browser worker ran the candidate; this is preview evidence only." : worker.error,
    });
    checks.push({
      name: "isolate-repeat",
      pass: localDeterministic,
      detail: localDeterministic
        ? "Second isolate run returned the same value."
        : "The candidate did not repeat.",
    });
    if (worker.ok) {
      checks.push(...independentChecks(mod.spec, worker.value, args));
      if (mod.kind === "constraint-scan") {
        const record = worker.value as { contradictions?: unknown };
        const text = args && typeof args === "object" && !Array.isArray(args) && typeof args.text === "string" ? args.text : mod.problem;
        const expected = contradictionScan(text);
        const got = Array.isArray(record.contradictions) ? record.contradictions.map(String) : [];
        const pass = got.length === expected.length && got.every((item, index) => item === expected[index]);
        checks.push({
          name: "independent-scan",
          pass,
          detail: pass ? `${expected.length} contradiction(s) confirmed.` : "Scan disagreed with the independent reader.",
        });
      }
    }
    const serverOk = Boolean(server?.first.ok);
    const right = server?.first.ok ? canonicalize(server.first.value) : "";
    const agreement = workerOk && serverOk && left === right;
    checks.push({
      name: "production-runtime",
      pass: serverOk,
      detail: serverOk ? "Remote runtime returned a value." : "Production runtime is not connected. This does not erase the isolate receipt.",
    });
    const provision = checks.filter((check) => check.name !== "production-runtime");
    const verification: "PASS" | "FAIL" = provision.length > 0 && provision.every((check) => check.pass) ? "PASS" : "FAIL";
    for (const check of checks) {
      push({ kind: check.pass ? "ok" : "fault", text: `verify  ${check.pass ? "PASS" : "FAIL"}  ${check.name}  ${check.detail}` });
    }
    const sourceHash = server?.sourceHash ?? (await sha256(mod.source));
    const outputHash = await sha256(workerOk ? left : worker.error);
    const issuedAt = new Date().toISOString();
    const body = {
      softwareId: mod.id,
      problem: mod.problem,
      kind: mod.kind,
      level: mod.level,
      verification,
      checks,
      sourceHash,
      outputHash,
      agreement,
      deterministic: localDeterministic,
      workerMs: worker.durationMs,
      serverMs: server?.first.durationMs ?? 0,
      issuedAt,
      authorized: false,
      power: "WITHHELD" as const,
    };
    const next: Receipt = { ...body, receiptHash: await sha256(canonicalize(body)) };
    setReceipt(next);
    receiptRef.current = next;
    setLogs(worker.logs);
    setValueText(workerOk ? formatValue(worker.value) : worker.error);
    setDeck("verify");
    push({
      kind: verification === "PASS" ? "ok" : "fault",
      text: `terminal preview receipt  ${next.receiptHash.slice(0, 16)}  JIT ${verification}  ${mod.id}  production power WITHHELD`,
    });
    push({
      kind: "sys",
      text: verification === "PASS"
        ? "gate  the browser preview candidate ran, repeated, and matched a local reference check. This is not a Daisy attestation. Production power stays withheld."
        : "gate  the candidate did not prove. Release refused.",
    });
    setBusy(false);
  }

  async function handleLine(raw: string) {
    const line = raw.replace(/\s+$/, "");
    if (composing.current) {
      push({ kind: "in", text: `… ${line}` });
      if (line.trim() === ".") {
        const body = composing.current.join("\n");
        composing.current = null;
        const source = wrapCustomerModule(body);
        const denial = policyDenial(source);
        if (denial) {
          push({ kind: "fault", text: `SEAL: ${denial}` });
          return;
        }
        const mod = await seal({
          problem: "customer jit",
          kind: "customer-jit",
          source,
          spec: { type: "custom", summary: "Customer-supplied module" },
          summary: "Customer module admitted to the isolate.",
          level: "REEXECUTION",
        });
        await executeModule(mod, null, true);
      } else {
        composing.current.push(line);
      }
      return;
    }

    const trimmed = line.trim();
    if (!trimmed) return;
    history.current.push(trimmed);
    historyAt.current = history.current.length;
    push({ kind: "in", text: `solvex> ${trimmed}` });
    const name = (trimmed.match(/^(\S+)/)?.[1] ?? "").toLowerCase();
    const rest = trimmed.slice(name.length).trim();

    if (BLOCKED.has(name)) {
      push({ kind: "fault", text: `SEAL: \`${name}\` is refused in this preview. Browser-delivered source is not confidential; production artifacts must remain in the remote runtime.` });
      return;
    }

    if (name === "help") {
      pushMany([
        { kind: "out", text: "prove                         compile, run, and verify the route witness" },
        { kind: "out", text: "solve <problem>               local demo compiler emits preview code and runs it in browser worker" },
        { kind: "out", text: "solve --grok <problem>        unavailable; external language-model compilers are not allowed" },
        { kind: "out", text: "js <expression>               execute an expression in the isolate" },
        { kind: "out", text: "jit                           enter a module; finish with a lone ." },
        { kind: "out", text: "run / call <json>             re-run or test the sealed module with your arguments" },
        { kind: "out", text: "verify / receipt / authorize  local preview checks; production release remains server-gated" },
        { kind: "out", text: "market / policy / status / clear" },
        { kind: "sys", text: "examples: solve fib 10    solve paradox liar    solve sat (a | b) & (~a | c) & (~b | ~c)" },
      ]);
      return;
    }
    if (name === "clear") {
      nextId.current = 0;
      setLines([]);
      return;
    }
    if (name === "status") {
      push({ kind: "out", text: `runtime ${runtimeId}` });
      push({ kind: "out", text: `module ${moduleRef.current?.id ?? "none"}  vault ${vault.current.size}  market ${market.length}` });
      return;
    }
    if (name === "policy") {
      pushMany([
        { kind: "sys", text: "Browser-worker execution is a local preview, not a production security boundary." },
        { kind: "out", text: "The app server refuses to execute untrusted JIT source; a dedicated isolated SOLVEX runtime is required." },
        { kind: "out", text: "The browser receives preview source, so UI copy restrictions cannot guarantee source confidentiality." },
        { kind: "out", text: "Receipts shown here are preview evidence only; production evidence must be persisted and independently attested server-side." },
      ]);
      return;
    }
    if (name === "prove") {
      const hit = compileProblem(PROVE_PROBLEM);
      if ("error" in hit || "unrecognized" in hit) {
        push({ kind: "fault", text: "Prove witness failed to compile." });
        return;
      }
      await executeModule(await seal(hit), null, true);
      return;
    }
    if (name === "solve") {
      const remote = rest.startsWith("--grok");
      const problem = remote ? rest.replace(/^--grok\s*/, "") : rest;
      if (!problem) {
        push({ kind: "fault", text: "solve needs a problem." });
        return;
      }
      if (remote) {
        push({ kind: "sys", text: "engine  remote compile is closed; no external language model is called" });
        const compiled = await compileRemote({ data: { problem } });
        if (!compiled.ok) {
          push({ kind: "fault", text: compiled.error });
          return;
        }
        await executeModule(
          await seal({
            problem,
            kind: "remote-jit",
            source: compiled.source,
            spec: { type: "custom", summary: compiled.summary },
            summary: compiled.summary,
            level: "REEXECUTION",
          }),
          null,
          true,
        );
        return;
      }
      const hit = compileProblem(problem);
      if ("error" in hit) {
        push({ kind: "fault", text: hit.error });
        return;
      }
      const compiled = "unrecognized" in hit ? compileFreeform(problem) : hit;
      await executeModule(await seal(compiled), null, true);
      return;
    }
    if (name === "js") {
      if (!rest) {
        push({ kind: "fault", text: "js needs an expression." });
        return;
      }
      const hit = compileProblem(rest);
      const compiled: CompileHit =
        "source" in hit
          ? hit
          : {
              problem: rest,
              kind: "expression-jit",
              source: `function solve(args) {\n  return (${rest});\n}`,
              spec: { type: "custom", summary: rest },
              summary: "Expression wrapped as solve(args) and executed.",
              level: "REEXECUTION",
            };
      const denial = policyDenial(compiled.source);
      if (denial) {
        push({ kind: "fault", text: `SEAL: ${denial}` });
        return;
      }
      await executeModule(await seal(compiled), null, true);
      return;
    }
    if (name === "jit") {
      composing.current = [];
      push({ kind: "sys", text: "jit  enter the module. A line containing only . executes it." });
      return;
    }
    if (name === "run" || name === "call") {
      const current = moduleRef.current;
      if (!current) {
        push({ kind: "fault", text: "No sealed module is loaded." });
        return;
      }
      let args: Json = null;
      if (name === "call") {
        try {
          args = sanitize(JSON.parse(rest));
        } catch {
          push({ kind: "fault", text: "call expects a JSON argument, for example call {\"n\":8}" });
          return;
        }
      }
      await executeModule(current, args, false);
      return;
    }
    if (name === "verify") {
      const current = receiptRef.current;
      if (!current) {
        push({ kind: "fault", text: "Nothing has been executed yet." });
        return;
      }
      push({ kind: current.verification === "PASS" ? "ok" : "fault", text: `verify  ${current.verification}  ${current.softwareId}` });
      return;
    }
    if (name === "receipt") {
      const current = receiptRef.current;
      if (!current) {
        push({ kind: "fault", text: "No execution receipt yet." });
        return;
      }
      push({ kind: "out", text: formatValue(current) });
      return;
    }
    if (name === "authorize") {
      push({ kind: "fault", text: "RELEASE BLOCKED. This terminal preview cannot authorize production release. Server-side independent verification, persisted evidence, and authorized approval are required." });
      return;
    }
    if (name === "market") {
      const rows = readMarket();
      setMarket(rows);
      if (rows.length === 0) {
        push({ kind: "sys", text: "marketplace  empty. Only verified, authorized releases appear here." });
        return;
      }
      for (const row of rows) {
        push({ kind: "out", text: `${row.softwareId}  ${row.verification}  ${row.level}  ${row.problem.slice(0, 72)}` });
      }
      return;
    }
    push({ kind: "fault", text: `Unknown command \`${name}\`. Try help.` });
  }

  handleRef.current = handleLine;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next = draft;
    setDraft("");
    void handleLine(next);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      const next = Math.max(0, historyAt.current - 1);
      historyAt.current = next;
      setDraft(history.current[next] ?? "");
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = Math.min(history.current.length, historyAt.current + 1);
      historyAt.current = next;
      setDraft(history.current[next] ?? "");
    }
  }

  function onCopy(event: ClipboardEvent) {
    const node = window.getSelection()?.anchorNode;
    const el = node instanceof Element ? node : node?.parentElement;
    if (el?.closest("[data-sealed]")) {
      event.preventDefault();
      push({ kind: "fault", text: "UI copy is disabled for this preview, but source delivered to a browser is not confidential or protected from extraction." });
    }
  }

  const verification = receipt?.verification ?? "WAITING";
  const samples = [
    { label: "Prove a route", command: "prove" },
    { label: "Liar paradox", command: "solve paradox liar" },
    { label: "Warehouse conflict", command: `solve ${WITNESS_TEXT}` },
    { label: "SAT witness", command: "solve sat (a | b) & (~a | c) & (~b | ~c)" },
  ];

  return (
    <div className="sx-terminal min-h-dvh bg-ink text-paper" onCopy={onCopy} data-solvex-status={verification}>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-ink/95 px-4 py-3 backdrop-blur">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 place-items-center rounded-sm border border-signal/50 font-mono text-sm text-signal">U/</span>
          <span className="min-w-0">
            <strong className="block font-mono text-xs tracking-widest">UAREFAKE</strong>
            <small className="block truncate font-mono text-xs text-mute">SOLVEX TERMINAL</small>
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs text-mute">
          <Link to="/" className="inline-flex min-h-11 items-center px-2 text-mute hover:text-paper">
            HQ
          </Link>
          <Link to="/space" className="inline-flex min-h-11 items-center px-2 text-mute hover:text-paper">
            Space
          </Link>
          <span className="exec-lamp size-2 rounded-full bg-signal" data-live={busy ? "true" : "false"} />
          <span className="hidden sm:inline">{busy ? "PREVIEW RUNNING" : "BROWSER PREVIEW"}</span>
          <span className="text-signal">PROVE BEFORE POWER</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 py-4 pb-24 sm:px-5 lg:pb-6">
        <img
          src="/solvex-banner.png"
          alt="SOLVEX Infinite Space Solution Engine"
          className="max-h-36 w-full rounded-sm border border-line object-cover object-center sm:max-h-48"
        />
        <section className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Operating boundaries">
          <Status label="PREVIEW WORKER" value={runtimeId === "starting" ? "STARTING" : "READY"} detail={runtimeId.slice(0, 18)} />
          <Status label="EXECUTION" value={busy ? "RUNNING" : module ? "PREVIEW ONLY" : "IDLE"} detail="Browser worker; secure production runtime not connected" />
          <Status label="PREVIEW CHECKS" value={verification} detail="Local reference checks; no independent attestation" gate={verification === "FAIL"} />
          <Status label="RELEASE" value={receipt?.authorized ? "AUTHORIZED" : "WITHHELD"} detail="Marketplace stores receipts only" gate={!receipt?.authorized} />
        </section>

        <div className="flex flex-wrap gap-2">
          {samples.map((sample) => (
            <button
              key={sample.label}
              type="button"
              className="min-h-11 rounded-sm border border-line bg-panel px-3 font-mono text-xs text-paper"
              disabled={busy}
              onClick={() => void handleLine(sample.command)}
            >
              {sample.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 lg:grid-cols-5">
          <section className={`${panel === "terminal" ? "flex" : "hidden lg:flex"} min-h-96 flex-col overflow-hidden rounded-sm border border-line bg-panel lg:col-span-3`}>
            <div className="flex items-center justify-between border-b border-line px-3 py-2 font-mono text-xs text-mute">
              <span>EXECUTION TERMINAL</span>
              <span>{module?.id ?? "no module"}</span>
            </div>
            <div ref={scrollRef} className="min-h-0 flex-1 space-y-1 overflow-auto px-3 py-3" aria-live="polite">
              {lines.map((line) => (
                <p
                  key={line.id}
                  data-sealed={line.sealed ? "" : undefined}
                  className={`font-mono text-sm leading-relaxed break-words whitespace-pre-wrap ${lineClass(line.kind)} ${line.sealed ? "border-l border-signal/40 pl-2" : ""}`}
                >
                  {line.text}
                </p>
              ))}
            </div>
            <form onSubmit={onSubmit} className="flex items-center gap-2 border-t border-line px-3">
              <label htmlFor="solvex-command" className="font-mono text-sm text-signal">
                {"solvex>"}
              </label>
              <input
                id="solvex-command"
                ref={inputRef}
                value={draft}
                disabled={busy}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={onKeyDown}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder={busy ? "Executing…" : "Type help, solve, or call"}
                className="min-h-11 min-w-0 flex-1 bg-transparent font-mono text-sm text-paper outline-none placeholder:text-mute"
              />
            </form>
          </section>

          <aside className={`${panel === "terminal" ? "hidden lg:flex" : "flex"} min-h-96 flex-col overflow-hidden rounded-sm border border-line bg-panel lg:col-span-2`}>
            <div className="flex border-b border-line">
              {(["source", "output", "verify", "market"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`min-h-11 flex-1 font-mono text-xs tracking-wide ${deck === tab ? "text-signal" : "text-mute"}`}
                  onClick={() => {
                    setDeck(tab);
                    setPanel(tab === "market" ? "market" : "proof");
                  }}
                >
                  {tab.toUpperCase()}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-3">
              {deck === "source" && (
                module ? (
                  <pre data-sealed className="font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-paper">
                    {module.source}
                  </pre>
                ) : (
                  <p className="text-sm text-mute">No module in the isolate.</p>
                )
              )}
              {deck === "output" && (
                <div className="space-y-3">
                  {logs.map((line, index) => (
                    <p key={`${index}-${line}`} className="font-mono text-xs text-paper break-words">{line}</p>
                  ))}
                  <pre className="font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-signal">{valueText || "Waiting for a real return value."}</pre>
                </div>
              )}
              {deck === "verify" && (
                receipt ? (
                  <div className="space-y-3">
                    <p className={`font-mono text-sm ${receipt.verification === "PASS" ? "text-signal" : "text-gate"}`}>
                      LOCAL PREVIEW CHECKS: {receipt.verification} · {receipt.level} · PRODUCTION POWER {receipt.power}
                    </p>
                    {receipt.checks.map((check) => (
                      <p key={check.name} className="text-sm text-paper">
                        <span className={check.pass ? "text-signal" : "text-gate"}>{check.pass ? "PASS" : "FAIL"}</span> {check.name}
                        <span className="mt-1 block text-xs text-mute">{check.detail}</span>
                      </p>
                    ))}
                    <p className="font-mono text-xs break-all text-mute">local preview hash · not server-attested {receipt.receiptHash}</p>
                    <p className="font-mono text-xs break-all text-mute">preview source digest {receipt.sourceHash}</p>
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-signal/50 px-3 font-mono text-xs text-signal disabled:opacity-40"
                      disabled={true}
                      onClick={() => void handleLine("authorize")}
                    >
                      <ShieldCheck className="size-4" /> Await server-side authorization
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-mute">Verification appears after both isolates finish.</p>
                )
              )}
              {deck === "market" && (
                market.length === 0 ? (
                  <p className="flex items-start gap-2 text-sm text-mute">
                    <LockKeyhole className="mt-0.5 size-4 shrink-0" /> No server-authorized listings are connected. This preview cannot publish software.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {market.map((row) => (
                      <li key={`${row.softwareId}-${row.issuedAt}`} className="py-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-xs text-signal">{row.softwareId}</span>
                          <span className="font-mono text-xs text-mute">{row.power}</span>
                        </div>
                        <p className="mt-1 text-sm text-paper">{row.problem}</p>
                        <p className="mt-1 font-mono text-xs break-all text-mute">{row.receiptHash}</p>
                        <button
                          type="button"
                          className="mt-2 min-h-11 font-mono text-xs text-signal"
                          disabled={busy || !vault.current.has(row.softwareId)}
                          onClick={() => {
                            const image = vault.current.get(row.softwareId);
                            if (!image) {
                              push({ kind: "fault", text: `SEAL: ${row.softwareId} is not in this runtime. The receipt survived; the software image did not.` });
                              return;
                            }
                            void executeModule(image, null, false);
                          }}
                        >
                          Re-run proof
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              )}
            </div>
          </aside>
        </div>

        <form
          className="grid gap-3 rounded-sm border border-line bg-panel p-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const problem = [title, description].filter(Boolean).join(". ");
            void handleLine(`solve ${problem}`);
          }}
        >
          <div className="sm:col-span-2 font-mono text-xs tracking-widest text-mute">PROBLEM INTAKE</div>
          <label className="grid gap-1 text-sm text-mute">
            Title
            <input value={title} onChange={(event) => setTitle(event.target.value)} className="min-h-11 rounded-sm border border-line bg-ink px-3 text-paper outline-none" />
          </label>
          <label className="grid gap-1 text-sm text-mute sm:col-span-2">
            Problem
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className="rounded-sm border border-line bg-ink px-3 py-2 text-paper outline-none" />
          </label>
          <button type="submit" disabled={busy || description.trim().length < 8} className="min-h-11 rounded-sm border border-signal/50 font-mono text-xs text-signal sm:col-span-2">
            Compile and execute
          </button>
        </form>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t border-line bg-ink lg:hidden">
        {([
          ["terminal", "Terminal"],
          ["proof", "Proof"],
          ["market", "Market"],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`min-h-12 font-mono text-xs ${panel === id ? "text-signal" : "text-mute"}`}
            onClick={() => {
              setPanel(id);
              if (id === "market") setDeck("market");
              if (id === "proof") setDeck(deck === "market" ? "verify" : deck);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Status({ label, value, detail, gate = false }: { label: string; value: string; detail: string; gate?: boolean }) {
  return (
    <section className={`rounded-sm border bg-panel px-3 py-3 ${gate ? "border-gate/40" : "border-line"}`}>
      <span className="font-mono text-xs tracking-widest text-mute">{label}</span>
      <strong className={`mt-2 block font-mono text-xs ${gate ? "text-gate" : "text-signal"}`}>{value}</strong>
      <p className="mt-1 text-xs text-mute">{detail}</p>
    </section>
  );
}
