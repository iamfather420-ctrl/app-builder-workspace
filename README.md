# UAREFAKE unified app

This repository is the unified SOLVEX application distributed as an APK. It is not a replacement for either public website and is not a website deployment.

- App: `iamfather420-ctrl/app-builder-workspace`
- Headquarters source: `iamfather420-ctrl/web-build` at `9f28d3c`
- Terminal source: `iamfather420-ctrl/new_terminal` at `30725cd`
- `uarefake.com` remains a separate public headquarters/marketplace website in `iamfather420-ctrl/.com`.
- `uarefake.space` remains a separate customer terminal website in `iamfather420-ctrl/solvex-terminal-ui`.

The APK and both websites are three separate delivery surfaces for one SOLVEX experience. They should reuse authoritative backend services, versioned API contracts, portable domain logic, and compatible design primitives. The websites remain independently deployed websites; the APK remains the mobile application. See [Shared SOLVEX product architecture](docs/SHARED-SOLVEX-PRODUCT-ARCHITECTURE.md).

## JIT execution boundary

The terminal's browser Worker is a local preview only. Its receipt is not a Daisy server attestation and is not production proof. The app server intentionally refuses to execute customer-controlled source until a dedicated, constrained SOLVEX runtime is configured.

Daisy's chat endpoint does not receive a SOLVEX-generated JIT artifact today. It must not compile a canned witness or issue a receipt based on a keyword in a prompt. The server-side in-process `new Function()` runner has been removed because it is not a security boundary.

A real Daisy JIT handoff remains unimplemented and must include the exact immutable artifact/source digest, typed execution arguments, tenant and lifecycle evidence, and authenticated terminal execution results. Daisy must independently verify evidence bound to that artifact. No execution identity may be created during processing or validation; marketplace admission still requires all required stages and separate human approval. Production power remains withheld until separately authorized.


## Native Android terminal

The unified SOLVEX app workspace now includes a native Android terminal for the Motorola XT2417-1. It uses the Kinetic API directly, stores problem drafts and supporting documents locally for offline capture, and shares files through Android's system Sharesheet (including Bluetooth when available). See [`docs/MOTOROLA_ANDROID_TERMINAL.md`](docs/MOTOROLA_ANDROID_TERMINAL.md) for the build, OIDC redirect, offline and device-verification requirements. Build with `npm run build:android` on a host with Gradle 9.3.1 and Android SDK 36.
