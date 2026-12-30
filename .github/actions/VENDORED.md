# Vendored GitHub Actions

This repository's Actions policy allows only actions from repositories owned by
`iamfather420-ctrl`, pinned to a full commit SHA. The actions below are copied
into this repository from the upstream release commits recorded here so
workflows can reference them as local actions after checkout.

Checkout itself cannot be a local action before the repository is present, so
workflows check out with an inline `git fetch` using `GITHUB_TOKEN` and
`contents: read`.

| Local path | Upstream repository | Version / tag | Upstream commit SHA | License |
|---|---|---|---|---|
| `.github/actions/setup-node` | [actions/setup-node](https://github.com/actions/setup-node) | v4 (`4.0.0`) | `49933ea5288caeca8642d1e84afbd3f7d6820020` | MIT (`LICENSE`) |
| `.github/actions/setup-java` | [actions/setup-java](https://github.com/actions/setup-java) | v4 (`4.0.0`) | `cf277c60eb25467037889841efdb72551f06f6c3` | MIT (`LICENSE`) |
| `.github/actions/setup-android` | [android-actions/setup-android](https://github.com/android-actions/setup-android) | v3 | `9fc6c4e9069bf8d3d10b2204b1fb8f6ef7065407` | MIT (`LICENSE`) |
| `.github/actions/setup-gradle` | [gradle/actions](https://github.com/gradle/actions) `setup-gradle` | v4 (`v4.4.3`) | `ed408507eac070d1f99cc633dbcf757c94c7933a` | MIT (`LICENSE`) |
| `.github/actions/android-emulator-runner` | [ReactiveCircus/android-emulator-runner](https://github.com/ReactiveCircus/android-emulator-runner) | v2 (`v2.38.0` tree) | `a421e43855164a8197daf9d8d40fe71c6996bb0d` | MIT (`LICENSE`) |
| `.github/actions/upload-artifact` | [actions/upload-artifact](https://github.com/actions/upload-artifact) | v4 (`4.6.2`) | `ea165f8d65b6e75b540449e92b4886f43607fa02` | MIT (`LICENSE`) |

`setup-gradle` keeps the upstream relative entrypoint `../dist/setup-gradle/...`,
so the compiled files live at `.github/actions/dist/setup-gradle/`.
`.github/actions/package.json` marks these vendored trees as CommonJS so Node
does not inherit this repository's root `"type": "module"`.

These copies are unmodified upstream trees (or, for `setup-gradle`, the
upstream action metadata plus its compiled `dist`). Do not edit them in place;
refresh from a recorded upstream SHA instead.
