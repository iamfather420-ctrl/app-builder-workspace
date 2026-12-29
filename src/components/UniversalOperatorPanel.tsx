import { useCallback, useEffect, useState } from "react";
import {
  fetchOperatorCatalog,
  type UniversalOperatorCatalog,
} from "../lib/universalOperators";

/**
 * Unified APK operator surface.
 * Remote iOS/Windows/macOS/Linux operators are backend sessions only —
 * this component never claims on-device Xcode or foreign toolchains.
 */
export function UniversalOperatorPanel({
  apiBaseUrl,
  authenticated,
}: {
  apiBaseUrl: string;
  authenticated: boolean;
}) {
  const [catalog, setCatalog] = useState<UniversalOperatorCatalog | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!authenticated) {
      setCatalog(null);
      setError("Verified tenant session required.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await fetchOperatorCatalog(apiBaseUrl);
      if (!result.ok || !result.catalog) {
        setCatalog(null);
        setError(
          result.state === "AUTHORIZATION_REQUIRED"
            ? "AUTHORIZATION_REQUIRED"
            : `Catalog unavailable (${result.status}).`,
        );
        return;
      }
      setCatalog(result.catalog);
    } catch (err) {
      setCatalog(null);
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, authenticated]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section aria-label="Universal operators">
      <header style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>Universal operators</h2>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </header>
      <p style={{ fontSize: 12, opacity: 0.8 }}>
        Shared Full-Build catalog · remote workers only · physicalDeviceVerified always false here
      </p>
      {error && <p role="alert">{error}</p>}
      {catalog && (
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {catalog.operators.map((op) => (
            <li
              key={op.id}
              style={{
                border: "1px solid #333",
                borderRadius: 8,
                padding: 12,
                marginBottom: 8,
              }}
            >
              <strong>{op.displayName}</strong>
              <div style={{ fontSize: 12 }}>{op.availability}</div>
              <div style={{ fontSize: 12 }}>Max claim: {op.maxClaimWithoutEvidence}</div>
              {op.blockers.length > 0 && (
                <div style={{ fontSize: 12, color: "#f66" }}>
                  Blockers: {op.blockers.join(", ")}
                </div>
              )}
              {op.id === "ios" && (
                <div style={{ fontSize: 11, opacity: 0.75, marginTop: 4 }}>
                  iOS builds require backend macOS/Xcode worker — not executed on this Android device.
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
