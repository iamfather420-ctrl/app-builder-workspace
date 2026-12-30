# SOLVEX Mobile Terminal — Motorola XT2417-1

This native Android application is part of the unified SOLVEX application workspace. It calls the existing Kinetic API and embeds the existing SOLVEX web application in a hardened WebView for modules that are already delivered by the shared web workspace. It does not replace the web terminal or create a second solution engine.

## Target and boundaries

- Target device: Motorola moto g 5G (2024), model XT2417-1 (fogo), Android 15.
- Package: `com.uarefake.solvex`.
- Compile SDK: 36; target SDK: 36; minimum SDK: 26.
- The app runs in the normal Android application sandbox. It does not request root, device-admin, accessibility, bootloader, firmware-flash, or system-app privileges.
- The app does not run the SOLVEX engine locally and does not claim that offline work has been executed or verified.

## Offline behavior

- Problem drafts and attachment metadata are stored in the app's private SQLite database.
- Supporting files are copied into app-private storage, with limits matching the Kinetic intake contract: up to 3 files, 512 KiB each, 600 KiB combined.
- A draft can be created, edited, reopened, exported, and queued while offline.
- Submission and job readback require a network connection and a verified SOLVEX tenant session. A queued draft is not represented as an executed solution. Transient network/server failures remain retryable even when the problem record was already persisted but the customer-trial dispatch did not complete. Authentication failures wait for sign-in; hard validation or policy failures remain blocked until corrected.

## Bluetooth file transfer

The app shares draft exports and supporting files through Android's system Sharesheet using a read-only content provider and temporary URI grants. If Bluetooth is enabled and the Motorola system exposes Bluetooth as a share target, the user can select it. Pairing and transfer consent remain under Android OS control. The app does not scan for nearby devices or request Bluetooth runtime permissions.

## Native tenant sign-in

The app uses the Kinetic public-client mobile OIDC endpoints with authorization-code + PKCE, state, and nonce validation. The native redirect is supplied by the Kinetic API as `redirect_uri`; it is not hardcoded in the APK.

Configure the Kinetic service with:

```text
MOBILE_OIDC_REDIRECT_URI=http://127.0.0.1:49152/callback
```

The exact URI must also be allowlisted for the existing OIDC client. If it is absent or invalid, the API omits it and native sign-in fails closed. The returned session token is verified against the tenant-session endpoint and encrypted at rest with Android Keystore AES-GCM. The native API session is not injected into WebView JavaScript; the embedded web application maintains its own browser-cookie session and may require a separate sign-in.

## Native SOLVEX app functionality

The native app includes:
- Tenant sign-in using the Kinetic mobile OIDC contract, PKCE and encrypted Android Keystore session storage.
- Problem intake, constraints, supporting documents, local drafts and explicit queued submission.
- A strict distinction between saving a draft and submitting it: **Save draft** never queues or submits; **Submit** validates the full Kinetic intake contract—including title, industry, description, expected outcome, constraints, UTF-8 byte limits, and supporting-document limits—before contacting Kinetic.
- Tenant-scoped job readback, draft export, and user-approved Android Sharesheet file transfer.
- A live marketplace reader that accepts only the authoritative published-catalog envelope and products with a positive USD price, commercial-release approval, solution-job identity, and valid artifact/evidence SHA-256 digests. It displays no local fallback products.
- An integrated native workspace shell with in-app navigation to the shared SOLVEX terminal, problem intake, Daisy AI-OUS, Paradox Engine nodes, execution, proofs, ledger, marketplace, cart, registry, Clean Web, and the public business surface. These modules load the existing SOLVEX web application inside a hardened WebView; they do not create a second engine.
- The workspace enables the JavaScript and DOM-storage features required by the web application, but disables file/content access, local-file cross-origin access, mixed content, multiple windows, and native JavaScript bridges. Navigation is restricted to HTTPS on the official uarefake.space and uarefake.com domains (including www hosts); third-party cookies are disabled, and TLS certificate errors are rejected. Native OIDC sign-in remains a separate browser flow.

## Build and verification

Use Gradle 9.3.1, Android SDK platform 36, and Build Tools 36.0.0. The project intentionally uses the installed Gradle executable; the wrapper JAR is not committed.

```sh
gradle --version
gradle --no-daemon --stacktrace :app:assembleDebug :app:testDebugUnitTest
gradle --no-daemon --stacktrace :app:connectedDebugAndroidTest
```

The instrumentation suite exercises local-only draft saving, required-field validation on explicit submission, and navigation to the Daisy module in the integrated workspace. The GitHub Actions workflow builds the APK, runs unit tests, starts an Android 35 emulator for instrumentation tests, inspects the package/signature, and uploads the debug artifact.

Expected output:

```text
app/build/outputs/apk/debug/app-debug.apk
```

Verify the artifact before installation:

```sh
aapt dump badging app/build/outputs/apk/debug/app-debug.apk
apksigner verify --verbose app/build/outputs/apk/debug/app-debug.apk
sha256sum app/build/outputs/apk/debug/app-debug.apk
```

A successful Gradle build, package/SDK inspection, and APK signature check are build evidence only. Physical installation and launch on the XT2417-1 remain separate device-level verification.

## Current acceptance gate

The Android build and emulator suite are wired into the existing pull-request workflow. At the latest check, GitHub Actions jobs in the private repository terminate before runner assignment (zero executed steps and no job logs), so Gradle compilation, emulator tests, and APK generation are not yet verified. Do not treat a green policy-only local check as a substitute for those Android checks.
