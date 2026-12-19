import { clipLogs } from "./canonical";
import { assertPolicy } from "./policy";
import type { ExecResult } from "./types";
import { WORKER_SOURCE } from "./worker-source";

type ReadyMsg = { type: "ready"; runtimeId: string };
type ResultMsg = { type: "result"; id: string; result: ExecResult };

let worker: Worker | null = null;
let runtimeId: string | null = null;
let readyWait: Promise<string> | null = null;

function spawn(): Promise<string> {
  if (typeof Worker === "undefined") {
    return Promise.reject(new Error("This browser has no worker isolate."));
  }
  const blob = new Blob([WORKER_SOURCE], { type: "text/javascript" });
  const url = URL.createObjectURL(blob);
  const next = new Worker(url);
  worker = next;
  return new Promise((resolve, reject) => {
    const fail = (error: string) => {
      next.terminate();
      if (worker === next) worker = null;
      reject(new Error(error));
    };
    const onMessage = (event: MessageEvent<ReadyMsg | ResultMsg>) => {
      if (event.data?.type !== "ready") return;
      next.removeEventListener("message", onMessage);
      runtimeId = event.data.runtimeId;
      resolve(event.data.runtimeId);
    };
    next.addEventListener("message", onMessage);
    next.addEventListener("error", () => fail("Worker isolate failed to start."));
  });
}

export function ensureRuntime(): Promise<string> {
  if (runtimeId && worker) return Promise.resolve(runtimeId);
  if (!readyWait) {
    readyWait = spawn().finally(() => {
      readyWait = null;
    });
  }
  return readyWait;
}

export async function executeInWorker(source: string, args: unknown, timeoutMs = 1200): Promise<ExecResult> {
  assertPolicy(source);
  const current = await ensureRuntime();
  const active = worker;
  if (!active) throw new Error("Isolate is offline.");
  return new Promise((resolve) => {
    const id = crypto.randomUUID();
    const timer = setTimeout(() => {
      active.terminate();
      if (worker === active) {
        worker = null;
        runtimeId = null;
      }
      resolve({
        ok: false,
        error: `Runtime killed after ${timeoutMs}ms. Isolate ${current.slice(0, 8)} was destroyed and will be replaced.`,
        logs: [],
        durationMs: timeoutMs,
      });
    }, timeoutMs);
    const onMessage = (event: MessageEvent<ResultMsg>) => {
      if (event.data?.type !== "result" || event.data.id !== id) return;
      clearTimeout(timer);
      active.removeEventListener("message", onMessage);
      const result = event.data.result;
      resolve({ ...result, logs: clipLogs(result.logs) });
    };
    active.addEventListener("message", onMessage);
    active.postMessage({ id, source, args });
  });
}
