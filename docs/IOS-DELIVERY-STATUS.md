# SOLVEX iOS delivery status

## What exists today

The current app workspace includes an iOS Progressive Web App (PWA) installation path:

- The app document receives a web manifest, Apple touch icon, and Apple standalone-mode metadata.
- The install guide is served by the existing `?install=1&platform=ios` route.
- The guide adapts its instructions for iPhone and iPad layouts and for current versus earlier iOS browser UI.
- Users add the web app to the iOS Home Screen from Safari; this installs a web app shortcut/runtime, not a native iOS binary.

The native SOLVEX client in this repository is an Android application (`com.uarefake.solvex`). It is not Capacitor, Cordova, or another cross-platform wrapper, so there is no generated iOS platform project to add.

## What does not exist in this repository

The repository currently has no `ios/` Xcode project, Swift application target, unsigned simulator build artifact, IPA packaging workflow, Apple code-signing configuration, or TestFlight release workflow. The Android APK/AAB artifacts do not create any of those iOS deliverables automatically.

Do not claim that native iOS works until a macOS/Xcode build produces an artifact.

## What a future native iOS build would require

An unsigned simulator build can be added later only after a real iOS project exists. That workflow should run only on `workflow_dispatch` because it consumes macOS minutes.

A signed device or App Store build additionally requires the owner to provide, outside this repository:

1. An Apple Developer Program membership.
2. An App ID for the iOS bundle identifier.
3. An Apple Development or Distribution certificate created by the owner.
4. A matching provisioning profile.
5. GitHub Actions secrets for the certificate, profile, and export password, never committed to git.
6. A macOS runner with Xcode.

This workspace will not generate Apple certificates or claim a signed IPA.

## Delivery distinction

| Delivery | Current evidence | Meaning |
| --- | --- | --- |
| Android APK | Native Android project and CI artifacts | Installable Android package |
| iOS Home Screen PWA | Present in this repository | Installable web app experience on supported iOS/iPadOS versions |
| Native iOS IPA | Not present or verified | Requires a native iOS project, Xcode build, Apple signing, and distribution setup |

## Customer requirement handling

When a customer asks for iOS and Android support, do not describe the PWA as a native iOS app or claim an IPA exists. Confirm whether the requirement accepts an installable PWA or requires a native iOS app / App Store distribution. For field-service use cases requiring robust offline operation, device integrations, or managed enterprise deployment, assess native iOS delivery separately.

## Safety and release boundary

This document records the current iOS boundary only. It does not create an Xcode project, request Apple credentials, sign an app, publish to the App Store, change production deployments, or alter SOLVEX backend authorization.
