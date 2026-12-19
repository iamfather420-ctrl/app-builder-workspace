import { canonicalize, sha256 } from "./canonical";
import { policyDenial } from "./policy";

export const JIT_HEADER =
  "// SOLVEX just-in-time artifact. Generated for this problem only.\n// Deployment and production execution are not authorized.\n";

export const REQUIRED_ENTITIES = [
  "observation",
  "constraint",
  "decision",
  "evidenceReference",
  "outcomeMeasure",
] as const;

export const WITNESS_PROBLEM = {
  title: "Warehouse humidity conflicts with stored instruments",
  description:
    "Stored instruments require low humidity, but the warehouse cannot both vent freely and hold the temperature band the process needs.",
};

export type CustomerProblem = { title: string; description: string; category: string };

export type SealedJit = {
  artifactId: string;
  problemId: string;
  jobId: string;
  source: string;
  sha256: string;
  entities: string[];
};

export function contradictionScan(text: string): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const hits = sentences.filter((sentence) =>
    /\b(but|however|while|cannot both|versus|trade-?off)\b/i.test(sentence),
  );
  return [...new Set(hits)].slice(0, 8);
}

export function customerJitDenial(source: string): string | null {
  if (!source.startsWith(JIT_HEADER)) return "JIT header is missing";
  if (!source.includes("productionAuthorized: false")) return "production authorization flag is missing";
  if (/\beval\s*\(|\bFunction\s*\(|\brequire\s*\(|\bimport\s+|process\.|child_process|\bfs\b|globalThis|\bwhile\s*\(|\bfor\s*\(/.test(source)) {
    return "JIT_EXECUTION_REFUSED";
  }
  if (!source.includes("function validateRecord")) return "validateRecord is missing";
  return null;
}

export function executableSource(source: string): string {
  const denial = customerJitDenial(source);
  if (denial) throw new Error(denial);
  const transformed = source.replace(/^export const /gm, "const ").replace(/^export function /gm, "function ");
  return `${transformed}
function solve(args) {
  console.log("enter validateRecord");
  var out = validateRecord(args);
  console.log("leave", JSON.stringify(out));
  return out;
}`;
}

export function assertExecutable(source: string): string {
  const executable = executableSource(source);
  const denial = policyDenial(executable);
  if (denial) throw new Error(`SEAL: ${denial}`);
  return executable;
}

export async function buildCustomerJit(problem: CustomerProblem): Promise<SealedJit> {
  const problemDigest = await sha256(canonicalize(problem));
  const problemId = `PRB-${problemDigest.slice(0, 24)}`;
  const jobId = `JOB-${(await sha256(`job:${problemDigest}`)).slice(0, 24)}`;
  const artifactId = `JIT-${(await sha256(`jit:${problemDigest}`)).slice(0, 24)}`;
  const entities = [...REQUIRED_ENTITIES];
  const source = [
    JIT_HEADER.trimEnd(),
    `export const artifactId = ${JSON.stringify(artifactId)};`,
    `export const problemId = ${JSON.stringify(problemId)};`,
    `export const tenantId = "tenant:unspecified";`,
    `export const version = "1.0.0";`,
    `export const entities = ${JSON.stringify(entities)};`,
    "export function validateRecord(record) {",
    '  const missing = entities.filter((key) => record[key] === undefined || record[key] === null || record[key] === "");',
    "  return { ok: missing.length === 0, missing: missing.slice() };",
    "}",
    "export const deployment = { deployed: false, productionAuthorized: false };",
    "",
  ].join("\n");
  return {
    artifactId,
    problemId,
    jobId,
    source,
    sha256: await sha256(source),
    entities,
  };
}

export function expectedMissing(entities: readonly string[], record: Record<string, unknown>): string[] {
  return entities.filter((key) => record[key] === undefined || record[key] === null || record[key] === "");
}

export function completeRecord(entities: readonly string[]): Record<string, string> {
  return Object.fromEntries(entities.map((key) => [key, "SOLVEX_SANDBOX_PROBE"]));
}

export async function crystalClear(problem: CustomerProblem, solution: unknown) {
  const problemDigest = await sha256(canonicalize(problem));
  const solutionDigest = await sha256(canonicalize(solution));
  const manifestDigest = await sha256(`${problemDigest}\n${solutionDigest}`);
  return {
    schema: "solvex.crystal-clear.manifest.v1" as const,
    problemDigest,
    solutionDigest,
    manifestDigest,
    integrity: "HASHED_NOT_SIGNED" as const,
    distribution: "BLOCKED" as const,
  };
}
