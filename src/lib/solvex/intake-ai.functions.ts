import { createServerFn } from "@tanstack/react-start";
import { tenantSessionMiddleware } from "./tenant-auth.functions";

type IntakeAIInput = {
  mode: "AI_ON";
  title: string;
  problem: string;
  impact: string;
  industry: string;
  constraints: string;
  desiredOutcome: string;
};

function validateAIInput(input: unknown): IntakeAIInput {
  if (!input || typeof input !== "object" || (input as Record<string, unknown>).mode !== "AI_ON") {
    throw new Error("Daisy AI processing is available only when AI_ON is explicitly selected.");
  }
  const data = input as Record<string, unknown>;
  for (const key of ["title", "problem", "impact", "industry", "constraints", "desiredOutcome"] as const) {
    if (typeof data[key] !== "string" || !data[key].trim()) {
      throw new Error(`Missing intake field: ${key}`);
    }
    const limit = key === "desiredOutcome" ? 4000 : 1800;
    if ((data[key] as string).length > limit) throw new Error(`Intake field too long: ${key}`);
  }
  return data as IntakeAIInput;
}

/**
 * AI_ON-only Daisy reasoning adapter. AI_OFF never imports this module.
 * Daisy output is intake assistance only; it is not execution, proof,
 * authorization, or release authority. The original customer text is retained
 * separately when the shared production intake is submitted.
 */
export const compileIntakeWithAI = createServerFn({ method: "POST" })
  .middleware([tenantSessionMiddleware])
  .validator(validateAIInput)
  .handler(async ({ data, context }) => {
    const { SOLVEX_API_BASE_URL, solvexApiRequest } = await import("./tenant-auth.server");
    const prompt = [
      "SOLVEX INTAKE NORMALIZATION — AI ASSISTANCE ONLY",
      "Return one JSON object and no markdown fences.",
      "Required keys: normalized_problem, problem_summary, assumptions, unresolved_questions.",
      "Preserve every customer-provided fact, constraint, impact, and desired outcome.",
      "Do not invent facts, commitments, costs, integrations, permissions, evidence, or results.",
      "Do not execute software, change the production workflow, authorize anything, or claim proof.",
      "",
      `Industry: ${data.industry}`,
      `Title: ${data.title}`,
      `Problem: ${data.problem}`,
      `Impact: ${data.impact}`,
      `Constraints: ${data.constraints}`,
      `Desired outcome: ${data.desiredOutcome}`,
    ].join("\n");

    const response = await solvexApiRequest("/api/daisy/chat", context.solvexTenantSessionToken, {
      method: "POST",
      headers: { Origin: SOLVEX_API_BASE_URL },
      body: JSON.stringify({ prompt, history: [] }),
    });
    if (response.success !== true || response.status !== "OK" ||
        typeof response.text !== "string" || !response.text.trim()) {
      throw new Error("Daisy AI did not return a usable intake normalization. The production pipeline was not started.");
    }

    try {
      const cleaned = response.text.trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "");
      const parsed = JSON.parse(cleaned) as Record<string, unknown>;
      if (typeof parsed.normalized_problem !== "string" ||
          !parsed.normalized_problem.trim() ||
          parsed.normalized_problem.length > 10_000) {
        throw new Error("Daisy AI returned no valid normalized problem.");
      }
      return {
        ok: true as const,
        normalizedProblem: parsed.normalized_problem.trim(),
        proposal: JSON.stringify(parsed, null, 2).slice(0, 8000),
        mode: "AI_ON" as const,
      };
    } catch (error) {
      throw new Error(error instanceof Error
        ? `Daisy AI returned invalid structured intake: ${error.message}`
        : "Daisy AI returned invalid structured intake.");
    }
  });
