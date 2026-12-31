import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../app/src/main/assets/workspace-downloads.js", import.meta.url), "utf8");

function page(origin = "https://uarefake.space", top = true) {
  const url = new URL(origin);
  const created = new Map();
  let counter = 0;
  class Anchor {
    constructor(href, name) { this.href = href; this.name = name; }
    hasAttribute(name) { return name === "download"; }
    getAttribute() { return this.name; }
    click() {}
  }
  class Events { dispatchEvent() { return true; } }
  class Reader {
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = "data:application/octet-stream;base64," + Buffer.from(buffer).toString("base64");
        this.onload();
      });
    }
  }
  const window = {
    HTMLAnchorElement: Anchor,
    URL: {
      createObjectURL(blob) {
        const value = "blob:" + origin + "/" + (++counter);
        created.set(value, blob);
        return value;
      },
      revokeObjectURL(value) { created.delete(value); },
    },
  };
  window.window = window;
  window.top = top ? window : {};
  const context = {
    window,
    URL: window.URL, location: url, Blob, EventTarget: Events, FileReader: Reader,
    HTMLAnchorElement: Anchor,
    document: { addEventListener() {} },
    setTimeout() { return 0; },
    Date,
  };
  vm.runInNewContext(source, context);
  return { window, context, api: window.__solvexWorkspaceDownloads, Anchor };
}

test("workspace captures an immediately revoked download without fetching or a native bridge", async () => {
  const p = page();
  const bytes = Buffer.alloc(393216 + 17, 7);
  const url = p.window.URL.createObjectURL(new Blob([bytes], { type: "application/vnd.android.package-archive" }));
  new p.Anchor(url, "solvex-mobile.apk").click();
  p.window.URL.revokeObjectURL(url);
  assert.equal(p.api.start("one", url), true);
  assert.equal(p.api.status("one").size, bytes.length);
  assert.equal(p.api.status("one").name, "solvex-mobile.apk");

  const parts = [];
  for (const offset of [0, 393216]) {
    assert.equal(p.api.chunk("one", offset).pending, true);
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    const result = p.api.chunk("one", offset);
    assert.equal(typeof result.data, "string");
    parts.push(Buffer.from(result.data, "base64"));
  }
  assert.deepEqual(Buffer.concat(parts), bytes);
  p.api.clear("one");
  assert.ok(p.api.status("one").error);
});

test("workspace rejects other origins, frames, empty files, and unknown blobs", () => {
  assert.equal(page("https://example.com").api, undefined);
  assert.equal(page("http://uarefake.space").api, undefined);
  assert.equal(page("https://uarefake.space", false).api, undefined);
  const p = page();
  assert.equal(p.api.start("one", "blob:https://uarefake.com/1"), false);
  const empty = p.window.URL.createObjectURL(new Blob([]));
  p.api.start("two", empty);
  assert.match(p.api.status("two").error, /empty or larger/);
  p.api.start("three", "blob:https://uarefake.space/unknown");
  assert.match(p.api.status("three").error, /expired or is unavailable/);
});
