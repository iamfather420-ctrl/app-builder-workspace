export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json };

export type ExecResult =
  | { ok: true; value: Json; logs: string[]; durationMs: number }
  | { ok: false; error: string; logs: string[]; durationMs: number };

export type Check = { name: string; pass: boolean; detail: string };

export type Level = "INDEPENDENT" | "REEXECUTION" | "PARADOX";

export type GraphSpec = {
  type: "graph";
  directed: boolean;
  graph: Record<string, Record<string, number>>;
  start: string;
  goal: string;
};

export type SortSpec = { type: "sort"; values: number[] };

export type PrimesSpec = { type: "primes"; below: number };

export type FibSpec = { type: "fib"; n: number };

export type Item = { name: string; weight: number; value: number };

export type KnapsackSpec = { type: "knapsack"; capacity: number; items: Item[] };

export type Lit = { name: string; neg: boolean };

export type SatSpec = { type: "sat"; clauses: Lit[][] };

export type ParadoxSpec = { type: "paradox"; name: "liar" | "force" | "russell" };

export type ExprSpec = { type: "expr"; expression: string };

export type CustomSpec = { type: "custom"; summary: string };

export type ProblemSpec =
  | GraphSpec
  | SortSpec
  | PrimesSpec
  | FibSpec
  | KnapsackSpec
  | SatSpec
  | ParadoxSpec
  | ExprSpec
  | CustomSpec;

export type SealedModule = {
  id: string;
  problem: string;
  kind: string;
  source: string;
  spec: ProblemSpec;
  summary: string;
  level: Level;
};

export type Receipt = {
  softwareId: string;
  problem: string;
  kind: string;
  level: Level;
  verification: "PASS" | "FAIL";
  checks: Check[];
  sourceHash: string;
  outputHash: string;
  agreement: boolean;
  deterministic: boolean;
  workerMs: number;
  serverMs: number;
  issuedAt: string;
  authorized: boolean;
  receiptHash: string;
  power: "RELEASED" | "WITHHELD";
};

export type ServerExec = {
  first: ExecResult;
  second: ExecResult;
  deterministic: boolean;
  sourceHash: string;
};

export type RemoteCompile =
  | { ok: true; source: string; summary: string }
  | { ok: false; error: string };

export type LineKind = "in" | "out" | "sys" | "code" | "ok" | "fault";

export type TermLine = {
  id: number;
  kind: LineKind;
  text: string;
  sealed?: boolean;
};
