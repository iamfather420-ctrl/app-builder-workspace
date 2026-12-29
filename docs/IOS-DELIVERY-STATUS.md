# SOLVEX iOS delivery status

## What exists today

The current app workspace includes an iOS Progressive Web App (PWA) installation path:

- The app document receives a web manifest, Apple touch icon, and Apple standalone-mode metadata.
- The install guide is served by the existing `?install=1&platform=ios` route.
- The guide adapts its instructions for iPhone and iPad layouts and for current versus earlier iOS browser UI.
- Users add the web app to the iOS Home Screen from Safari; this installs a web app shortcut/runtime, not a native iOS binary.

## What does not exist in this repository

The repository currently has no `ios/` Xcode project, Swift application target, IPA packaging workflow, Apple code-signing configuration, or TestFlight release workflow. The Android APK artifact does not create any of those iOS deliverables automatically.

## Delivery distinction

| Delivery | Current evidence | Meaning |
| --- | --- | --- |
| Android APK | Existing Android APK artifact is maintained separately from this web source tree | Installable Android package |
| iOS Home Screen PWA | Present in this repository | Installable web app experience on supported iOS/iPadOS versions |
| Native iOS IPA | Not present or verified | Requires a native iOS project, Xcode build, Apple signing, and distribution setup |

## Customer requirement handling

When a customer asks for iOS and Android support, do not describe the PWA as a native iOS app or claim an IPA exists. Confirm whether the requirement accepts an installable PWA or requires a native iOS app / App Store distribution. For field-service use cases requiring robust offline operation, device integrations, or managed enterprise deployment, assess native iOS delivery separately.

## Safety and release boundary

This change improves and tests the existing iOS PWA installation guidance only. It does not create an Xcode project, request Apple credentials, sign an app, publish to the App Store, change production deployments, or alter SOLVEX backend authorization.
