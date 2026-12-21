import { createServerFn } from "@tanstack/react-start";

type IntakeAIInput = {
  mode: "AI_ON";
  title: string;
  problem: string;
  impact: string;
  constraints: string;
  desiredOutcome: string;
};

function validateInput(input: unknown): IntakeAIInput {
  if (!input || typeof input !== "object") throw new Error("Invalid intake payload");
  const data = input as Record<string, unknown>;
  if (data.mode !== "AI_ON") throw new Error("AI processing is disabled for this intake.");
  for (const key of ["title", "problem", "impact", "constraints", "desiredOutcome"] as const) {
    if (typeof data[key] !== "string" || data[key].trim().length === 0) {
      throw new Error(`Missing intake field: ${key}`);
    }
    if ((data[key] as string).length > 2000) throw new Error(`Intake field too long: ${key}`);
  }
  return data as IntakeAIInput;
}

export const compileIntakeWithAI = createServerFn({ method: "POST" })
  .validator(validateInput)
  .handler(async ({ data }) => {
    // This endpoint is deliberately mode-gated. AI OFF submissions must never call it.
    if (data.mode !== "AI_ON") throw new Error("AI processing is disabled for this intake.");
    const apiKey = process.env.XAI_API_KEY?.trim();
    if (!apiKey) return { ok: false as const, error: "AI provider is not configured. No AI processing occurred." };
    const prompt = [
      `Title: ${data.title}`,
      `Problem: ${data.problem}`,
      `Impact: ${data.impact}`,
      `Constraints: ${data.constraints}`,
      `Desired outcome: ${data.desiredOutcome}`,
    ].join("\n");
    const response = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        model: "grok-4.5",
        temperature: 0,
        max_tokens: 700,
        messages: [
          { role: "system", content: "Analyze the intake and return a concise structured proposal with: problem_summary, assumptions, proposed_next_steps, and unresolved_questions. Do not claim execution, verification, authorization, or proof. Return JSON only." },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!response.ok) return { ok: false as const, error: `AI provider request failed (${response.status}).` };
    const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const proposal = body.choices?.[0]?.message?.content?.trim();
    if (!proposal) return { ok: false as const, error: "AI provider returned no proposal." };
    return { ok: true as const, proposal: proposal.slice(0, 6000), mode: "AI_ON" as const };
  });
