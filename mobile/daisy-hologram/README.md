# Daisy hologram in the unified APK

The APK packages Daisy Haminja's full-body hologram and the moving guide from
[solvex-terminal-ui PR #82](https://github.com/iamfather420-ctrl/solvex-terminal-ui/pull/82),
commit `da581d84749e63bde0cdc2f99a857a388ca9e587`.

- The native first screen shows Daisy and offers an offline guide through mobile intake.
- On official HTTPS uarefake.space pages, WorkspaceActivity runs the packaged guide with
  `evaluateJavascript`. Ask Daisy opens page guidance, a section picker, and a step-by-step tour.
- Daisy AI chat opens the existing terminal assistant, including its tenant session and receipts.
- If the terminal already supplies its own moving guide, the packaged workspace guide defers to it.
- uarefake.com keeps its existing public-site hologram.
- Signed-out page guidance does not enable AI or voice. Voice uses only canonical Supertonic 3 F4.
- No JavaScript bridge is added, and WebView file access, content access, mixed content, and navigation restrictions remain unchanged.

Rebuild the committed asset using Node and a solvex-terminal-ui checkout with its dependencies installed:

```sh
node mobile/daisy-hologram/build.mjs /path/to/solvex-terminal-ui
```

## Workspace documents and native questions

The workspace opens Android's system document picker when an official SOLVEX
page requests a file. Only user-selected content URIs are returned to the same
official page. The app's private sharing provider is not exposed to this picker.
The existing WebView file and content access restrictions remain disabled.

The native Daisy card also accepts questions about mobile sections, including
documents, drafts, job status, sharing, and the marketplace. After native tenant
verification, **Hear this step** reads the current explanation with the existing
canonical F4 voice. Signed-out customers still receive the written guide.
