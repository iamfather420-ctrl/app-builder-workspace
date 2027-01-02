/**
 * Stage 22 product readback projection (app-builder web).
 *
 * Full-Build job readback exposes camelCase product fields on the job
 * object (and sometimes the enclosing payload): productId, productUrl,
 * productStatus, productAvailability, artifactSha256,
 * releaseAuthorization — all null when no product record exists.
 *
 * Central contract fact: a BLOCKED Stage 22 record still carries a real
 * productId (prod-blocked-<digest>) and productUrl with
 * productStatus=BLOCKED. Presence of a productId is NOT an openable
 * product. BLOCKED / UNAVAILABLE / FAILED / WITHDRAWN / NOT_GENERATED in
 * either status or availability means: honest blocked notice, no link.
 *
 * A generated product links only to the authenticated terminal page
 * https://uarefake.space/products/:id. This surface never proxies or
 * caches artifact bytes. The mobile-auth token is not a terminal cookie
 * session, so the .space page may require sign-in — say so in the UI.
 */

export type ProductReadbackView = {
  productId: string | null;
  /** Authenticated terminal URL, only when the product is openable. */
  productUrl: string | null;
  productStatus: string | null;
  productAvailability: string | null;
  artifactSha256: string | null;
  releaseAuthorization: string | null;
  openable: boolean;
  /** Honest blocked/not-generated notice; null when openable or unreported. */
  blockedLabel: string | null;
};

export const TERMINAL_PRODUCT_ORIGIN = "https://uarefake.space";
export const TERMINAL_SESSION_CAVEAT =
  "Opens on uarefake.space, which uses its own tenant sign-in — your mobile/app session is not a terminal session, so you may be asked to sign in there.";

const PRODUCT_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{2,127}$/;
const SHA256 = /^[a-f0-9]{64}$/i;
const NOT_OPENABLE = new Set([
  "BLOCKED",
  "UNAVAILABLE",
  "FAILED",
  "WITHDRAWN",
  "NOT_GENERATED",
  "NOT_CREATED",
  "NONE",
]);

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function cleanString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 200) return null;
  if (Array.from(trimmed).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) {
    return null;
  }
  return trimmed;
}

function firstString(sources: Record<string, unknown>[], keys: string[]): string | null {
  for (const source of sources) {
    for (const key of keys) {
      const value = cleanString(source[key]);
      if (value) return value;
    }
  }
  return null;
}

/**
 * Project product fields from a job payload. Accepts the job object, the
 * enclosing response, or both (job first). Unknown/malformed fields are
 * treated as absent; nothing is invented.
 */
export function projectProductReadback(...inputs: unknown[]): ProductReadbackView {
  const sources = inputs.flatMap((input) => {
    const root = record(input);
    return [root, record(root.job), record(root.product)];
  });

  const reportedId = firstString(sources, ["productId"]);
  const productId = reportedId && PRODUCT_ID.test(reportedId) ? reportedId : null;
  const productStatus = firstString(sources, ["productStatus"]);
  const productAvailability = firstString(sources, ["productAvailability"]);
  const sha = firstString(sources, ["artifactSha256"]);
  const artifactSha256 = sha && SHA256.test(sha) ? sha.toLowerCase() : null;
  const releaseAuthorization = firstString(sources, ["releaseAuthorization"]);

  const blockedState = [productStatus, productAvailability]
    .map((state) => state?.trim().toUpperCase() ?? "")
    .find((state) => NOT_OPENABLE.has(state));
  const blockedRecordId = productId?.startsWith("prod-blocked-") ?? false;
  const openable = productId !== null && !blockedRecordId && !blockedState;

  let blockedLabel: string | null = null;
  if (!openable && (blockedState || blockedRecordId)) {
    const state = blockedState ?? "BLOCKED";
    blockedLabel =
      state === "NOT_GENERATED" || state === "NOT_CREATED" || state === "NONE"
        ? "Product not generated — no product to open for this job."
        : `Product blocked — ${state.toLowerCase()}, no product to open for this job.`;
  }

  return {
    productId,
    // Never honour a supplied productUrl: the only link is the canonical
    // authenticated terminal page for a validated, openable productId.
    productUrl: openable
      ? `${TERMINAL_PRODUCT_ORIGIN}/products/${encodeURIComponent(productId as string)}`
      : null,
    productStatus,
    productAvailability,
    artifactSha256,
    releaseAuthorization,
    openable,
    blockedLabel,
  };
}
