import { canonicalize, sanitize, sha256 } from "./canonical";
import { compileFreeform, compileProblem, type CompileHit } from "./engine";
import { contradictionScan } from "./proof-terminal";
import { policyDenial } from "./policy";
import type { Check, ExecResult, Json, Receipt } from "./types";
import { independentChecks } from "./verify";

function runIsolate(source: string, args: Json): ExecResult {
  const logs: string[] = [];
  const started = Date.now();
  const sandboxConsole = {
    log: (...parts: unknown[]) => {
      logs.push(parts.map((part) => (typeof part === "string" ? part : JSON.stringify(part))).join(" "));
    },
  };
  try {
    const fn = new Function(
      "console",
      "args",
      "Math",
      "JSON",
      "Object",
      "Number",
      "Error",
      `"use strict";
var globalThis = undefined;
var process = undefined;
var fetch = undefined;
${source}
if (typeof solve !== "function") throw new Error("JIT module has no solve(args)");
var __r = solve(args);
if (__r && typeof __r.then === "function") throw new Error("Async JIT is not admitted");
return __r;`,
    );
    const value = sanitize(fn(sandboxConsole, args, Math, JSON, Object, Number, Error));
    return { ok: true, value, logs, durationMs: Date.now() - started };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      logs,
      durationMs: Date.now() - started,
    };
  }
}

/**
 * Shared SOLVEX reasoning-independent pipeline entry.
 * Both AI_ON and AI_OFF arrive here with a problem statement. AI mode only
 * changes how that statement was prepared; it never changes engine authority.
 */
export async function proveCandidate(problem: string): Promise<Receipt> {
  const compiled = compileProblem(problem);
  if ("error" in compiled) {
    return refusedReceipt(problem, compiled.error);
  }
  // Conventional intake must not stop merely because the specialized parser
  // does not recognize a customer's wording. Route it through SOLVEX's
  // deterministic constraint/paradox scan instead of invoking an AI model.
  const candidate = "unrecognized" in compiled ? compileFreeform(problem) : compiled;
  return proveHit(candidate, null);
}

async function refusedReceipt(problem: string, detail: string): Promise<Receipt> {
  const body = {
    softwareId: "sx-uncompiled",
    problem,
    kind: "refused",
    level: "REEXECUTION" as const,
    verification: "FAIL" as const,
    checks: [{ name: "compile", pass: false, detail }],
    sourceHash: "",
    outputHash: "",
    agreement: false,
    deterministic: false,
    workerMs: 0,
    serverMs: 0,
    issuedAt: new Date().toISOString(),
    authorized: false,
    power: "WITHHELD" as const,
  };
  return { ...body, receiptHash: await sha256(canonicalize(body)) };
}

async function proveHit(hit: CompileHit, args: Json): Promise<Receipt> {
  const denial = policyDenial(hit.source);
  const checks: Check[] = [];
  if (denial) checks.push({ name: "seal", pass: false, detail: denial });
  const first = denial ? null : runIsolate(hit.source, args);
  const second = first?.ok ? runIsolate(hit.source, args) : null;
  const left = first?.ok ? canonicalize(first.value) : "";
  const again = second?.ok ? canonicalize(second.value) : "";
  const deterministic = Boolean(first?.ok && second?.ok && left === again);
  checks.push({
    name: "dirty-candidate-ran",
    pass: Boolean(first?.ok),
    detail: first?.ok ? "SOLVEX ran the candidate in the deterministic isolate." : first?.error ?? "Candidate did not run.",
  });
  checks.push({
    name: "isolate-repeat",
    pass: deterministic,
    detail: deterministic ? "Second isolate run returned the same value." : "The candidate did not repeat.",
  });
  if (first?.ok) {
    checks.push(...independentChecks(hit.spec, first.value, args));
    if (hit.kind === "constraint-scan") {
      const record = first.value as { contradictions?: unknown };
      const expected = contradictionScan(hit.problem);
      const got = Array.isArray(record.contradictions) ? record.contradictions.map(String) : [];
      const pass = got.length === expected.length && got.every((item, index) => item === expected[index]);
      checks.push({
        name: "independent-scan",
        pass,
        detail: pass ? `${expected.length} contradiction(s) confirmed.` : "Scan disagreed with the independent reader.",
      });
    }
  }
  checks.push({
    name: "production-runtime",
    pass: false,
    detail: "Production runtime is not connected. No production execution or release is authorized.",
  });
  const provision = checks.filter((check) => check.name !== "production-runtime");
  const verification = provision.every((check) => check.pass) ? "PASS" : "FAIL";
  const sourceHash = await sha256(hit.source);
  const outputHash = await sha256(first?.ok ? left : first?.error ?? "no-output");
  const body = {
    softwareId: `sx-${sourceHash.slice(0, 12)}`,
    problem: hit.problem,
    kind: hit.kind,
    level: hit.level,
    verification: verification as "PASS" | "FAIL",
    checks,
    sourceHash,
    outputHash,
    agreement: false,
    deterministic,
    workerMs: first?.durationMs ?? 0,
    serverMs: 0,
    issuedAt: new Date().toISOString(),
    authorized: false,
    power: "WITHHELD" as const,
  };
  return { ...body, receiptHash: await sha256(canonicalize(body)) };
}

export function formatReceipt(receipt: Receipt): string {
  const lines = receipt.checks.map(
    (check) => `${check.pass ? "PASS" : "FAIL"} ${check.name}: ${check.detail}`,
  );
  return [
    `SOLVEX RECEIPT ${receipt.verification}`,
    `software ${receipt.softwareId}`,
    `problem ${receipt.problem}`,
    `kind ${receipt.kind}`,
    ...lines,
    `source ${receipt.sourceHash}`,
    `output ${receipt.outputHash}`,
    `receipt ${receipt.receiptHash}`,
    "production power WITHHELD",
  ].join("\\n");
}
