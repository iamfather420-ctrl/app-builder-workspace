import { createHash } from "node:crypto";
import type { ExecResult, ServerExec } from "./types";

/**
 * Deprecated compatibility boundary.
 *
 * This module intentionally does not execute customer-controlled source.
 * Node's vm module is not a security boundary for hostile code. Production
 * execution must be dispatched to the dedicated SOLVEX isolated worker.
 */
export function runIsolated(source: string, _args: unknown): ServerExec {
  const blocked: ExecResult = {
    ok: false,
    error: "SECURE_REMOTE_RUNTIME_NOT_CONFIGURED",
    logs: [],
    durationMs: 0,
  };
  return {
    first: blocked,
    second: blocked,
    deterministic: false,
    sourceHash: createHash("sha256").update(source).digest("hex"),
  };
}
