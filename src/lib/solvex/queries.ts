import { createServerFn } from "@tanstack/react-start";

export type LedgerSnapshot = {
  paradoxes: number;
  nodes: number;
  offersPublished: number;
  testsPassed: number;
  testsTotal: number;
  adapters: {
    adapter_name: string;
    provider: string;
    environment: string;
    status: string;
  }[];
  runs: {
    id: string;
    scope: string;
    status: string;
    gates_passed: number;
    gates_total: number;
  }[];
};

export const getLedgerSnapshot = createServerFn({ method: "GET" }).handler(
  async (): Promise<LedgerSnapshot> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const [px] = await sql<{ n: number }>`select count(*)::int as n from paradoxes`;
    const [nd] = await sql<{ n: number }>`select count(*)::int as n from node_registry`;
    const [of] = await sql<{ n: number }>`select count(*)::int as n from offers where published = 1`;
    const [ts] = await sql<{ passed: number; total: number }>`
      select coalesce(sum(passed), 0)::int as passed, count(*)::int as total from tests
    `;
    const adapters = await sql<{
      adapter_name: string;
      provider: string;
      environment: string;
      status: string;
    }>`
      select adapter_name, provider, environment, status
      from adapter_status
      order by provider
    `;
    const runs = await sql<{
      id: string;
      scope: string;
      status: string;
      gates_passed: number;
      gates_total: number;
    }>`
      select id, scope, status, gates_passed, gates_total
      from verification_runs
      order by started_at desc
    `;
    return {
      paradoxes: px?.n ?? 0,
      nodes: nd?.n ?? 0,
      offersPublished: of?.n ?? 0,
      testsPassed: ts?.passed ?? 0,
      testsTotal: ts?.total ?? 0,
      adapters,
      runs,
    };
  },
);
