import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

test("workspace deploys with Render node-server output and no Vercel config", async () => {
  const viteConfig = await readFile(new URL("../vite.config.ts", import.meta.url), "utf8");
  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const render = await readFile(new URL("../render.yaml", import.meta.url), "utf8");

  assert.match(viteConfig, /preset:\s*process\.env\.NITRO_PRESET \?\? "node-server"/);
  assert.doesNotMatch(viteConfig, /vercel/);
  assert.equal(pkg.scripts["build:render"].includes("NITRO_PRESET=node-server"), true);
  assert.equal(pkg.scripts["start:render"], "node .output/server/index.mjs");
  assert.match(render, /npm run build:render/);
  assert.match(render, /npm run start:render/);
  await assert.rejects(() => access(new URL("../vercel.json", import.meta.url)));
});
