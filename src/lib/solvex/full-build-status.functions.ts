import { createServerFn } from "@tanstack/react-start";
import { optionalTenantSessionMiddleware } from "./tenant-auth.functions";
import { projectProductReadback, type ProductReadbackView } from "./product-readback";

export type { ProductReadbackView };

export type FullBuildProblem = {
  id: string;
  title: string;
  status: string;
  created_at?: string;
  solution_job_id?: string | null;
  solution_job_status?: string | null;
};

export type FullBuildJobView = {
  problemId: string;
  jobId: string;
  state: string;
  jobStatus: string | null;
  publicationAuthorization: string | null;
  sourceSha256: string | null;
  /**
   * Stage 22 product readback projected from the job payload's camelCase
   * product fields. A BLOCKED record still carries productId/productUrl
   * upstream; product.openable/productUrl honour that (no link when
   * blocked). See product-readback.ts.
   */
  product: ProductReadbackView;
};

export type FullBuildExecutionStatus = {
  connected: boolean;
  health: "ok" | "unreachable";
  healthDetail: string;
  executionState: "NOT_CONNECTED" | "NOT_EXECUTED" | "BACKEND_REPORTED";
  message: string;
  tenantId: string | null;
  problems: FullBuildProblem[];
  jobs: FullBuildJobView[];
};

export type FullBuildLedgerStatus = {
  connected: boolean;
  health: "ok" | "unreachable";
  healthDetail: string;
  message: string;
  tenantId: string | null;
  paradoxCatalogCount: 120;
  nodeCatalogCount: 54;
  stageCatalogCount: 21;
  systemGateCount: 46;
  pipelineGateCount: 21;
  publishedOffers: number | null;
  catalogState: string | null;
  problems: FullBuildProblem[];
  jobs: FullBuildJobView[];
  verificationRuns: [];
};

async function readKineticHealth(): Promise<{ health: "ok" | "unreachable"; detail: string }> {
  const { SOLVEX_API_BASE_URL } = await import("./tenant-auth.server");
  try {
    const response = await fetch(`${SOLVEX_API_BASE_URL}/healthz`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const body = await response.json().catch(() => ({})) as { status?: string; buildCommit?: string };
    if (!response.ok || body.status !== "ok") {
      return { health: "unreachable", detail: `Full-Build health check failed (${response.status}).` };
    }
    return {
      health: "ok",
      detail: `Full-Build health ok${body.buildCommit ? ` · commit ${body.buildCommit}` : ""}.`,
    };
  } catch (error) {
    return {
      health: "unreachable",
      detail: error instanceof Error ? error.message : "Full-Build health check failed.",
    };
  }
}

function asProblem(value: unknown): FullBuildProblem | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || !row.id) return null;
  return {
    id: row.id,
    title: typeof row.title === "string" ? row.title : row.id,
    status: typeof row.status === "string" ? row.status : "UNREPORTED",
    created_at: typeof row.created_at === "string" ? row.created_at : undefined,
    solution_job_id: typeof row.solution_job_id === "string" ? row.solution_job_id : null,
    solution_job_status: typeof row.solution_job_status === "string" ? row.solution_job_status : null,
  };
}

async function readTenantJobs(
  token: string,
  problems: FullBuildProblem[],
): Promise<FullBuildJobView[]> {
  const { solvexApiRequest } = await import("./tenant-auth.server");
  const jobs: FullBuildJobView[] = [];
  for (const problem of problems) {
    if (!problem.solution_job_id) continue;
    try {
      const payload = await solvexApiRequest(
        `/api/enterprise/solution-jobs/${encodeURIComponent(problem.solution_job_id)}`,
        token,
      );
      const job = payload.job && typeof payload.job === "object"
        ? payload.job as Record<string, unknown>
        : {};
      jobs.push({
        problemId: problem.id,
        jobId: problem.solution_job_id,
        state: typeof payload.state === "string" ? payload.state : "TENANT_SCOPED_SOLUTION_JOB",
        jobStatus: typeof job.status === "string" ? job.status : problem.solution_job_status ?? null,
        publicationAuthorization:
          typeof payload.publication_authorization === "string"
            ? payload.publication_authorization
            : null,
        sourceSha256: typeof job.source_sha256 === "string" ? job.source_sha256 : null,
        product: projectProductReadback(job, payload),
      });
    } catch (error) {
      jobs.push({
        problemId: problem.id,
        jobId: problem.solution_job_id,
        state: error instanceof Error ? error.message : "SOLUTION_JOB_READ_NOT_CONFIRMED",
        jobStatus: problem.solution_job_status ?? null,
        publicationAuthorization: null,
        sourceSha256: null,
        product: projectProductReadback(null),
      });
    }
  }
  return jobs;
}

async function readTenantProblems(token: string): Promise<FullBuildProblem[]> {
  const { solvexApiRequest } = await import("./tenant-auth.server");
  const payload = await solvexApiRequest("/api/enterprise/problems?limit=20", token);
  return Array.isArray(payload.problems)
    ? payload.problems.map(asProblem).filter((row): row is FullBuildProblem => row !== null)
    : [];
}

export const getFullBuildExecutionStatus = createServerFn({ method: "GET" })
  .middleware([optionalTenantSessionMiddleware])
  .handler(async ({ context }): Promise<FullBuildExecutionStatus> => {
    const health = await readKineticHealth();
    const token = context.solvexTenantSessionToken;
    const principal = context.solvexTenantPrincipal;
    if (!token || !principal) {
      return {
        connected: false,
        health: health.health,
        healthDetail: health.detail,
        executionState: "NOT_CONNECTED",
        message:
          "Not connected to a verified SOLVEX tenant session. Execution status and receipts come only from Full-Build. Nothing has been executed.",
        tenantId: null,
        problems: [],
        jobs: [],
      };
    }
    try {
      const problems = await readTenantProblems(token);
      const jobs = await readTenantJobs(token, problems);
      const reported = jobs.some((job) => Boolean(job.jobStatus));
      return {
        connected: true,
        health: health.health,
        healthDetail: health.detail,
        executionState: reported ? "BACKEND_REPORTED" : "NOT_EXECUTED",
        message: reported
          ? "Showing tenant-scoped Full-Build job state. A local timer cannot mint an execution receipt."
          : "Connected to Full-Build. No tenant solution job has reported an execution receipt.",
        tenantId: principal.tenantId,
        problems,
        jobs,
      };
    } catch (error) {
      return {
        connected: false,
        health: health.health,
        healthDetail: health.detail,
        executionState: "NOT_CONNECTED",
        message:
          error instanceof Error
            ? `Full-Build execution status could not be read: ${error.message}`
            : "Full-Build execution status could not be read.",
        tenantId: principal.tenantId,
        problems: [],
        jobs: [],
      };
    }
  });

export const getFullBuildLedgerStatus = createServerFn({ method: "GET" })
  .middleware([optionalTenantSessionMiddleware])
  .handler(async ({ context }): Promise<FullBuildLedgerStatus> => {
    const health = await readKineticHealth();
    let publishedOffers: number | null = null;
    let catalogState: string | null = null;
    try {
      const { SOLVEX_API_BASE_URL } = await import("./tenant-auth.server");
      const response = await fetch(`${SOLVEX_API_BASE_URL}/api/enterprise/marketplace/catalog`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      const payload = await response.json().catch(() => ({})) as {
        state?: string;
        products?: unknown[];
      };
      if (response.ok && payload.state === "AUTHORITATIVE_PUBLISHED_CATALOG" && Array.isArray(payload.products)) {
        publishedOffers = payload.products.length;
        catalogState = payload.state;
      }
    } catch {
      publishedOffers = null;
    }

    const token = context.solvexTenantSessionToken;
    const principal = context.solvexTenantPrincipal;
    if (!token || !principal) {
      return {
        connected: false,
        health: health.health,
        healthDetail: health.detail,
        message:
          "Not connected to a verified SOLVEX tenant session. Verification runs are shown only when Full-Build returns them.",
        tenantId: null,
        paradoxCatalogCount: 120,
        nodeCatalogCount: 54,
        stageCatalogCount: 21,
        systemGateCount: 46,
        pipelineGateCount: 21,
        publishedOffers,
        catalogState,
        problems: [],
        jobs: [],
        verificationRuns: [],
      };
    }

    try {
      const problems = await readTenantProblems(token);
      const jobs = await readTenantJobs(token, problems);
      return {
        connected: true,
        health: health.health,
        healthDetail: health.detail,
        message:
          "Tenant-scoped Full-Build records are shown below. This page does not invent verification runs or VERIFIED receipts.",
        tenantId: principal.tenantId,
        paradoxCatalogCount: 120,
        nodeCatalogCount: 54,
        stageCatalogCount: 21,
        systemGateCount: 46,
        pipelineGateCount: 21,
        publishedOffers,
        catalogState,
        problems,
        jobs,
        verificationRuns: [],
      };
    } catch (error) {
      return {
        connected: false,
        health: health.health,
        healthDetail: health.detail,
        message:
          error instanceof Error
            ? `Full-Build ledger state could not be read: ${error.message}`
            : "Full-Build ledger state could not be read.",
        tenantId: principal.tenantId,
        paradoxCatalogCount: 120,
        nodeCatalogCount: 54,
        stageCatalogCount: 21,
        systemGateCount: 46,
        pipelineGateCount: 21,
        publishedOffers,
        catalogState,
        problems: [],
        jobs: [],
        verificationRuns: [],
      };
    }
  });
