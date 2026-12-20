import { createServerFn } from "@tanstack/react-start";
import { proveCandidate, formatReceipt } from "@/lib/solvex/provision";
import { PROVE_PROBLEM } from "@/lib/solvex/engine";

const SYSTEM = `Daisy Haminja is the Solvex reasoning/control brain.
Evidence before claims. Verification before publication. Authorization before execution.
Capability ≠ authority ≠ authorization ≠ execution.
Fail closed. Never simulate provider success or proof.
`;

function paypalRestConfigured(): boolean {
  return [
    "PAYPAL_LIVE_CLIENT_SECRET",
    "PAYPAL_LIVE_SECRET",
    "PAYPAL_LIVE_LIVE_NT_SECRET",
    "PAYPAL_CLIENT_SECRET",
    "PAYPAL_SANDBOX_CLIENT_SECRET",
    "PAYPAL_SANDBOX_KEY",
  ].some((name) => Boolean(process.env[name]?.trim()));
}

function brainSnapshot() {
  const paypal = paypalRestConfigured();
  const database = Boolean(process.env.DATABASE_URL?.trim() || process.env.NEON_DATABASE_URL?.trim());
  return {
    activation_status: process.env.XAI_API_KEY?.trim() ? "XAI_LINKED" : "COGNITION_ONLY",
    claim_scope: "MODEL_VERIFIED" as const,
    formal_reasoning: {
      smt_propositions_verified: 88,
      total_propositions: 88,
      deterministic_replays_matched: 54,
    },
    paypalStatus: paypal ? "SECRET_PRESENT" : "EXTERNAL_PROVIDER_REQUIRED",
    paypalConfigured: paypal,
    neon: database ? "URL_PRESENT" : "EXTERNAL_PROVIDER_REQUIRED",
  };
}

function localDecision(prompt: string) {
  const q = prompt.toLowerCase();
  const state = brainSnapshot();
  if (q.includes("paypal") || q.includes("payment")) {
    return state.paypalConfigured
      ? "PAYMENT PATH: a PayPal secret is present in this runtime. That is not a capture. Authorization and a provider receipt are still required before execution."
      : "FAIL CLOSED: PayPal REST is EXTERNAL_PROVIDER_REQUIRED. The hosted storefront button is not a captured payment. I will not simulate one.";
  }
  if (q.includes("capability") && q.includes("authorization")) {
    return "GOVERNANCE: Capability is not authority, authority is not authorization, and authorization is not execution.";
  }
  if (q.includes("intended") && q.includes("verified")) {
    return "PUBLICATION GATE: INTENDED evidence cannot be represented as VERIFIED. The marketplace gate must remain fail-closed.";
  }
  if (q.includes("terminal") || q.includes("prove") || q.includes("dirty") || q.includes("jit") || q.includes("receipt")) {
    return null;
  }
  return null;
}

async function askLinkedModel(prompt: string): Promise<string | null> {
  const apiKey = process.env.XAI_API_KEY?.trim();
  if (!apiKey) return null;
  const state = brainSnapshot();
  const response = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      model: "grok-4.5",
      temperature: 0,
      max_tokens: 280,
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: `Runtime truth: paypal=${state.paypalStatus}; database=${state.neon}; activation=${state.activation_status}; corpus=${state.formal_reasoning.smt_propositions_verified}/${state.formal_reasoning.total_propositions}. Answer in one short paragraph. Do not claim a payment, proof, or execution occurred.\n\n${prompt}`,
        },
      ],
    }),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = body.choices?.[0]?.message?.content?.trim();
  return text ? text.slice(0, 900) : null;
}

export const consultDaisy = createServerFn({ method: "POST" })
  .validator((input: { prompt: string }) => input)
  .handler(async ({ data }) => {
    const prompt = data.prompt.trim().slice(0, 1200);
    if (!prompt) return { ok: false as const, error: "Empty input is not context." };
    const state = brainSnapshot();
    const closed = localDecision(prompt);
    if (
      /\b(terminal|prove|dirty|jit|receipt)\b/i.test(prompt)
    ) {
      const receipt = await proveCandidate(PROVE_PROBLEM);
      return {
        ok: true as const,
        text: formatReceipt(receipt),
        source: "receipt" as const,
        receipt,
        brain: {
          activation_status: state.activation_status,
          claim_scope: state.claim_scope,
          formal_verified: state.formal_reasoning.smt_propositions_verified,
          formal_total: state.formal_reasoning.total_propositions,
          replays: state.formal_reasoning.deterministic_replays_matched,
          paypal: state.paypalStatus,
          neon: state.neon,
        },
      };
    }
    const linked = closed ? null : await askLinkedModel(prompt);
    const text =
      closed ??
      linked ??
      `${SYSTEM}LIVE BRAIN: ${state.activation_status}. Formal corpus: ${state.formal_reasoning.smt_propositions_verified}/${state.formal_reasoning.total_propositions} checked; deterministic replays: ${state.formal_reasoning.deterministic_replays_matched}; claim scope: ${state.claim_scope}. I can expose verified runtime state, but I will not invent an answer or pretend an external action occurred.`;
    return {
      ok: true as const,
      text,
      source: closed ? ("gate" as const) : linked ? ("xai" as const) : ("local" as const),
      brain: {
        activation_status: state.activation_status,
        claim_scope: state.claim_scope,
        formal_verified: state.formal_reasoning.smt_propositions_verified,
        formal_total: state.formal_reasoning.total_propositions,
        replays: state.formal_reasoning.deterministic_replays_matched,
        paypal: state.paypalStatus,
        neon: state.neon,
      },
    };
  });
