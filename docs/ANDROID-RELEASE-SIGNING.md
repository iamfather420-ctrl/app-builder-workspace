# Android release signing

The owner creates the Play upload keystore offline. This repository never generates, commits, or prints a keystore or its passwords.

## Required environment

Signed release builds read only these environment variables or GitHub Actions secrets:

- `ANDROID_KEYSTORE_BASE64` — base64 of the owner keystore file
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

`ANDROID_KEYSTORE_PATH` may be used instead of `ANDROID_KEYSTORE_BASE64` when the decoded file is already on the build host.

If any required value is missing, `:app:requireReleaseSigning` fails with a clear error. Pull-request CI builds an unsigned minified release APK and AAB so R8 can be verified without owner secrets.

## Local signed build

```bash
export ANDROID_KEYSTORE_BASE64=...   # owner-provided, never commit
export ANDROID_KEYSTORE_PASSWORD=...
export ANDROID_KEY_ALIAS=...
export ANDROID_KEY_PASSWORD=...
gradle :app:requireReleaseSigning :app:assembleRelease :app:bundleRelease
```

Do not paste secret values into issues, pull requests, logs, or chat.
