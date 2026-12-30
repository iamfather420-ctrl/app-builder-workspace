import { createServerFn } from "@tanstack/react-start";
import { tenantSessionMiddleware } from "./tenant-auth.functions";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
function toJsonValue(value: unknown): JsonValue {
  const serialized = JSON.stringify(value);
  return serialized === undefined ? null : JSON.parse(serialized) as JsonValue;
}

const SUPPORTING_FILE_LIMIT = 512 * 1024;
const SUPPORTING_TOTAL_LIMIT = 600 * 1024;
const SUPPORTING_COUNT_LIMIT = 3;
const ALLOWED_EXTENSIONS = new Set(["pdf", "txt", "json", "png", "jpg", "jpeg"]);

type SupportingDocumentInput = {
  filename: string;
  mimeType: string;
  contentBase64: string;
};

type IntakeInput = {
  mode: "AI_ON" | "AI_OFF";
  title: string;
  description: string;
  industry: string;
  constraints: string[];
  expectedOutcome: string;
  supportingDocuments: SupportingDocumentInput[];
  customerConfirmed: true;
};

function decodeBase64(value: string): Uint8Array {
  const binary = Buffer.from(value, "base64");
  if (!binary.length || binary.toString("base64") !== value) {
    throw new Error("Supporting document content is not valid base64.");
  }
  return new Uint8Array(binary);
}

function validateIntake(input: unknown): IntakeInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid SOLVEX intake.");
  const data = input as Record<string, unknown>;
  if (data.mode !== "AI_ON" && data.mode !== "AI_OFF") throw new Error("Select AI_ON or AI_OFF.");
  const title = typeof data.title === "string" ? data.title.trim() : "";
  const description = typeof data.description === "string" ? data.description.trim() : "";
  const industry = typeof data.industry === "string" ? data.industry.trim() : "";
  const expectedOutcome = typeof data.expectedOutcome === "string" ? data.expectedOutcome.trim() : "";
  if (!title || title.length > 160) throw new Error("Title must contain 1–160 characters.");
  if (description.length < 20 || description.length > 20_000) throw new Error("Problem description must contain 20–20,000 characters.");
  if (!industry || industry.length > 120) throw new Error("Industry must contain 1–120 characters.");
  if (expectedOutcome.length > 4_000) throw new Error("Expected outcome must be 4,000 characters or fewer.");
  if (!Array.isArray(data.constraints) || data.constraints.length > 40 ||
      data.constraints.some((item) => typeof item !== "string" || !item.trim() || item.trim().length > 300)) {
    throw new Error("Constraints must be up to 40 lines, each no longer than 300 characters.");
  }
  const rawDocuments = data.supportingDocuments === undefined ? [] : data.supportingDocuments;
  if (!Array.isArray(rawDocuments) || rawDocuments.length > SUPPORTING_COUNT_LIMIT) {
    throw new Error("Attach no more than 3 supporting documents.");
  }
  let total = 0;
  const supportingDocuments = rawDocuments.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("Supporting document metadata is invalid.");
    }
    const file = item as Record<string, unknown>;
    const filename = typeof file.filename === "string" ? file.filename.trim() : "";
    const mimeType = typeof file.mimeType === "string" ? file.mimeType.trim() : "";
    const contentBase64 = typeof file.contentBase64 === "string" ? file.contentBase64 : "";
    const extension = filename.split(".").pop()?.toLowerCase() ?? "";
    if (!filename || filename.length > 180 || filename.includes("/") || filename.includes("\\") ||
        [...filename].some((char) => char.charCodeAt(0) < 32)) {
      throw new Error("Supporting document filename is invalid.");
    }
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      throw new Error("Supporting documents must be PDF, TXT, JSON, PNG, or JPEG.");
    }
    const bytes = decodeBase64(contentBase64);
    if (bytes.length > SUPPORTING_FILE_LIMIT) {
      throw new Error("Each supporting document must be at most 512 KiB.");
    }
    total += bytes.length;
    if (total > SUPPORTING_TOTAL_LIMIT) {
      throw new Error("Combined supporting documents cannot exceed 600 KiB.");
    }
    return { filename, mimeType, contentBase64 };
  });
  if (data.customerConfirmed !== true) throw new Error("Customer confirmation is required before starting a bounded pre-purchase trial.");
  return {
    mode: data.mode, title, description, industry,
    constraints: data.constraints.map((item) => (item as string).trim()),
    expectedOutcome,
    supportingDocuments,
    customerConfirmed: true,
  };
}

function buildProblemForm(data: IntakeInput): FormData {
  const body = new FormData();
  body.append("title", data.title);
  body.append("industry", data.industry);
  body.append("description", data.description);
  body.append("constraints", JSON.stringify(data.constraints));
  body.append("expected_outcome", data.expectedOutcome);
  for (const document of data.supportingDocuments) {
    const bytes = decodeBase64(document.contentBase64);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy], { type: document.mimeType || "application/octet-stream" });
    body.append("supporting_documents", blob, document.filename);
  }
  return body;
}

/** Adapter to existing tenant-authenticated production intake; no local compile/execute. */
export const processIntakeWithSolvex = createServerFn({ method: "POST" })
  .middleware([tenantSessionMiddleware])
  .validator(validateIntake)
  .handler(async ({ data, context }) => {
    const { solvexApiRequest } = await import("./tenant-auth.server");
    const token = context.solvexTenantSessionToken;
    const persisted = await solvexApiRequest("/api/enterprise/problems", token, {
      method: "POST",
      body: buildProblemForm(data),
    });
    const problem = persisted.problem as { id?: string; title?: string; status?: string } | undefined;
    if (typeof problem?.id !== "string" || !problem.id) throw new Error("SOLVEX did not confirm durable problem submission.");
    const supportingDocuments = Array.isArray(persisted.supporting_documents)
      ? persisted.supporting_documents
      : [];
    try {
      const trial = await solvexApiRequest(
        `/api/enterprise/problems/${encodeURIComponent(problem.id)}/customer-trial`,
        token, { method: "POST", body: JSON.stringify({}) },
      );
      return {
        mode: data.mode, problem,
        submissionState: persisted.state ?? "PERSISTED_CUSTOMER_TRIAL_AVAILABLE",
        trial: toJsonValue(trial), trialConfirmed: true,
        supportingDocuments: toJsonValue(supportingDocuments),
        formattedReceipt: [
          "SOLVEX PRODUCTION INTAKE", `mode ${data.mode}`, `problem ${problem.id}`,
          `submission ${String(persisted.state ?? "PERSISTED")}`,
          `expected_outcome ${data.expectedOutcome || "not-provided"}`,
          `supporting_documents ${supportingDocuments.length}`,
          `trial ${String(trial.state ?? "ACCEPTED")}`,
          `job ${String(trial.job_id ?? "not-returned")}`,
          `pipeline stages initialized ${String(trial.pipeline_stages_initialized ?? "not-reported")}`,
          "production release authorized false", "publication authorized false",
          "delivery authorized false", "payments enabled false",
        ].join("\n"),
      };
    } catch (error) {
      return {
        mode: data.mode, problem,
        submissionState: persisted.state ?? "PERSISTED_CUSTOMER_TRIAL_AVAILABLE",
        trial: null, trialConfirmed: false,
        supportingDocuments: toJsonValue(supportingDocuments),
        formattedReceipt: [
          "SOLVEX PRODUCTION INTAKE", `mode ${data.mode}`, `problem ${problem.id}`,
          "submission PERSISTED",
          `expected_outcome ${data.expectedOutcome || "not-provided"}`,
          `supporting_documents ${supportingDocuments.length}`,
          "trial NOT_CONFIRMED",
          `reason ${error instanceof Error ? error.message : "unknown"}`,
          "No production execution or release is claimed.",
        ].join("\n"),
      };
    }
  });
