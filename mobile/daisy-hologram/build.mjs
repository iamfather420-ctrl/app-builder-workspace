// Rebuild the committed Android asset from the vendored terminal guide.
// Usage: node mobile/daisy-hologram/build.mjs /path/to/solvex-terminal-ui
// The dependency directory must contain the terminal's React, React DOM and esbuild packages.
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");
const dependencies = resolve(process.argv[2] ?? repo);
const require = createRequire(resolve(dependencies, "package.json"));
const esbuild = require("esbuild");
const assets = resolve(repo, "app/src/main/assets/daisy");

const images = {};
for (const name of ["welcome", "point", "walk", "present", "listen"]) {
  images[name] =
    "data:image/webp;base64," +
    (await readFile(resolve(assets, name + ".webp.b64"), "utf8")).trim();
}
const css =
  (await readFile(resolve(here, "guide.css"), "utf8")) +
  "\n" +
  (await readFile(resolve(here, "panel.css"), "utf8"));
const license = await readFile(resolve(assets, "LICENSE-react.txt"), "utf8");

const result = await esbuild.build({
  entryPoints: [resolve(here, "entry.tsx")],
  bundle: true,
  write: false,
  minify: true,
  format: "iife",
  platform: "browser",
  target: ["chrome80"],
  jsx: "automatic",
  nodePaths: [resolve(dependencies, "node_modules")],
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "none",
  plugins: [
    {
      name: "apk-daisy",
      setup(build) {
        build.onResolve({ filter: /^@\/|^apk-daisy-assets$/ }, (args) => {
          if (args.path === "apk-daisy-assets") return { path: args.path, namespace: "apk-daisy" };
          return build.resolve("./" + args.path.slice(2), { resolveDir: here, kind: args.kind });
        });
        build.onResolve({ filter: /daisyPoseImages$/ }, (args) => ({
          path: args.path,
          namespace: "apk-daisy",
        }));
        build.onLoad({ filter: /.*/, namespace: "apk-daisy" }, () => ({
          contents:
            "const poses = " +
            JSON.stringify({
              point: images.point,
              walk: images.walk,
              present: images.present,
              listen: images.listen,
            }) +
            ";\nexport default poses;\nexport const welcome = " +
            JSON.stringify(images.welcome) +
            ";\nexport const css = " +
            JSON.stringify(css) +
            ";",
          loader: "js",
        }));
      },
    },
  ],
});

const banner =
  "/* Bundled Daisy hologram. Source: solvex-terminal-ui da581d84749e63bde0cdc2f99a857a388ca9e587.\n" +
  license.replaceAll("*/", "* /") +
  "\n*/\n";
await writeFile(resolve(assets, "guide.js"), banner + result.outputFiles[0].text);
console.log("Wrote app/src/main/assets/daisy/guide.js");
