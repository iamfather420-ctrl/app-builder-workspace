#!/usr/bin/env bash
set -euo pipefail

EXPECTED_GRADLE="9.3.1"
GRADLE_VERSION="$(gradle --version | awk '/^Gradle / { print $2; exit }')"
if [[ "$GRADLE_VERSION" != "$EXPECTED_GRADLE" ]]; then
  echo "Expected Gradle $EXPECTED_GRADLE; found ${GRADLE_VERSION:-unknown}." >&2
  exit 2
fi

SDK_ROOT="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
if [[ -z "$SDK_ROOT" ]]; then
  echo "ANDROID_SDK_ROOT or ANDROID_HOME must point to the installed Android SDK." >&2
  exit 2
fi
export ANDROID_SDK_ROOT="$SDK_ROOT"
export ANDROID_HOME="$SDK_ROOT"

for tool in "$SDK_ROOT/build-tools/36.0.0/aapt" "$SDK_ROOT/build-tools/36.0.0/apksigner"; do
  if [[ ! -x "$tool" ]]; then
    echo "Required Android build tool is missing: $tool" >&2
    exit 2
  fi
done

gradle --no-daemon --stacktrace :app:assembleDebug :app:testDebugUnitTest :app:assembleRelease :app:bundleRelease
APK="app/build/outputs/apk/debug/app-debug.apk"
test -s "$APK"
"$SDK_ROOT/build-tools/36.0.0/aapt" dump badging "$APK"
"$SDK_ROOT/build-tools/36.0.0/apksigner" verify --verbose "$APK"
sha256sum "$APK"
RELEASE_APK="app/build/outputs/apk/release/app-release-unsigned.apk"
if [[ ! -s "$RELEASE_APK" ]]; then
  RELEASE_APK="app/build/outputs/apk/release/app-release.apk"
fi
test -s "$RELEASE_APK"
"$SDK_ROOT/build-tools/36.0.0/aapt" dump badging "$RELEASE_APK"
sha256sum "$RELEASE_APK"
AAB="app/build/outputs/bundle/release/app-release.aab"
test -s "$AAB"
sha256sum "$AAB"
