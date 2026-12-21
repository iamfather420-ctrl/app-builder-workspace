import { createServerFn } from "@tanstack/react-start";
import { formatReceipt, proveCandidate } from "./provision";

/**
 * Shared SOLVEX engine entry for both reasoning modes.
 * This module intentionally contains no Daisy, model, or AI-provider imports.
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
