import test from "node:test";
import assert from "node:assert/strict";
import { prepareMarketplaceHandoff, type MarketplaceReleaseInput } from "./marketplace-handoff.ts";

const digest = "a".repeat(64);
const fixture = (): MarketplaceReleaseInput => ({
  tenantId: "tenant-test",
  solutionId: "solution-test",
  problemId: "problem-test",
  title: "Verified scheduling solution",
  description: "Purpose-built scheduling software with a sealed verification record.",
  category: "Operations",
  priceCents: 12500,
  currency: "USD",
  artifactSha256: digest,
  evidenceManifestSha256: "b".repeat(64),
  daisyVerification: { state: "VERIFIED", receiptId: "daisy-receipt-1", artifactSha256: digest },
  independentVerifier: {
    state: "VERIFIED",
    attestationId: "verifier-attestation-1",
    artifactSha256: digest,
    evidenceManifestSha256: "b".repeat(64),
  },
  stageReceipts: Array.from({ length: 21 }, (_, index) => ({
    stageNumber: index + 1,
    state: "PASSED" as const,
    sourceSha256: digest,
  })),
  humanMarketplaceApproval: { approved: false },
});

test("all verification gates create a draft, never a public listing without approval", () => {
  const result = prepareMarketplaceHandoff(fixture());
  assert.equal(result.state, "DRAFT_READY");
  assert.deepEqual(result.reasons, ["HUMAN_MARKETPLACE_APPROVAL_PENDING"]);
  assert.equal(result.executionAuthorized, false);
});

test("persisted OWNER approval permits publication after all evidence gates pass", () => {
  const input = fixture();
  input.humanMarketplaceApproval = {
    approved: true,
    reviewerId: "owner-1",
    reviewerRole: "OWNER",
    decisionId: "approval-1",
  };
  const result = prepareMarketplaceHandoff(input);
  assert.equal(result.state, "PUBLISHED");
  assert.equal(result.approvalDecisionId, "approval-1");
  assert.equal(result.executionAuthorized, false);
});

test("Daisy failure blocks draft creation", () => {
  const input = fixture();
  input.daisyVerification.state = "FAILED";
  const result = prepareMarketplaceHandoff(input);
  assert.equal(result.state, "BLOCKED");
  assert.ok(result.reasons.includes("DAISY_VERIFICATION_NOT_PASSED"));
});

test("missing or failed stage receipts block draft creation", () => {
  const input = fixture();
  input.stageReceipts[20] = { ...input.stageReceipts[20]!, state: "BLOCKED" };
  const result = prepareMarketplaceHandoff(input);
  assert.equal(result.state, "BLOCKED");
  assert.ok(result.reasons.includes("STAGE_21_NOT_PASSED"));
});

test("artifact digest mismatch blocks handoff", () => {
  const input = fixture();
  input.independentVerifier.artifactSha256 = "c".repeat(64);
  const result = prepareMarketplaceHandoff(input);
  assert.equal(result.state, "BLOCKED");
  assert.ok(result.reasons.includes("VERIFIER_ARTIFACT_DIGEST_MISMATCH"));
});

test("an approval from a non-owner/admin cannot publish", () => {
  const input = fixture();
  input.humanMarketplaceApproval = {
    approved: true,
    reviewerId: "viewer-1",
    reviewerRole: "VIEWER",
    decisionId: "approval-invalid",
  };
  const result = prepareMarketplaceHandoff(input);
  assert.equal(result.state, "BLOCKED");
  assert.ok(result.reasons.includes("VERIFIED_OWNER_OR_ADMIN_APPROVAL_REQUIRED"));
});
