# Shared SOLVEX product architecture

## Product boundaries

SOLVEX has three independently delivered user interfaces:

- `uarefake.com`: public headquarters and marketplace website.
- `uarefake.space`: customer terminal website.
- `app-builder-workspace`: the unified SOLVEX application distributed as an APK.

The APK does not replace either website. The websites remain websites. All three surfaces should present a consistent SOLVEX experience by reusing the same authoritative services, contracts, and—where build and runtime compatibility allow—shared UI/domain packages.

## Reuse model

Prefer reuse in this order:

1. **One authoritative backend capability** — all clients call the same protected SOLVEX/Kinetic capability instead of implementing their own copy.
2. **Shared API contracts** — request/response schemas, error codes, lifecycle states, and evidence types have one canonical definition and are consumed by every client.
3. **Shared domain logic** — portable validation, formatting, state derivation, and policy-free business rules live in framework-independent packages.
4. **Shared UI primitives where compatible** — share design tokens and accessible primitives only where React/web/native packaging permits. Each surface may keep its own layout and navigation.

Do not make one UI repository a runtime dependency of another. Do not iframe or remotely load one product's UI as a substitute for integration.

## Existing verified integration points

### `uarefake.space` / `solvex-terminal-ui`

The website already documents a same-origin API gateway for `/api/auth/*` and `/api/enterprise/*` to the canonical Kinetic service. Its README identifies Kinetic as the authority for OIDC, verified membership, session cookies, persistence, and worker dispatch. It also documents a same-origin Daisy chat proxy that validates the SOLVEX session before forwarding a signed tenant token.

The server API currently contains a mixture of Express, tRPC, terminal/workspace operations, and SOLVEX adapter operations. Reuse must target the stable authenticated API boundary, not import the whole server application into another runtime.

### `uarefake.com` / `.com`

The current website is a separate Vite/React application with an Express server. The inspected `server.ts` provides Daisy transcription and speech endpoints backed by a server-side Gemini key. The inspected file does not establish that the public site is the authority for customer identity, enterprise problem lifecycle, or marketplace transactions.

### `app-builder-workspace`

The workspace is the unified APK application. Its current source has its own Better Auth session resolver and user identity shape (`id`, `email`). That local session is not, by itself, proof of a SOLVEX/Kinetic tenant membership. The app must complete an explicit trusted identity integration before calling tenant-scoped enterprise operations.

## Security and lifecycle invariants

- Never copy Kinetic signing keys, worker credentials, database credentials, or service tokens into an APK or browser bundle.
- Never treat a local app user ID, email address, or client-supplied tenant ID as verified tenant authority.
- Establish identity through the canonical trusted OIDC/session flow and derive tenant membership server-side.
- Keep service-to-service credentials only in the server that owns the corresponding operation.
- Keep capability, authority, authorization, and execution distinct.
- A customer preview is not a production execution receipt. Evidence must be issued by the authoritative service and bound to the exact artifact digest, tenant, and lifecycle.
- Preserve the rule that execution identity is created only after all required processing and validation stages; marketplace admission additionally requires human approval.
- No deployment, production activation, database migration, or production authorization is implied by this architecture change.

## Integration sequence

1. Define canonical versioned schemas for identity context, tenant-scoped problem intake, lifecycle status, artifact references, evidence receipts, and marketplace listing state.
2. Expose/confirm a stable Kinetic API contract for those capabilities; keep `.space` as a website client/gateway, not the only place where business logic exists.
3. Add an app-specific trusted sign-in/session bridge so the APK obtains the same verified tenant context without sharing browser cookies or embedding secrets.
4. Adapt the APK and both websites to the canonical API contracts. Keep presentation and navigation surface-specific.
5. Extract portable domain rules and design tokens into a versioned shared package once the contracts and compatibility targets are confirmed.
6. Add contract tests across all three clients and integration tests against a non-production Kinetic tenant.
7. Only after evidence-backed tests pass, plan independent releases for the APK, `.com`, and `.space`.

## Completion criteria

The products are genuinely integrated when the same authenticated tenant can move between the APK and either website and see consistent server-backed account, problem, lifecycle, artifact, evidence, and marketplace state—without duplicating the engine, weakening tenant isolation, or trusting client-supplied proof.
