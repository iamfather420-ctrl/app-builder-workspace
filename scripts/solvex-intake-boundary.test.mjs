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
  assert.doesNotMatch(intake, /proveCandidate|from ["']\.\/provision["']/);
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
