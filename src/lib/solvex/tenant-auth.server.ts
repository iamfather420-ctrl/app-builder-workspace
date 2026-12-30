export const SOLVEX_API_BASE_URL = (
  process.env.SOLVEX_API_BASE_URL?.trim() ||
  "https://solvex-kinetic-120-clone.onrender.com"
).replace(/\/+$/, "");

export type VerifiedTenantPrincipal = {
  userId: string;
  email: string | null;
  tenantId: string;
  role: string;
};

export async function verifySolvexTenantSession(token: string): Promise<VerifiedTenantPrincipal> {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    throw new Error("SOLVEX tenant session is missing or invalid. Sign in again.");
  }
  const response = await fetch(`${SOLVEX_API_BASE_URL}/api/auth/tenant-session`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(response.status === 401
      ? "Your SOLVEX tenant session has expired. Sign in again."
      : `SOLVEX tenant verification failed (${response.status}).`);
  }
  const body = await response.json() as {
    user?: { id?: string; email?: string | null };
    tenant?: { user_id?: string; tenant_id?: string; role?: string };
  };
  const userId = body.user?.id ?? "";
  const tenantUserId = body.tenant?.user_id ?? "";
  const tenantId = body.tenant?.tenant_id ?? "";
  const role = body.tenant?.role ?? "";
  if (!userId || tenantUserId !== userId || !tenantId || !role) {
    throw new Error("SOLVEX did not confirm an active tenant membership. Access is blocked.");
  }
  return { userId, email: body.user?.email ?? null, tenantId, role };
}

export async function solvexApiRequest(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<Record<string, unknown>> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${token}`);
  const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
  if (init.body && !headers.has("Content-Type") && !isFormData) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${SOLVEX_API_BASE_URL}${path}`, {
    ...init,
    headers,
    cache: "no-store",
    signal: init.signal ?? AbortSignal.timeout(30_000),
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const message = typeof payload.message === "string" ? payload.message
      : typeof payload.reason === "string" ? payload.reason
        : typeof payload.state === "string" ? payload.state
          : `SOLVEX API request failed (${response.status}).`;
    throw new Error(message);
  }
  return payload;
}
