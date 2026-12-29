/**
 * Shared with .space terminal — mirrors Full-Build SOLVEX_UNIVERSAL_OPERATOR_CATALOG_V1.
 * APK must not invent a second registry or claim Xcode/Windows toolchains run on-device.
 */

export type OperatorAvailability =
  | "UNAVAILABLE"
  | "ROUTE_AVAILABLE"
  | "WORKER_CONFIGURED"
  | "HEALTH_UNKNOWN";

export type OperatorLifecycleStatus =
  | "SOURCE_PACKAGE_ONLY"
  | "ROUTE_AVAILABLE"
  | "BUILD_DISPATCHED"
  | "BUILD_COMPLETED"
  | "ARTIFACT_VERIFIED"
  | "INSTALL_VERIFIED"
  | "LAUNCH_VERIFIED"
  | "PHYSICAL_DEVICE_VERIFIED"
  | "MARKETPLACE_ELIGIBLE";

export interface OperatorStatusReport {
  id: string;
  displayName: string;
  availability: OperatorAvailability;
  platforms: string[];
  capabilities: string[];
  missingEnv: string[];
  workerConfigured: boolean;
  physicalDeviceVerified: false;
  maxClaimWithoutEvidence: OperatorLifecycleStatus;
  blockers: string[];
  adapterFamily?: string;
}

export interface UniversalOperatorCatalog {
  schema: "SOLVEX_UNIVERSAL_OPERATOR_CATALOG_V1";
  operators: OperatorStatusReport[];
  routeAvailableCount: number;
  workerConfiguredCount: number;
  unavailableCount: number;
  physicalDeviceVerifiedAny: false;
}

export const OPERATORS_CATALOG_PATH = "/api/enterprise/operators";

export async function fetchOperatorCatalog(
  baseUrl: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; catalog: UniversalOperatorCatalog | null; state: string }> {
  const origin =
    baseUrl.trim() ||
    (typeof window !== "undefined" ? window.location.origin : "");
  if (!origin) {
    return { ok: false, status: 0, catalog: null, state: "BACKEND_URL_NOT_CONFIGURED" };
  }
  const url = new URL(OPERATORS_CATALOG_PATH, origin).toString();
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    ...init,
  });
  let payload: Record<string, unknown> = {};
  try {
    payload = await response.json() as Record<string, unknown>;
  } catch {
    return { ok: false, status: response.status, catalog: null, state: "INVALID_RESPONSE" };
  }
  const state = typeof payload.state === "string" ? payload.state : "UNKNOWN";
  if (!response.ok || payload.schema !== "SOLVEX_UNIVERSAL_OPERATOR_CATALOG_V1") {
    return { ok: false, status: response.status, catalog: null, state };
  }
  return {
    ok: true,
    status: response.status,
    state,
    catalog: {
      schema: "SOLVEX_UNIVERSAL_OPERATOR_CATALOG_V1",
      operators: Array.isArray(payload.operators) ? payload.operators as OperatorStatusReport[] : [],
      routeAvailableCount: Number(payload.routeAvailableCount) || 0,
      workerConfiguredCount: Number(payload.workerConfiguredCount) || 0,
      unavailableCount: Number(payload.unavailableCount) || 0,
      physicalDeviceVerifiedAny: false,
    },
  };
}
