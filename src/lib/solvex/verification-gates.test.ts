import test from "node:test";
import assert from "node:assert/strict";
import {
  PIPELINE_STAGE_GATE_COUNT,
  SOLVEX_PIPELINE_GATES,
  SOLVEX_SYSTEM_GATES,
  SYSTEM_GATE_COUNT,
} from "./verification-gates.ts";

test("Full-Build catalog keeps 46 system gates and 21 pipeline gates", () => {
  assert.equal(SYSTEM_GATE_COUNT, 46);
  assert.equal(SOLVEX_SYSTEM_GATES.length, 46);
  assert.equal(PIPELINE_STAGE_GATE_COUNT, 21);
  assert.equal(SOLVEX_PIPELINE_GATES.length, 21);
  assert.equal(SOLVEX_SYSTEM_GATES[0]?.id, "GATE-00");
  assert.equal(SOLVEX_SYSTEM_GATES[0]?.name, "Repository Integrity & Baseline Provenance");
  assert.equal(SOLVEX_SYSTEM_GATES.at(-1)?.id, "GATE-46");
  assert.equal(SOLVEX_SYSTEM_GATES.at(-1)?.name, "Master Truth-Boundary & Proof Closure Gate");
  assert.equal(new Set(SOLVEX_SYSTEM_GATES.map((gate) => gate.id)).size, 46);
});
