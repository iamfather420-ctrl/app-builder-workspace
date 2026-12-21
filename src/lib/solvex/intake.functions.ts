import { createServerFn } from "@tanstack/react-start";
import { formatReceipt, proveCandidate } from "./provision";

type IntakeFields = {
  title: string;
  problem: string;
  impact: string;
  constraints: string;
  desiredOutcome: string;
};

type IntakeAIInput = IntakeFields & { mode: "AI_ON" };

function validateFields(input: unknown): IntakeFields {
  if (!input || typeof input !== "object") throw new Error("Invalid intake payload");
  const data = input as Record<string, unknown>;
  for (const key of ["title", "problem", "impact", "constraints", "desiredOutcome"] as const) {
    if (typeof data[key] !== "string" || data[key].trim().length === 0) {
      throw new Error(`Missing intake field: ${key}`);
    }
    if ((data[key] as string).length > 2000) throw new Error(`Intake field too long: ${key}`);
  }
  return data as IntakeFields;
}

function validateAIInput(input: unknown): IntakeAIInput {
  if (!input || typeof input !== "object" || (input as Record<string, unknown>).mode !== "AI_ON") {
    throw new Error("AI processing is available only when AI_ON is explicitly selected.");
  }
  return { ...validateFields(input), mode: "AI_ON" };
}

/**
 * One shared SOLVEX engine entry for both modes. This function has no Daisy
 * import and no model/provider call. The selected mode is retained in the
 * response for traceability; only the prepared problem text differs.
 */
export const processIntakeWithSolvex = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Invalid SOLVEX intake");
    const data = input as Record<string, unknown>;
    if (data.mode !== "AI_ON" && data.mode !== "AI_OFF") throw new Error("Select AI_ON or AI_OFF.");
    if (typeof data.problem !== "string" || !data.problem.trim() || data.problem.length > 2000) {
      throw new Error("Problem must contain 1–2000 characters.");
    }
    return { mode: data.mode as "AI_ON" | "AI_OFF", problem: data.problem.trim() };
  })
  .handler(async ({ data }) => {
    const receipt = await proveCandidate(data.problem);
    return { mode: data.mode, receipt, formattedReceipt: formatReceipt(receipt) };
  });

export const compileIntakeWithAI = createServerFn({ method: "POST" })
  .validator(validateAIInput)
  .handler(async ({ data }) => {
    // AI is contacted only by this explicitly AI_ON endpoint.
    const apiKey = process.env.XAI_API_KEY?.trim();
    if (!apiKey) return { ok: false as const, error: "AI provider is not configured. No AI processing occurred." };
    const prompt = [
      `Title: ${data.title}`,
      `Problem: ${data.problem}`,
      `Impact: ${data.impact}`,
      `Constraints: ${data.constraints}`,
      `Desired outcome: ${data.desiredOutcome}`,
    ].join("\\n");
    const response = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        model: "grok-4.5",
        temperature: 0,
        max_tokens: 900,
        messages: [
          {
            role: "system",
            content: 'Return JSON only with normalized_problem, problem_summary, assumptions, proposed_next_steps, and unresolved_questions. normalized_problem must preserve the customer facts and constraints, without inventing facts. This is intake reasoning only; do not claim execution, verification, authorization, or proof.',
          },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!response.ok) return { ok: false as const, error: `AI provider request failed (${response.status}).` };
    const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = body.choices?.[0]?.message?.content?.trim();
    if (!raw) return { ok: false as const, error: "AI provider returned no proposal." };
    try {
      const cleaned = raw.replace(/^\`\`\`(?:json)?\\s*/i, "").replace(/\\s*\`\`\`$/, "");
      const parsed = JSON.parse(cleaned) as Record<string, unknown>;
      if (typeof parsed.normalized_problem !== "string" || !parsed.normalized_problem.trim() || parsed.normalized_problem.length > 2000) {
        return { ok: false as const, error: "AI returned no valid normalized problem. The shared SOLVEX pipeline was not started." };
      }
      return {
        ok: true as const,
        normalizedProblem: parsed.normalized_problem.trim(),
        proposal: JSON.stringify(parsed, null, 2).slice(0, 6000),
        mode: "AI_ON" as const,
      };
    } catch {
      return { ok: false as const, error: "AI returned invalid structured intake. The shared SOLVEX pipeline was not started." };
    }
  });
