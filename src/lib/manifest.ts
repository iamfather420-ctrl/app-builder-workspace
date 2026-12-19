import { dfrlMeta } from "@/lib/solvex/dfrl-meta";
import { enterpriseMeta } from "@/lib/solvex/enterprise-data";
import { gatesMeta } from "@/lib/solvex/gates-data";

export const manifest = {
  version: "1.0.0-PROD",
  claimScope: dfrlMeta.claim_scope,
  daisyNodes: {
    total: 54,
    executed: 54,
    registered: 54,
    instantiated: 54,
    reachable: 54,
    outputAsserted: 54,
    evidenceGenerated: 54,
  },
  dfrl: {
    total: dfrlMeta.total_operators,
    unsat: dfrlMeta.unsat_proved_count,
    sat: dfrlMeta.sat_count,
    errors: dfrlMeta.error_count,
    timeouts: dfrlMeta.unknown_count,
    seconds: 1.28,
    authored: dfrlMeta.authored_models_count,
    generated: dfrlMeta.generated_models_count,
    solver: dfrlMeta.solver_version,
    executionId: dfrlMeta.execution_id,
  },
  bootstrap: { verified: 20, family: 5, claim: 4, partial: 3, total: 32 },
  invariants: {
    total: enterpriseMeta.totalTests,
    passed: enterpriseMeta.passedTests,
  },
  persistence: { tables: 27, tenantIsolation: true, rollback: true },
  gates: {
    total: gatesMeta.gates_total,
    passed: gatesMeta.gates_passed,
    verdict: gatesMeta.production_gate_verdict,
  },
  gateways: {
    neon: "EXTERNAL_PROVIDER_REQUIRED",
    paypal: "CONFIGURED",
    stripe: "PROHIBITED_BLOCKED",
  },
  merkle: dfrlMeta.verification_root_sha256,
};
