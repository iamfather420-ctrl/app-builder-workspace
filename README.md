# UAREFAKE unified app

This repository is the unified SOLVEX application distributed as an APK. It is not a replacement for either public website and is not a website deployment.

- App: `iamfather420-ctrl/app-builder-workspace`
- Headquarters source: `iamfather420-ctrl/web-build` at `9f28d3c`
- Terminal source: `iamfather420-ctrl/new_terminal` at `30725cd`
- `uarefake.com` remains a separate public headquarters/marketplace website in `iamfather420-ctrl/.com`.
- `uarefake.space` remains a separate customer terminal website in `iamfather420-ctrl/solvex-terminal-ui`.

The APK and both websites are three separate delivery surfaces for one SOLVEX experience. They should reuse authoritative backend services, versioned API contracts, portable domain logic, and compatible design primitives. The websites remain independently deployed websites; the APK remains the mobile application. See [Shared SOLVEX product architecture](docs/SHARED-SOLVEX-PRODUCT-ARCHITECTURE.md).

Daisy can run an untrusted candidate in the terminal isolate. A receipt is JIT PASS only when the isolate repeats and an independent check agrees. Production power stays withheld.

PayPal REST and Neon stay fail-closed unless their existing secrets are present in the runtime. The xAI compiler uses the injected `XAI_API_KEY` and never exposes it.
