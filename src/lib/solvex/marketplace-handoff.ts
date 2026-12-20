/**
 * SOLVEX verified-solution marketplace handoff contract.
 *
 * This is a server-side release policy, not an authorization source. Callers must
 * derive tenantId and reviewer identity from the authenticated Kinetic session.
 * Never accept these values from browser-controlled request fields.
 *
 * A completed Daisy verification automatically prepares a tenant-scoped draft.
 * Public publication additionally requires all 21 persisted stage receipts,
 * an independent verifier attestation, a sealed evidence manifest, and a
 * separate OWNER/ADMIN approval. This module never grants execution authority.
 */

export const REQUIRED_ENTERPRISE_STAGES = 21 as const;

export type VerificationState = "VERIFIED" | "FAILED" | "PENDING";
export type StageState = "PASSED" | "FAILED" | "BLOCKED" | "NOT_STARTED";
export type MarketplaceHandoffState = "BLOCKED" | "DRAFT_READY" | "PUBLISHED";

export interface MarketplaceReleaseInput {
  /** Must come from the server-verified active Kinetic tenant. */
  tenantId: string;
  solutionId: string;
  problemId: string;
  title: string;
  description: string;
  category: string;
  /** Integer minor currency units; never accept a client-calculated price. */
  priceCents: number;
  currency: string;
  artifactSha256: string;
  evidenceManifestSha256: string;
  daisyVerification: {
    state: VerificationState;
    receiptId: string;
    artifactSha256: string;
  };
  independentVerifier: {
    state: VerificationState;
    attestationId: string;
    artifactSha256: string;
    evidenceManifestSha256: string;
  };
  stageReceipts: Array<{
    stageNumber: number;
    state: StageState;
    sourceSha256: string;
  }>;
  /** Persisted OWNER/ADMIN decision; worker dispatch cannot set this. */
  humanMarketplaceApproval: {
    approved: boolean;
    reviewerId?: string;
    reviewerRole?: string;
    decisionId?: string;
  };
}

export interface MarketplaceHandoff {
  state: MarketplaceHandoffState;
  listingId: string;
  tenantId: string;
  solutionId: string;
  problemId: string;
  title: string;
  description: string;
  category: string;
  priceCents: number;
  currency: string;
  artifactSha256: string;
  evidenceManifestSha256: string;
  daisyReceiptId: string;
  verifierAttestationId: string;
  passedStages: number;
  requiredStages: 21;
  approvalDecisionId: string | null;
  reasons: string[];
  executionAuthorized: false;
}

const SHA256 = /^[a-f0-9]{64}$/i;
const clean = (value: string) => value.trim();

export function prepareMarketplaceHandoff(input: MarketplaceReleaseInput): MarketplaceHandoff {
  const reasons: string[] = [];
  const tenantId = clean(input.tenantId);
  const solutionId = clean(input.solutionId);
  const problemId = clean(input.problemId);
  const title = clean(input.title);
  const description = clean(input.description);
  const category = clean(input.category);
  const currency = clean(input.currency).toUpperCase();

  if (!tenantId) reasons.push("VERIFIED_TENANT_REQUIRED");
  if (!solutionId || !problemId) reasons.push("PROBLEM_AND_SOLUTION_IDS_REQUIRED");
  if (!title || !description || !category) reasons.push("COMPLETE_LISTING_METADATA_REQUIRED");
  if (!Number.isSafeInteger(input.priceCents) || input.priceCents <= 0) reasons.push("SERVER_VALIDATED_PRICE_REQUIRED");
  if (!/^[A-Z]{3}$/.test(currency)) reasons.push("ISO_CURRENCY_REQUIRED");
  if (!SHA256.test(input.artifactSha256)) reasons.push("ARTIFACT_SHA256_INVALID");
  if (!SHA256.test(input.evidenceManifestSha256)) reasons.push("EVIDENCE_MANIFEST_SHA256_INVALID");

  if (input.daisyVerification.state !== "VERIFIED") reasons.push("DAISY_VERIFICATION_NOT_PASSED");
  if (!input.daisyVerification.receiptId) reasons.push("DAISY_VERIFICATION_RECEIPT_REQUIRED");
  if (input.daisyVerification.artifactSha256 !== input.artifactSha256) reasons.push("DAISY_ARTIFACT_DIGEST_MISMATCH");

  if (input.independentVerifier.state !== "VERIFIED") reasons.push("INDEPENDENT_VERIFICATION_NOT_PASSED");
  if (!input.independentVerifier.attestationId) reasons.push("INDEPENDENT_ATTESTATION_REQUIRED");
  if (input.independentVerifier.artifactSha256 !== input.artifactSha256) reasons.push("VERIFIER_ARTIFACT_DIGEST_MISMATCH");
  if (input.independentVerifier.evidenceManifestSha256 !== input.evidenceManifestSha256) reasons.push("VERIFIER_EVIDENCE_DIGEST_MISMATCH");

  const byStage = new Map<number, MarketplaceReleaseInput["stageReceipts"][number]>();
  for (const receipt of input.stageReceipts) {
    if (!Number.isInteger(receipt.stageNumber) || receipt.stageNumber < 1 || receipt.stageNumber > REQUIRED_ENTERPRISE_STAGES) {
      reasons.push("STAGE_NUMBER_OUT_OF_RANGE");
      continue;
    }
    if (byStage.has(receipt.stageNumber)) reasons.push("DUPLICATE_STAGE_RECEIPT");
    byStage.set(receipt.stageNumber, receipt);
    if (receipt.sourceSha256 !== input.artifactSha256) reasons.push("STAGE_ARTIFACT_DIGEST_MISMATCH");
  }
  for (let stage = 1; stage <= REQUIRED_ENTERPRISE_STAGES; stage += 1) {
    if (!byStage.has(stage)) reasons.push(`STAGE_${stage}_RECEIPT_MISSING`);
    else if (byStage.get(stage)?.state !== "PASSED") reasons.push(`STAGE_${stage}_NOT_PASSED`);
  }
  const passedStages = [...byStage.values()].filter((receipt) => receipt.state === "PASSED").length;

  const approval = input.humanMarketplaceApproval;
  if (approval.approved) {
    if (!approval.decisionId) reasons.push("PERSISTED_APPROVAL_DECISION_REQUIRED");
    if (!approval.reviewerId || !["OWNER", "ADMIN"].includes((approval.reviewerRole ?? "").toUpperCase())) {
      reasons.push("VERIFIED_OWNER_OR_ADMIN_APPROVAL_REQUIRED");
    }
  }

  const blockedReasons = reasons.filter((reason) => reason !== "PERSISTED_APPROVAL_DECISION_REQUIRED" &&
    reason !== "VERIFIED_OWNER_OR_ADMIN_APPROVAL_REQUIRED");
  const eligibleForDraft = blockedReasons.length === 0;
  const approved = eligibleForDraft && approval.approved && Boolean(approval.decisionId) &&
    Boolean(approval.reviewerId) && ["OWNER", "ADMIN"].includes((approval.reviewerRole ?? "").toUpperCase());

  const listingId = `solvex_${tenantId || "unassigned"}_${solutionId || "unassigned"}_${input.evidenceManifestSha256.slice(0, 16)}`;
  return {
    state: !eligibleForDraft ? "BLOCKED" : approved ? "PUBLISHED" : "DRAFT_READY",
    listingId,
    tenantId,
    solutionId,
    problemId,
    title,
    description,
    category,
    priceCents: input.priceCents,
    currency,
    artifactSha256: input.artifactSha256,
    evidenceManifestSha256: input.evidenceManifestSha256,
    daisyReceiptId: input.daisyVerification.receiptId,
    verifierAttestationId: input.independentVerifier.attestationId,
    passedStages,
    requiredStages: REQUIRED_ENTERPRISE_STAGES,
    approvalDecisionId: approved ? approval.decisionId! : null,
    reasons: !eligibleForDraft ? reasons : approved ? [] : ["HUMAN_MARKETPLACE_APPROVAL_PENDING"],
    executionAuthorized: false,
  };
}
