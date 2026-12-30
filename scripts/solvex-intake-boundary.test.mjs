import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("AI_OFF bypasses Daisy and AI_ON loads the Daisy adapter only on demand", async () => {
  const intakeRoute = await read("../src/routes/intake.tsx");
  assert.match(intakeRoute, /if \(mode === "AI_ON"\)/);
  assert.match(intakeRoute, /await import\("@\/lib\/solvex\/intake-ai\.functions"\)/);
  assert.doesNotMatch(intakeRoute, /^import .*intake-ai\.functions/m);
});

test("both modes converge on the existing tenant-protected enterprise intake and trial", async () => {
  const intake = await read("../src/lib/solvex/intake.functions.ts");
  assert.match(intake, /tenantSessionMiddleware/);
  assert.match(intake, /\/api\/enterprise\/problems/);
  assert.match(intake, /customer-trial/);
  assert.match(intake, /expected_outcome/);
  assert.match(intake, /supporting_documents/);
  assert.doesNotMatch(intake, /proveCandidate|from ["']\.\/provision["']/);
});

test("execution and ledger surfaces do not mint local receipts or hardcoded VERIFIED rows", async () => {
  const execution = await read("../src/routes/space/execution.tsx");
  const ledger = await read("../src/routes/space/ledger.tsx");
  const space = await read("../src/routes/space/index.tsx");
  const cleanWeb = await read("../src/routes/clean-web.tsx");
  assert.match(execution, /getFullBuildExecutionStatus/);
  assert.doesNotMatch(execution, /proposeRun|advanceRun|UAF-RUN/);
  assert.doesNotMatch(execution, /status:\s*"EXECUTED"|state=\{?["']EXECUTED["']/);
  assert.doesNotMatch(ledger, /run_dfrl_88/);
  assert.match(ledger, /No hardcoded VERIFIED row is shown/);
  assert.match(space, /46-gate catalog/);
  assert.doesNotMatch(space, /15-gate pipeline/);
  assert.match(cleanWeb, /Clean Web is unavailable/);
  assert.doesNotMatch(cleanWeb, /fetch\(['"]\/api\/ledger/);
});

test("AI_ON uses first-party Daisy rather than an external model provider", async () => {
  const daisyAdapter = await read("../src/lib/solvex/intake-ai.functions.ts");
  assert.match(daisyAdapter, /\/api\/daisy\/chat/);
  assert.match(daisyAdapter, /tenantSessionMiddleware/);
  assert.doesNotMatch(daisyAdapter, /api\.x\.ai|XAI_API_KEY|grok-4/);
});

test("workspace tenant authentication verifies the existing SOLVEX OIDC session", async () => {
  const authServer = await read("../src/lib/solvex/tenant-auth.server.ts");
  const authFunctions = await read("../src/lib/solvex/tenant-auth.functions.ts");
  assert.match(authServer, /\/api\/auth\/tenant-session/);
  assert.match(authFunctions, /\/api\/mobile-auth\/token-exchange/);
  assert.match(authFunctions, /verifySolvexTenantSession/);
});
