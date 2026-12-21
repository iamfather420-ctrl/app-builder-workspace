import { createServerFn } from "@tanstack/react-start";
import { tenantSessionMiddleware } from "./tenant-auth.functions";

type IntakeInput = {
  mode: "AI_ON" | "AI_OFF";
  title: string;
  description: string;
  industry: string;
  constraints: string[];
  customerConfirmed: true;
};

function validateIntake(input: unknown): IntakeInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Invalid SOLVEX intake.");
  }
  const data = input as Record<string, unknown>;
  if (data.mode !== "AI_ON" && data.mode !== "AI_OFF") {
    throw new Error("Select AI_ON or AI_OFF.");
  }
  const title = typeof data.title === "string" ? data.title.trim() : "";
  const description = typeof data.description === "string" ? data.description.trim() : "";
  const industry = typeof data.industry === "string" ? data.industry.trim() : "";
  if (!title || title.length > 160) throw new Error("Title must contain 1–160 characters.");
  if (description.length < 20 || description.length > 20_000) {
    throw new Error("Problem description must contain 20–20,000 characters.");
  }
  if (!industry || industry.length > 120) throw new Error("Industry must contain 1–120 characters.");
  if (!Array.isArray(data.constraints) || data.constraints.length > 40 ||
      data.constraints.some((item) => typeof item !== "string" || !item.trim() || item.trim().length > 300)) {
    throw new Error("Constraints must be up to 40 lines, each no longer than 300 characters.");
  }
  if (data.customerConfirmed !== true) {
    throw new Error("Customer confirmation is required before starting a bounded pre-purchase trial.");
  }
  return {
    mode: data.mode,
    title,
    description,
    industry,
    constraints: data.constraints.map((item) => (item as string).trim()),
    customerConfirmed: true,
  };
}

/**
 * This is an adapter to the existing tenant-authenticated production intake.
 * It does not compile or locally execute candidate software. The production
 * enterprise endpoints retain their own consent, queue, worker, and verification
 * boundaries. AI_ON and AI_OFF converge on this exact adapter.
 */
export const processIntakeWithSolvex = createServerFn({ method: "POST" })
  .middleware([tenantSessionMiddleware])
  .validator(validateIntake)
  .handler(async ({ data, context }) => {
    const { solvexApiRequest } = await import("./tenant-auth.server");
    const token = context.solvexTenantSessionToken;
    const persisted = await solvexApiRequest("/api/enterprise/problems", token, {
      method: "POST",
      body: JSON.stringify({
        title: data.title,
        description: data.description,
        industry: data.industry,
        constraints: data.constraints,
      }),
    });
    const problem = persisted.problem as { id?: string; title?: string; status?: string } | undefined;
    if (typeof problem?.id !== "string" || !problem.id) {
      throw new Error("SOLVEX did not confirm durable problem submission.");
    }

    try {
      const trial = await solvexApiRequest(
        `/api/enterprise/problems/${encodeURIComponent(problem.id)}/customer-trial`,
        token,
        { method: "POST", body: JSON.stringify({}) },
      );
      return {
        mode: data.mode,
        problem,
        submissionState: persisted.state ?? "PERSISTED_CUSTOMER_TRIAL_AVAILABLE",
        trial,
        trialConfirmed: true,
        formattedReceipt: [
          "SOLVEX PRODUCTION INTAKE",
          `mode ${data.mode}`,
          `problem ${problem.id}`,
          `submission ${String(persisted.state ?? "PERSISTED")}`,
          `trial ${String(trial.state ?? "ACCEPTED")}`,
          `job ${String(trial.job_id ?? "not-returned")}`,
          `pipeline stages initialized ${String(trial.pipeline_stages_initialized ?? "not-reported")}`,
          "production release authorized false",
          "publication authorized false",
          "delivery authorized false",
          "payments enabled false",
        ].join("\n"),
      };
    } catch (error) {
      return {
        mode: data.mode,
        problem,
        submissionState: persisted.state ?? "PERSISTED_CUSTOMER_TRIAL_AVAILABLE",
        trial: null,
        trialConfirmed: false,
        formattedReceipt: [
          "SOLVEX PRODUCTION INTAKE",
          `mode ${data.mode}`,
          `problem ${problem.id}`,
          "submission PERSISTED",
          "trial NOT_CONFIRMED",
          `reason ${error instanceof Error ? error.message : "unknown"}`,
          "No production execution or release is claimed.",
        ].join("\n"),
      };
    }
  });
