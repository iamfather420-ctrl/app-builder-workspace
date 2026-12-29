# Universal Operator surface (unified APK)

This workspace consumes the **same** operator catalog as `.space`:

- Backend: Full-Build `GET /api/enterprise/operators`
- Schema: `SOLVEX_UNIVERSAL_OPERATOR_CATALOG_V1`
- Client: `src/lib/universalOperators.ts`
- UI: `src/components/UniversalOperatorPanel.tsx`

## Rules

1. Do not maintain a second operator registry.
2. Do not claim Xcode, Windows, or macOS toolchains run inside the APK process.
3. Remote operators are authenticated backend sessions only.
4. `physicalDeviceVerified` stays false until independent device evidence exists.
5. Existing APK install/launch behavior is unchanged by this panel.
