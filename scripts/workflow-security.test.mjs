import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
const WORKFLOW_DIR = new URL("../.github/workflows/", import.meta.url);
const UNTRUSTED_INTERPOLATION =
  /\$\{\{\s*(github\.head_ref|github\.event\.[^}]+)\s*\}\}/;

async function workflowFiles() {
  const names = (await readdir(WORKFLOW_DIR)).filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"));
  const files = [];
  for (const name of names) {
    files.push({
      name,
      text: await readFile(new URL(name, WORKFLOW_DIR), "utf8"),
    });
  }
  return files;
}

function runBlocks(text) {
  const blocks = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^(\s*)run:\s*(.*)$/);
    if (!match) continue;
    const indent = match[1].length;
    const first = match[2];
    if (first === "|" || first === ">" || first === "|-" || first === ">-") {
      const body = [];
      for (let j = i + 1; j < lines.length; j += 1) {
        const line = lines[j];
        if (line.trim() === "") {
          body.push(line);
          continue;
        }
        const lineIndent = line.match(/^\s*/)[0].length;
        if (lineIndent <= indent) break;
        body.push(line);
      }
      blocks.push(body.join("\n"));
    } else {
      blocks.push(first);
    }
  }
  return blocks;
}

test("repository workflows never interpolate untrusted GitHub values into shell", async () => {
  for (const file of await workflowFiles()) {
    for (const block of runBlocks(file.text)) {
      assert.doesNotMatch(
        block,
        UNTRUSTED_INTERPOLATION,
        `${file.name} interpolates an untrusted GitHub value into a run block`,
      );
    }
  }
});

test("marketplace client validation is read-only and keeps vendored local actions", async () => {
  const text = await readFile(new URL("marketplace-client-validation.yml", WORKFLOW_DIR), "utf8");
  assert.match(text, /^permissions:\n {2}contents: read$/m);
  assert.doesNotMatch(text, /contents:\s*write/);
  assert.doesNotMatch(text, /git push/);
  assert.match(text, /uses: \.\/\.github\/actions\/setup-node/);
  assert.match(text, /uses: \.\/\.github\/actions\/upload-artifact/);
  assert.match(text, /CHECKOUT_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/);
  assert.match(text, /git fetch --depth 1 origin "\$\{CHECKOUT_SHA\}"/);
});

test("vendored action contract remains documented", async () => {
  const vendored = await readFile(new URL("../.github/actions/VENDORED.md", import.meta.url), "utf8");
  assert.match(vendored, /\.github\/actions\/setup-node/);
  assert.match(vendored, /\.github\/actions\/upload-artifact/);
  const marketplace = await readFile(new URL("marketplace-client-validation.yml", WORKFLOW_DIR), "utf8");
  assert.doesNotMatch(marketplace, /uses: actions\//);
});
