import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { sanitize, sha256 } from "./canonical";
import { policyDenial } from "./policy";
import type { ExecResult, RemoteCompile, ServerExec } from "./types";

function execInput(input: unknown): { source: string; args: unknown } {
  if (!input || typeof input !== "object") throw new Error("Invalid JIT payload");
  const source = (input as { source?: unknown }).source;
  if (typeof source !== "string") throw new Error("JIT source is missing");
  const denial = policyDenial(source);
  if (denial) throw new Error(`SEAL: ${denial}`);
  return { source, args: sanitize((input as { args?: unknown }).args ?? null) };
}

export const executeJit = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(execInput)
  .handler(async ({ data }): Promise<ServerExec> => {
    // Node's vm module is not a security boundary for untrusted customer code.
    // Keep the UI fail-closed until it is connected to the dedicated isolated
    // SOLVEX runtime. Never execute customer source inside this app server.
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
      sourceHash: await sha256(data.source),
    };
  });

function compileInput(input: unknown): { problem: string } {
  if (!input || typeof input !== "object") throw new Error("Invalid problem");
  const problem = (input as { problem?: unknown }).problem;
  if (typeof problem !== "string" || problem.trim().length === 0) throw new Error("Problem is empty");
  if (problem.length > 2000) throw new Error("Problem is too long for the remote compiler");
  return { problem: problem.trim() };
}

export const compileRemoteJit = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(compileInput)
  .handler(async (): Promise<RemoteCompile> => {
    return {
      ok: false,
      error: "Remote compile is unavailable. External language-model compilers are not allowed.",
    };
  });
