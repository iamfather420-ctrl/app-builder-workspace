import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

test("iOS delivery docs refuse a native IPA claim and record Apple signing requirements", async () => {
  const docs = await readFile(new URL("../docs/IOS-DELIVERY-STATUS.md", import.meta.url), "utf8");
  const pkg = await readFile(new URL("../package.json", import.meta.url), "utf8");

  assert.match(docs, /not Capacitor/);
  assert.match(docs, /Do not claim that native iOS works until a macOS\/Xcode build produces an artifact/);
  assert.match(docs, /Apple Developer Program membership/);
  assert.match(docs, /workflow_dispatch/);
  assert.doesNotMatch(pkg, /@capacitor\//);
  await assert.rejects(() => access(new URL("../ios", import.meta.url)));
});
