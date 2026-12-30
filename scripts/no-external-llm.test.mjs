import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path)));
    else files.push(path);
  }
  return files;
}

test("workspace source never calls an external LLM or reads XAI_API_KEY", async () => {
  const root = new URL("../src/", import.meta.url);
  const files = await walk(root.pathname);
  for (const file of files) {
    if (!/\.(ts|tsx|js|mjs)$/.test(file)) continue;
    const text = await readFile(file, "utf8");
    assert.doesNotMatch(text, /api\.x\.ai/, `${file} still references api.x.ai`);
    assert.doesNotMatch(text, /XAI_API_KEY/, `${file} still references XAI_API_KEY`);
    assert.doesNotMatch(text, /chat\/completions/, `${file} still references chat/completions`);
  }
});

test("Daisy page does not fake a 160 ms stage loop", async () => {
  const page = await readFile(new URL("../src/routes/space/daisy.tsx", import.meta.url), "utf8");
  assert.match(page, /Daisy unavailable/);
  assert.doesNotMatch(page, /setTimeout\(\s*\(?r\)?\s*=>\s*setTimeout|setTimeout\(r,\s*160\)/);
  assert.doesNotMatch(page, /160/);
  assert.doesNotMatch(page, /ParaiStrip/);
});

test("Android Daisy voice uses the local canonical F4 ONNX client without TTS or server speak fallback", async () => {
  const root = new URL("../app/src/", import.meta.url);
  const files = await walk(root.pathname);
  for (const file of files) {
    if (!file.endsWith(".java")) continue;
    const text = await readFile(file, "utf8");
    assert.doesNotMatch(text, /TextToSpeech|android\.speech\.tts/, file + " uses Android TTS");
  }
  const policy = await readFile(new URL("../app/src/main/java/com/uarefake/solvex/DaisyVoicePolicy.java", import.meta.url), "utf8");
  const client = await readFile(new URL("../app/src/main/java/com/uarefake/solvex/DaisyVoiceClient.java", import.meta.url), "utf8");
  const webView = await readFile(new URL("../app/src/main/java/com/uarefake/solvex/DaisyVoiceWebView.java", import.meta.url), "utf8");
  const activity = await readFile(new URL("../app/src/main/java/com/uarefake/solvex/MainActivity.java", import.meta.url), "utf8");
  assert.match(policy, /PROFILE_ID = "daisy-haminja-canonical-v1"/);
  assert.match(policy, /PROVIDER = "supertonic-3"/);
  assert.match(policy, /VOICE_ID = "F4"/);
  assert.doesNotMatch(policy, /PROFILE_PATH|SPEAK_PATH/);
  assert.doesNotMatch(client, /HttpURLConnection|\/api\/daisy\/voice\/speak|PROFILE_PATH|SPEAK_PATH/);
  assert.match(webView, /loadDaisyCanonicalVoiceClient/);
  assert.match(webView, /api\/daisy\/voice\/client\.mjs/);
  assert.match(webView, /wasm-unsafe-eval/);
  assert.match(webView, /fallbackVoice != null/);
  assert.match(webView, /voiceId !== 'F4'/);
  assert.match(activity, /new DaisyVoiceWebView/);
  assert.doesNotMatch(activity, /DaisyVoiceClient\.speak/);
});
