import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

export const DAISY_UNAVAILABLE = "Daisy unavailable";

/**
 * Daisy cognition stays closed until the authoritative daisy-session/v1
 * WebSocket is live. This workspace never calls an external LLM and never
 * invents a local substitute answer.
 */
export const consultDaisy = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { prompt: string }) => input)
  .handler(async ({ data }) => {
    const prompt = data.prompt.trim().slice(0, 1200);
    if (!prompt) {
      return { ok: false as const, error: "Empty input is not context.", text: "Empty input is not context." };
    }
    return {
      ok: false as const,
      error: DAISY_UNAVAILABLE,
      text: "Daisy unavailable. The authoritative daisy-session/v1 session is not live. No external language model is used.",
    };
  });
