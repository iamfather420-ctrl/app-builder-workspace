# UAREFAKE unified app

This repository is the app. It is not a website deploy.

- App: `iamfather420-ctrl/app-builder-workspace`
- Headquarters source: `iamfather420-ctrl/web-build` at `9f28d3c`
- Terminal source: `iamfather420-ctrl/new_terminal` at `30725cd`
- uarefake.com stays in `iamfather420-ctrl/.com`
- uarefake.space stays in `iamfather420-ctrl/solvex-terminal-ui`

## JIT execution boundary

The terminal's browser Worker is a local preview only. Its receipt is not a Daisy server attestation and is not production proof. The app server intentionally refuses to execute customer-controlled source until a dedicated, constrained SOLVEX runtime is configured.

Daisy's chat endpoint does not receive a SOLVEX-generated JIT artifact today. It must not compile a canned witness or issue a receipt based on a keyword in a prompt. The server-side in-process `new Function()` runner has been removed because it is not a security boundary.

A real Daisy JIT handoff remains unimplemented and must include the exact immutable artifact/source digest, typed execution arguments, tenant and lifecycle evidence, and authenticated terminal execution results. Daisy must independently verify evidence bound to that artifact. No execution identity may be created during processing or validation; marketplace admission still requires all required stages and separate human approval. Production power remains withheld until separately authorized.
