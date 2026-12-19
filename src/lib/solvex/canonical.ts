import type { Json } from "./types";

export function sanitize(value: unknown, seen = new WeakSet<object>()): Json {
  if (value === null) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "undefined" || typeof value === "function" || typeof value === "symbol") return null;
  if (typeof value === "object") {
    const obj = value as object;
    if (seen.has(obj)) return "[circular]";
    seen.add(obj);
    if (Array.isArray(value)) return value.map((item) => sanitize(item, seen));
    const out: { [key: string]: Json } = {};
    for (const key of Object.keys(value as Record<string, unknown>)) {
      out[key] = sanitize((value as Record<string, unknown>)[key], seen);
    }
    return out;
  }
  return null;
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = sortValue((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

export function canonicalize(value: unknown): string {
  return JSON.stringify(sortValue(sanitize(value)));
}

export async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function formatValue(value: unknown): string {
  const clean = sanitize(value);
  try {
    return JSON.stringify(clean, null, 2);
  } catch {
    return String(clean);
  }
}

export function clipLogs(logs: string[]): string[] {
  const clipped = logs.slice(0, 80).map((line) => (line.length > 400 ? `${line.slice(0, 400)}…` : line));
  if (logs.length > 80) clipped.push(`[log truncated ${logs.length - 80} lines]`);
  return clipped;
}
