import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("release builds enable R8 minify, resource shrinking, and keep rules", async () => {
  const gradle = await readFile(new URL("../app/build.gradle.kts", import.meta.url), "utf8");
  const rules = await readFile(new URL("../app/proguard-rules.pro", import.meta.url), "utf8");
  const workflow = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
  assert.match(gradle, /isMinifyEnabled = true/);
  assert.match(gradle, /isShrinkResources = true/);
  assert.match(gradle, /proguard-rules\.pro/);
  assert.match(rules, /com\.uarefake\.solvex\.MainActivity/);
  assert.match(rules, /com\.uarefake\.solvex\.WorkspaceActivity/);
  assert.match(rules, /com\.uarefake\.solvex\.ShareFileProvider/);
  assert.match(rules, /com\.uarefake\.solvex\.BuildConfig/);
  assert.match(gradle, /targetSdk = 36/);
  assert.match(gradle, /ANDROID_KEYSTORE_BASE64/);
  assert.match(gradle, /ANDROID_KEYSTORE_PASSWORD/);
  assert.match(gradle, /ANDROID_KEY_ALIAS/);
  assert.match(gradle, /ANDROID_KEY_PASSWORD/);
  assert.match(gradle, /requireReleaseSigning/);
  assert.match(rules, /JavascriptInterface/);
  assert.match(workflow, /:app:assembleRelease :app:bundleRelease :app:testDebugUnitTest/);
  assert.match(workflow, /requireReleaseSigning/);
  assert.match(workflow, /api-level: 36/);
  assert.match(workflow, /system-images;android-36;google_apis;x86_64/);
  assert.match(workflow, /uses: \.\/\.github\/actions\/setup-java/);
  assert.match(workflow, /uses: \.\/\.github\/actions\/gradle-actions\/setup-gradle/);
});
