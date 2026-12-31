import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

const read = (path) => readFile(new URL("../" + path, import.meta.url));
const java = "app/src/main/java/com/uarefake/solvex/";

test("APK packages the full-body Daisy hologram and its guide poses", async () => {
  const bundle = (await read("app/src/main/assets/daisy/guide.js")).toString("utf8");
  new Script(bundle);
  for (const pose of ["welcome", "point", "walk", "present", "listen"]) {
    const image = Buffer.from((await read("app/src/main/assets/daisy/" + pose + ".webp.b64")).toString("utf8").trim(), "base64");
    assert.equal(image.toString("ascii", 0, 4), "RIFF", pose);
    assert.equal(image.toString("ascii", 8, 12), "WEBP", pose);
    assert.ok(bundle.includes("data:image/webp;base64," + image.toString("base64")), pose);
  }
  assert.doesNotMatch(bundle, /speechSynthesis/);
  assert.match(bundle, /supertonic-3/);
});

test("APK presents Daisy natively and preserves workspace WebView restrictions", async () => {
  const main = (await read(java + "MainActivity.java")).toString("utf8");
  const workspace = (await read(java + "WorkspaceActivity.java")).toString("utf8");
  assert.match(main, /daisyNativeGuide\.card/);
  assert.match(workspace, /DaisyHologram\.script\(this\)/);
  assert.match(workspace, /DaisyHologramPolicy\.canInject\(view\.getUrl\(\)\)/);
  assert.match(workspace, /addNavigation\(navItems, "Daisy", "\/#daisy-assistant"\)/);
  for (const setting of [
    "setAllowFileAccess(false)",
    "setAllowContentAccess(false)",
    "setAllowFileAccessFromFileURLs(false)",
    "setAllowUniversalAccessFromFileURLs(false)",
    "setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW)",
    "setSafeBrowsingEnabled(true)",
  ]) {
    assert.ok(workspace.includes(setting), setting);
  }
  assert.doesNotMatch(workspace, /addJavascriptInterface|file:\/\/\/android_asset/);
});
