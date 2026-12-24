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

function extractJson(text: string): { source?: unknown; summary?: unknown } {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced?.[1] ?? text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Remote compiler returned no module");
  return JSON.parse(raw.slice(start, end + 1)) as { source?: unknown; summary?: unknown };
}

export const compileRemoteJit = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(compileInput)
  .handler(async ({ data }): Promise<RemoteCompile> => {
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      return {
        ok: false,
        error: "The remote compiler is not available in this runtime. The local engine still executed nothing it could not compile.",
      };
    }
    const response = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "grok-4.5",
        temperature: 0,
        max_tokens: 900,
        messages: [
          {
            role: "system",
            content:
              'Emit JSON only: {"source":"function solve(args) { ... }","summary":"one line"}. solve must compute a JSON result with no imports, eval, Function, network, randomness, Date, or prototype access. Do not hardcode the final answer when an algorithm can produce it.',
          },
          { role: "user", content: data.problem },
        ],
      }),
    });
    if (!response.ok) return { ok: false, error: `Remote compiler failed (${response.status}).` };
    const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const text = body.choices?.[0]?.message?.content ?? "";
    try {
      const parsed = extractJson(text);
      if (typeof parsed.source !== "string" || typeof parsed.summary !== "string") {
        return { ok: false, error: "Remote compiler returned an incomplete module." };
      }
      const denial = policyDenial(parsed.source);
      if (denial) return { ok: false, error: `Remote module refused by seal: ${denial}` };
      return { ok: true, source: parsed.source, summary: parsed.summary.slice(0, 240) };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Remote compiler returned unreadable output.";
      return { ok: false, error: message };
    }
  });
